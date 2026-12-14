import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import type {
  ArticDatabase,
  InstitutionSettings,
  LoginAgendaItem,
  LoginInstitutionInfo,
  Pembina,
  StaffUser,
  TempCredentialPreview,
  UserLoginAccount,
  UserRole,
} from './src/types/artic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SNAPSHOT_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/artic-snapshot-ganjil-2026-12-14_d060b37f.json'
);
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return { projectId: '' };
  }
}

const FIREBASE_CFG = loadFirebaseConfig();
const BOOTSTRAPPED_ADMIN_EMAIL = 'kolaborasiarrobbani@gmail.com';

// Server signing secret: env var in production, random 256-bit key in memory otherwise
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const revokedTokenIds = new Map<string, number>();

interface StoredUserRecord extends UserLoginAccount {
  passwordHash: string;
}

interface SessionPayload {
  jti: string;
  uid: string;
  username: string;
  email: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pembinaId?: string;
  exp: number;
}

interface AuthedRequest extends Request {
  staffCaller?: StaffUser;
  callerTokenId?: string;
}

// ==================== PASSWORD HASHING (SCRYPT) ====================
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

// ==================== SESSION TOKENS (HMAC-SHA256) ====================
function signSessionToken(user: StoredUserRecord): string {
  const payload: SessionPayload = {
    jti: crypto.randomBytes(12).toString('hex'),
    uid: user.id,
    username: user.username,
    email: `${user.username}@artic.arrobbani.local`,
    nama: user.nama,
    role: user.role,
    jabatan: user.jabatan,
    ...(user.pembinaId ? { pembinaId: user.pembinaId } : {}),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    const revokedExp = revokedTokenIds.get(payload.jti);
    if (revokedExp && revokedExp > Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// ==================== FIREBASE ID TOKEN VERIFICATION (NO IAM NEEDED) ====================
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to load Google public certificates.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

interface FirebaseJwtPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

async function verifyFirebaseIdToken(token: string): Promise<StaffUser | null> {
  if (!FIREBASE_CFG.projectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as FirebaseJwtPayload;

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getGoogleCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    const validSig = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
    if (!validSig) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_CFG.projectId ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_CFG.projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300 ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return null;
    }

    const emailLower = payload.email.toLowerCase();
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      return {
        uid: payload.sub,
        email: emailLower,
        nama: payload.name || 'Administrator Utama ARTIC',
        role: 'superadmin',
        jabatan: 'Superadmin Sistem ARTIC',
        aktif: true,
      };
    }

    // Read staffUsers/{uid} using the caller's own verified Firebase ID token (respects Firestore rules)
    const dbId = FIREBASE_CFG.firestoreDatabaseId || '(default)';
    const fsUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CFG.projectId}/databases/${encodeURIComponent(
      dbId
    )}/documents/staffUsers/${encodeURIComponent(payload.sub)}`;
    const fsResp = await fetch(fsUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!fsResp.ok) return null;
    const docJson = (await fsResp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        nama?: { stringValue?: string };
        jabatan?: { stringValue?: string };
        pembinaId?: { stringValue?: string };
        aktif?: { booleanValue?: boolean };
      };
    };
    const fields = docJson.fields;
    if (!fields || fields.aktif?.booleanValue !== true) return null;
    const roleVal = fields.role?.stringValue as UserRole | undefined;
    if (!roleVal || !['superadmin', 'pimpinan', 'direktur', 'pembina'].includes(roleVal)) {
      return null;
    }

    return {
      uid: payload.sub,
      email: emailLower,
      nama: fields.nama?.stringValue || payload.name || emailLower,
      role: roleVal,
      jabatan: fields.jabatan?.stringValue || '',
      ...(fields.pembinaId?.stringValue ? { pembinaId: fields.pembinaId.stringValue } : {}),
      aktif: true,
    };
  } catch {
    return null;
  }
}

// ==================== INITIAL WORKSPACE & USER SEEDING ====================
function loadInitialSnapshot(): ArticDatabase {
  try {
    const raw = fs.readFileSync(SNAPSHOT_PATH, 'utf8');
    const parsed = JSON.parse(raw) as ArticDatabase;
    return {
      ...parsed,
      settings: {
        ...parsed.settings,
        showTempCredentials: parsed.settings?.showTempCredentials !== false,
      },
      pembina: Array.isArray(parsed.pembina) ? parsed.pembina : [],
      programs: Array.isArray(parsed.programs) ? parsed.programs : [],
      santri: Array.isArray(parsed.santri) ? parsed.santri : [],
      inovasi: Array.isArray(parsed.inovasi) ? parsed.inovasi : [],
      jadwal: Array.isArray(parsed.jadwal) ? parsed.jadwal : [],
      kehadiran: Array.isArray(parsed.kehadiran) ? parsed.kehadiran : [],
      perkembangan: Array.isArray(parsed.perkembangan) ? parsed.perkembangan : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      prestasi: Array.isArray(parsed.prestasi) ? parsed.prestasi : [],
      penilaian: Array.isArray(parsed.penilaian) ? parsed.penilaian : [],
      riwayatWa: Array.isArray(parsed.riwayatWa) ? parsed.riwayatWa : [],
    };
  } catch {
    return {
      settings: {
        namaPesantren: 'Pondok Pesantren Arrobbani Wanasaba',
        alamatPesantren: 'Wanasaba, Lombok Timur, NTB',
        namaPimpinan: 'TGH. Habiburrahman, Lc., M.A.',
        namaKoordinatorArtic: 'M. Helmi Hariadi, S.Si., M.Pd.',
        semesterAktif: 'Ganjil',
        tahunAjaranAktif: '2026/2027',
        templateWaMingguan: 'Laporan mingguan ARTIC',
        templateWaRapor: 'Laporan rapor ARTIC',
        showTempCredentials: true,
      },
      pembina: [],
      programs: [],
      santri: [],
      inovasi: [],
      jadwal: [],
      kehadiran: [],
      perkembangan: [],
      events: [],
      prestasi: [],
      penilaian: [],
      riwayatWa: [],
    };
  }
}

function slugUsername(name: string): string {
  const withoutDegrees = name
    .replace(/,\s*.*$/g, '')
    .replace(/\b(TGH|Ust|Ustadz|Dr|H|M|Moh|Muh)\b\.?/gi, ' ')
    .trim();
  const tokens = withoutDegrees
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  if (tokens.length > 0) return tokens[0];
  const fallback = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return fallback.slice(0, 12) || 'pembina';
}

function buildInitialOnboardingPassword(username: string): string {
  if (process.env.ARTIC_TEMP_PASSCODE && process.env.ARTIC_TEMP_PASSCODE.trim().length >= 4) {
    return process.env.ARTIC_TEMP_PASSCODE.trim();
  }
  return `${username}123`;
}

function seedInitialUsers(dbState: ArticDatabase): Map<string, StoredUserRecord> {
  const users = new Map<string, StoredUserRecord>();
  const today = new Date().toISOString().slice(0, 10);

  const matchedDirektur = dbState.pembina.find((p) =>
    p.nama.toLowerCase().includes('helmi')
  );

  const addUser = (input: {
    id: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
  }) => {
    const pass = buildInitialOnboardingPassword(input.username.toLowerCase());
    users.set(input.id, {
      id: input.id,
      username: input.username.toLowerCase(),
      nama: input.nama,
      role: input.role,
      jabatan: input.jabatan,
      ...(input.pembinaId ? { pembinaId: input.pembinaId } : {}),
      aktif: input.aktif,
      tempPassword: pass,
      passwordHash: hashPassword(pass),
      updatedAt: today,
    });
  };

  addUser({
    id: 'usr-superadmin',
    username: 'superadmin',
    nama: 'Administrator Utama ARTIC',
    role: 'superadmin',
    jabatan: 'Superadmin Sistem ARTIC',
    aktif: true,
  });

  addUser({
    id: 'usr-pimpinan',
    username: 'pimpinan',
    nama: dbState.settings.namaPimpinan || 'TGH. Habiburrahman, Lc., M.A.',
    role: 'pimpinan',
    jabatan: 'Pimpinan Pondok Pesantren Arrobbani Wanasaba',
    aktif: true,
  });

  addUser({
    id: 'usr-direktur',
    username: 'direktur',
    nama: dbState.settings.namaKoordinatorArtic || 'M. Helmi Hariadi, S.Si., M.Pd.',
    role: 'direktur',
    jabatan: 'Direktur ARTIC',
    ...(matchedDirektur ? { pembinaId: matchedDirektur.id } : {}),
    aktif: true,
  });

  const usedUsernames = new Set(['superadmin', 'pimpinan', 'direktur']);
  dbState.pembina.forEach((p: Pembina, idx: number) => {
    const base = slugUsername(p.nama);
    let candidate = base;
    let n = 2;
    while (usedUsernames.has(candidate)) {
      candidate = `${base}.${n}`;
      n++;
    }
    usedUsernames.add(candidate);

    addUser({
      id: `usr-pbn-${idx + 1}`,
      username: candidate,
      nama: p.nama,
      role: 'pembina',
      jabatan: p.peran || 'Pembina Ekstrakurikuler',
      pembinaId: p.id,
      aktif: p.statusAktif !== false,
    });
  });

  return users;
}

const workspaceState: ArticDatabase = loadInitialSnapshot();
const userDirectory = seedInitialUsers(workspaceState);
let showTempCredentials = workspaceState.settings.showTempCredentials !== false;

function toPublicUserSummary(u: StoredUserRecord, includeTempPass: boolean): UserLoginAccount {
  return {
    id: u.id,
    username: u.username,
    nama: u.nama,
    role: u.role,
    jabatan: u.jabatan,
    ...(u.pembinaId ? { pembinaId: u.pembinaId } : {}),
    aktif: u.aktif,
    ...(includeTempPass && u.tempPassword ? { tempPassword: u.tempPassword } : {}),
    updatedAt: u.updatedAt,
  };
}

// ==================== AUTH MIDDLEWARE ====================
async function authenticateRequest(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi diperlukan.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token tidak valid.' });
    return;
  }

  // 1. Check local HMAC session token
  const localSession = verifySessionToken(token);
  if (localSession) {
    const stored = userDirectory.get(localSession.uid);
    if (!stored || !stored.aktif) {
      res.status(401).json({ error: 'Akun tidak aktif atau sesi berakhir.' });
      return;
    }
    req.staffCaller = {
      uid: stored.id,
      email: localSession.email,
      nama: stored.nama,
      role: stored.role,
      jabatan: stored.jabatan,
      ...(stored.pembinaId ? { pembinaId: stored.pembinaId } : {}),
      aktif: stored.aktif,
    };
    req.callerTokenId = localSession.jti;
    next();
    return;
  }

  // 2. Check verified Firebase ID token (Google Sign-In)
  const fbUser = await verifyFirebaseIdToken(token);
  if (fbUser) {
    req.staffCaller = fbUser;
    next();
    return;
  }

  res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.staffCaller || !roles.includes(req.staffCaller.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

// ==================== EXPRESS SERVER ====================
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public login configuration: returns minimal login-page info (header, ongoing/upcoming agendas, and temp credentials only while enabled)
  app.get('/api/auth/login-config', (_req, res) => {
    const programMap: Record<string, string> = {};
    for (const pr of workspaceState.programs) {
      programMap[pr.id] = pr.nama;
    }

    const institution: LoginInstitutionInfo = {
      namaPesantren: workspaceState.settings.namaPesantren,
      semesterAktif: workspaceState.settings.semesterAktif,
      tahunAjaranAktif: workspaceState.settings.tahunAjaranAktif,
      showTempCredentials,
    };

    const agendas: LoginAgendaItem[] = workspaceState.events
      .filter(
        (ev) =>
          ev.tampilDiPublik !== false &&
          (ev.status === 'Berlangsung' || ev.status === 'Persiapan' || ev.status === 'Terjadwal')
      )
      .map((ev) => ({
        id: ev.id,
        namaEvent: ev.namaEvent,
        jenis: ev.jenis,
        tingkat: ev.tingkat,
        programNama: programMap[ev.programId] || 'Lintas Program',
        tanggalMulai: ev.tanggalMulai,
        ...(ev.tanggalSelesai ? { tanggalSelesai: ev.tanggalSelesai } : {}),
        ...(ev.lokasi ? { lokasi: ev.lokasi } : {}),
        status: ev.status as 'Terjadwal' | 'Persiapan' | 'Berlangsung',
        ...(ev.targetHasil ? { targetHasil: ev.targetHasil } : {}),
      }));

    const previews: TempCredentialPreview[] = showTempCredentials
      ? Array.from(userDirectory.values())
          .filter((u) => u.aktif && Boolean(u.tempPassword))
          .map((u) => ({
            username: u.username,
            nama: u.nama,
            role: u.role,
            jabatan: u.jabatan,
            password: u.tempPassword || '',
          }))
      : [];

    res.json({
      showTempCredentials,
      accounts: previews,
      institution,
      agendas,
    });
  });

  // Username + password login
  app.post('/api/auth/login', (req, res) => {
    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const found = Array.from(userDirectory.values()).find((u) => u.username === username);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    if (!found.aktif) {
      res.status(403).json({ error: 'Akun ini sedang dinonaktifkan oleh Superadmin.' });
      return;
    }

    const token = signSessionToken(found);
    const staffUser: StaffUser = {
      uid: found.id,
      email: `${found.username}@artic.arrobbani.local`,
      nama: found.nama,
      role: found.role,
      jabatan: found.jabatan,
      ...(found.pembinaId ? { pembinaId: found.pembinaId } : {}),
      aktif: found.aktif,
      updatedAt: found.updatedAt,
    };

    res.json({ token, user: staffUser });
  });

  app.post('/api/auth/logout', authenticateRequest, (req: AuthedRequest, res) => {
    if (req.callerTokenId) {
      revokedTokenIds.set(req.callerTokenId, Date.now() + TOKEN_TTL_MS);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/session', authenticateRequest, (req: AuthedRequest, res) => {
    res.json({ user: req.staffCaller });
  });

  // Superadmin toggles whether temporary usernames & passwords are displayed on LoginPage
  app.put(
    '/api/auth/credentials-visibility',
    authenticateRequest,
    requireRole(['superadmin']),
    (req: AuthedRequest, res) => {
      const visible = Boolean(req.body?.showTempCredentials);
      showTempCredentials = visible;
      workspaceState.settings = {
        ...workspaceState.settings,
        showTempCredentials: visible,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      res.json({ showTempCredentials });
    }
  );

  // List user login accounts (Admin / Pimpinan / Direktur)
  app.get(
    '/api/auth/users',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    (req: AuthedRequest, res) => {
      const includeTempPass = req.staffCaller?.role === 'superadmin' && showTempCredentials;
      const list = Array.from(userDirectory.values()).map((u) =>
        toPublicUserSummary(u, includeTempPass)
      );
      res.json({ users: list, showTempCredentials });
    }
  );

  // Create or update a user login account (Superadmin only)
  app.post(
    '/api/auth/users',
    authenticateRequest,
    requireRole(['superadmin']),
    (req: AuthedRequest, res) => {
      const idInput = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
      const usernameRaw =
        typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
      const nama = typeof req.body?.nama === 'string' ? req.body.nama.trim().slice(0, 160) : '';
      const jabatan =
        typeof req.body?.jabatan === 'string' ? req.body.jabatan.trim().slice(0, 160) : '';
      const role = req.body?.role as UserRole;
      const pembinaId =
        typeof req.body?.pembinaId === 'string' ? req.body.pembinaId.trim().slice(0, 128) : '';
      const aktif = req.body?.aktif !== false;
      const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!/^[a-z0-9._-]{3,40}$/.test(usernameRaw)) {
        res
          .status(400)
          .json({ error: 'Username harus 3–40 karakter (huruf kecil, angka, titik, atau _/-).' });
        return;
      }
      if (!nama) {
        res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
        return;
      }
      if (!['superadmin', 'pimpinan', 'direktur', 'pembina'].includes(role)) {
        res.status(400).json({ error: 'Peran pengguna tidak valid.' });
        return;
      }

      const duplicate = Array.from(userDirectory.values()).find(
        (u) => u.username === usernameRaw && u.id !== idInput
      );
      if (duplicate) {
        res.status(409).json({ error: `Username "${usernameRaw}" sudah digunakan.` });
        return;
      }

      const existing = idInput ? userDirectory.get(idInput) : undefined;
      if (!existing && newPassword.trim().length < 4) {
        res.status(400).json({ error: 'Password minimal 4 karakter untuk akun baru.' });
        return;
      }
      if (newPassword && newPassword.trim().length < 4) {
        res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
        return;
      }

      const targetId = existing?.id || `usr-${Date.now().toString(36)}`;
      const passwordHash = newPassword.trim()
        ? hashPassword(newPassword.trim())
        : existing!.passwordHash;
      const tempPassword = newPassword.trim()
        ? showTempCredentials
          ? newPassword.trim()
          : undefined
        : existing?.tempPassword;

      const updatedRecord: StoredUserRecord = {
        id: targetId,
        username: usernameRaw,
        nama,
        role,
        jabatan: jabatan || (role === 'pimpinan' ? 'Pimpinan Pondok' : 'Pembina ARTIC'),
        ...(pembinaId ? { pembinaId } : {}),
        aktif,
        passwordHash,
        ...(tempPassword ? { tempPassword } : {}),
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      userDirectory.set(targetId, updatedRecord);
      res.json({ user: toPublicUserSummary(updatedRecord, showTempCredentials) });
    }
  );

  app.delete(
    '/api/auth/users/:id',
    authenticateRequest,
    requireRole(['superadmin']),
    (req: AuthedRequest, res) => {
      const targetId = String(req.params.id || '');
      if (!targetId || !userDirectory.has(targetId)) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' });
        return;
      }
      if (req.staffCaller?.uid === targetId) {
        res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
        return;
      }
      userDirectory.delete(targetId);
      res.json({ ok: true });
    }
  );

  // ==================== WORKSPACE API (AUTHENTICATED ONLY) ====================
  app.get('/api/workspace', authenticateRequest, (_req, res) => {
    res.json({
      database: workspaceState,
      showTempCredentials,
    });
  });

  app.get('/api/workspace/default-dataset', authenticateRequest, (_req, res) => {
    res.json(loadInitialSnapshot());
  });

  app.put(
    '/api/workspace/settings',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    (req: AuthedRequest, res) => {
      const incoming = req.body as Partial<InstitutionSettings>;
      const nextShowTemp =
        req.staffCaller?.role === 'superadmin' && typeof incoming.showTempCredentials === 'boolean'
          ? incoming.showTempCredentials
          : workspaceState.settings.showTempCredentials !== false;

      showTempCredentials = nextShowTemp;
      workspaceState.settings = {
        ...workspaceState.settings,
        namaPesantren: String(incoming.namaPesantren || workspaceState.settings.namaPesantren).slice(0, 200),
        alamatPesantren: String(incoming.alamatPesantren ?? workspaceState.settings.alamatPesantren).slice(0, 400),
        namaPimpinan: String(incoming.namaPimpinan ?? workspaceState.settings.namaPimpinan).slice(0, 160),
        namaKoordinatorArtic: String(
          incoming.namaKoordinatorArtic ?? workspaceState.settings.namaKoordinatorArtic
        ).slice(0, 160),
        semesterAktif: incoming.semesterAktif === 'Genap' ? 'Genap' : 'Ganjil',
        tahunAjaranAktif: String(
          incoming.tahunAjaranAktif || workspaceState.settings.tahunAjaranAktif
        ).slice(0, 32),
        templateWaMingguan: String(
          incoming.templateWaMingguan ?? workspaceState.settings.templateWaMingguan
        ).slice(0, 1000),
        templateWaRapor: String(
          incoming.templateWaRapor ?? workspaceState.settings.templateWaRapor
        ).slice(0, 1000),
        showTempCredentials: nextShowTemp,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      res.json({ settings: workspaceState.settings });
    }
  );

  type ArrayCollectionKey =
    | 'pembina'
    | 'programs'
    | 'santri'
    | 'inovasi'
    | 'jadwal'
    | 'kehadiran'
    | 'perkembangan'
    | 'events'
    | 'prestasi'
    | 'penilaian'
    | 'riwayatWa';

  const ALLOWED_COLLECTIONS = new Set<ArrayCollectionKey>([
    'pembina',
    'programs',
    'santri',
    'inovasi',
    'jadwal',
    'kehadiran',
    'perkembangan',
    'events',
    'prestasi',
    'penilaian',
    'riwayatWa',
  ]);

  app.post('/api/workspace/collection/:name', authenticateRequest, (req: AuthedRequest, res) => {
    const colName = String(req.params.name || '') as ArrayCollectionKey;
    if (!ALLOWED_COLLECTIONS.has(colName)) {
      res.status(400).json({ error: 'Koleksi tidak valid.' });
      return;
    }
    const role = req.staffCaller?.role || 'pembina';
    const isLeadership = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
    if (colName === 'pembina' && !isLeadership) {
      res.status(403).json({ error: 'Hanya pimpinan/direktur/superadmin dapat mengubah data pembina.' });
      return;
    }

    const item = req.body as { id?: string; status?: string };
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
      res.status(400).json({ error: 'Data item tidak valid.' });
      return;
    }

    const list = workspaceState[colName] as Array<{ id: string; status?: string }>;
    const idx = list.findIndex((x) => x.id === item.id);
    if (colName === 'events' && idx !== -1 && list[idx].status === 'Selesai' && role !== 'superadmin') {
      res.status(403).json({ error: 'Agenda berstatus Selesai hanya dapat diubah oleh Superadmin.' });
      return;
    }

    if (idx === -1) {
      list.unshift(item as { id: string });
    } else {
      list[idx] = item as { id: string };
    }
    res.json({ item });
  });

  app.delete(
    '/api/workspace/collection/:name/:id',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    (req: AuthedRequest, res) => {
      const colName = String(req.params.name || '') as ArrayCollectionKey;
      const targetId = String(req.params.id || '');
      if (!ALLOWED_COLLECTIONS.has(colName)) {
        res.status(400).json({ error: 'Koleksi tidak valid.' });
        return;
      }
      if (colName === 'pembina' && req.staffCaller?.role !== 'superadmin') {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat menghapus data pembina.' });
        return;
      }
      const list = workspaceState[colName] as Array<{ id: string }>;
      const next = list.filter((x) => x.id !== targetId);
      (workspaceState[colName] as Array<{ id: string }>) = next;
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/workspace/sync',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    (req, res) => {
      const incoming = req.body as Partial<ArticDatabase>;
      if (!incoming || !Array.isArray(incoming.santri) || !Array.isArray(incoming.programs)) {
        res.status(400).json({ error: 'Struktur dataset tidak valid.' });
        return;
      }
      if (incoming.settings) {
        workspaceState.settings = {
          ...workspaceState.settings,
          ...incoming.settings,
          showTempCredentials,
        };
      }
      if (Array.isArray(incoming.pembina)) workspaceState.pembina = incoming.pembina;
      if (Array.isArray(incoming.programs)) workspaceState.programs = incoming.programs;
      if (Array.isArray(incoming.santri)) workspaceState.santri = incoming.santri;
      if (Array.isArray(incoming.inovasi)) workspaceState.inovasi = incoming.inovasi;
      if (Array.isArray(incoming.jadwal)) workspaceState.jadwal = incoming.jadwal;
      if (Array.isArray(incoming.kehadiran)) workspaceState.kehadiran = incoming.kehadiran;
      if (Array.isArray(incoming.perkembangan)) workspaceState.perkembangan = incoming.perkembangan;
      if (Array.isArray(incoming.events)) workspaceState.events = incoming.events;
      if (Array.isArray(incoming.prestasi)) workspaceState.prestasi = incoming.prestasi;
      if (Array.isArray(incoming.penilaian)) workspaceState.penilaian = incoming.penilaian;
      if (Array.isArray(incoming.riwayatWa)) workspaceState.riwayatWa = incoming.riwayatWa;
      res.json({ database: workspaceState });
    }
  );

  // Block unauthenticated HTTP reads of JSON snapshot data in public/assets/aistudio
  app.get(/^\/assets\/aistudio\/.*\.json$/i, authenticateRequest, (_req, _res, next) => {
    next();
  });

  // ==================== VITE DEV / PROD STATIC SERVING ====================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARTIC server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
