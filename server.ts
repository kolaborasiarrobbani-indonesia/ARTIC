import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  hasFeatureAccess,
  isValidFeatureKey,
  resolveAllowedFeatures,
  type ArticDatabase,
  type FeatureKey,
  type InstitutionSettings,
  type LoginAgendaItem,
  type LoginInstitutionInfo,
  type MediaAttachment,
  type MediaKind,
  type StaffUser,
  type UserLoginAccount,
  type UserRole,
} from './src/types/artic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SNAPSHOT_PATH = path.resolve(
  __dirname,
  'public/assets/aistudio/artic-snapshot-ganjil-2026-12-14_d060b37f.json'
);
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');
const RUNTIME_STATE_PATH = path.resolve(__dirname, '.artic-runtime-state.json');
const UPLOAD_DIR = path.resolve(__dirname, '.artic-uploads');

try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch {
  // Ignore if already exists
}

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

// ==================== PASSWORD HASHING (SCRYPT) & IN-MEMORY SEALING ====================
const IN_MEMORY_VIEW_KEY = crypto.randomBytes(32);
const sealedPasswordStore = new Map<string, { iv: string; tag: string; ct: string }>();

function sealPasswordInMemory(userId: string, plainPassword: string): void {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', IN_MEMORY_VIEW_KEY, iv);
  const ct = Buffer.concat([cipher.update(plainPassword, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  sealedPasswordStore.set(userId, {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ct.toString('base64'),
  });
}

function unsealPasswordInMemory(userId: string): string | null {
  const entry = sealedPasswordStore.get(userId);
  if (!entry) return null;
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      IN_MEMORY_VIEW_KEY,
      Buffer.from(entry.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(entry.tag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(entry.ct, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

function sanitizeAllowedFeatures(raw: unknown, role: UserRole): FeatureKey[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const valid = raw.filter((v): v is FeatureKey => typeof v === 'string' && isValidFeatureKey(v));
  return resolveAllowedFeatures({ role, allowedFeatures: valid });
}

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
        allowedFeatures?: {
          arrayValue?: {
            values?: Array<{ stringValue?: string }>;
          };
        };
      };
    };
    const fields = docJson.fields;
    if (!fields || fields.aktif?.booleanValue !== true) return null;
    const roleVal = fields.role?.stringValue as UserRole | undefined;
    if (!roleVal || !['superadmin', 'pimpinan', 'direktur', 'pembina'].includes(roleVal)) {
      return null;
    }
    const rawFeatures = fields.allowedFeatures?.arrayValue?.values
      ?.map((v) => v.stringValue)
      .filter((v): v is string => typeof v === 'string');
    const allowedFeatures = sanitizeAllowedFeatures(rawFeatures, roleVal);

    return {
      uid: payload.sub,
      email: emailLower,
      nama: fields.nama?.stringValue || payload.name || emailLower,
      role: roleVal,
      jabatan: fields.jabatan?.stringValue || '',
      ...(fields.pembinaId?.stringValue ? { pembinaId: fields.pembinaId.stringValue } : {}),
      ...(allowedFeatures ? { allowedFeatures } : {}),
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
      sertifikat: Array.isArray(parsed.sertifikat) ? parsed.sertifikat : [],
      laporanKegiatan: Array.isArray(parsed.laporanKegiatan) ? parsed.laporanKegiatan : [],
      penilaian: Array.isArray(parsed.penilaian) ? parsed.penilaian : [],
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
      sertifikat: [],
      laporanKegiatan: [],
      penilaian: [],
    };
  }
}

function getDefaultSuperadminPassword(): string {
  return 'superadmin123';
}

function seedInitialUsers(): Map<string, StoredUserRecord> {
  const users = new Map<string, StoredUserRecord>();
  const today = new Date().toISOString().slice(0, 10);

  users.set('usr-superadmin', {
    id: 'usr-superadmin',
    username: 'superadmin',
    nama: 'Administrator Utama ARTIC',
    role: 'superadmin',
    jabatan: 'Superadmin Sistem ARTIC',
    aktif: true,
    passwordHash: hashPassword(getDefaultSuperadminPassword()),
    updatedAt: today,
  });

  return users;
}

interface PersistedServerRuntimeState {
  workspaceState?: Partial<ArticDatabase>;
  users?: StoredUserRecord[];
}

function loadPersistedRuntimeState(): {
  workspaceState: ArticDatabase;
  userDirectory: Map<string, StoredUserRecord>;
} {
  const baseWorkspace = loadInitialSnapshot();
  const baseUsers = seedInitialUsers();

  try {
    if (!fs.existsSync(RUNTIME_STATE_PATH)) {
      const saRecord = baseUsers.get('usr-superadmin');
      if (saRecord && verifyPassword(getDefaultSuperadminPassword(), saRecord.passwordHash)) {
        sealPasswordInMemory(saRecord.id, getDefaultSuperadminPassword());
      }
      return { workspaceState: baseWorkspace, userDirectory: baseUsers };
    }
    const raw = fs.readFileSync(RUNTIME_STATE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as PersistedServerRuntimeState;

    const ws = parsed.workspaceState;
    const restoredWorkspace: ArticDatabase = ws
      ? {
          settings: ws.settings
            ? { ...baseWorkspace.settings, ...ws.settings }
            : baseWorkspace.settings,
          pembina: Array.isArray(ws.pembina) ? ws.pembina : baseWorkspace.pembina,
          programs: Array.isArray(ws.programs) ? ws.programs : baseWorkspace.programs,
          santri: Array.isArray(ws.santri) ? ws.santri : baseWorkspace.santri,
          inovasi: Array.isArray(ws.inovasi) ? ws.inovasi : baseWorkspace.inovasi,
          jadwal: Array.isArray(ws.jadwal) ? ws.jadwal : baseWorkspace.jadwal,
          kehadiran: Array.isArray(ws.kehadiran) ? ws.kehadiran : baseWorkspace.kehadiran,
          perkembangan: Array.isArray(ws.perkembangan)
            ? ws.perkembangan
            : baseWorkspace.perkembangan,
          events: Array.isArray(ws.events) ? ws.events : baseWorkspace.events,
          prestasi: Array.isArray(ws.prestasi) ? ws.prestasi : baseWorkspace.prestasi,
          sertifikat: Array.isArray(ws.sertifikat) ? ws.sertifikat : baseWorkspace.sertifikat,
          laporanKegiatan: Array.isArray(ws.laporanKegiatan)
            ? ws.laporanKegiatan
            : baseWorkspace.laporanKegiatan,
          penilaian: Array.isArray(ws.penilaian) ? ws.penilaian : baseWorkspace.penilaian,
        }
      : baseWorkspace;

    const restoredUsers = new Map<string, StoredUserRecord>();
    if (Array.isArray(parsed.users) && parsed.users.length > 0) {
      for (const u of parsed.users) {
        if (
          u &&
          typeof u.id === 'string' &&
          typeof u.username === 'string' &&
          typeof u.passwordHash === 'string' &&
          typeof u.nama === 'string' &&
          ['superadmin', 'pimpinan', 'direktur', 'pembina'].includes(u.role)
        ) {
          const sanitizedFeatures = sanitizeAllowedFeatures(u.allowedFeatures, u.role);
          restoredUsers.set(u.id, {
            ...u,
            ...(sanitizedFeatures ? { allowedFeatures: sanitizedFeatures } : {}),
          });
        }
      }
    }

    if (!restoredUsers.has('usr-superadmin')) {
      const sa = baseUsers.get('usr-superadmin');
      if (sa) restoredUsers.set(sa.id, sa);
    }

    const saRecord = restoredUsers.get('usr-superadmin');
    const defaultSuperadminPass = getDefaultSuperadminPassword();
    const legacyTempPass =
      typeof process.env.ARTIC_TEMP_PASSCODE === 'string'
        ? process.env.ARTIC_TEMP_PASSCODE.trim()
        : '';
    let migratedSuperadmin = false;
    if (saRecord) {
      if (!saRecord.aktif || saRecord.role !== 'superadmin') {
        saRecord.aktif = true;
        saRecord.role = 'superadmin';
        migratedSuperadmin = true;
      }
      if (
        legacyTempPass &&
        legacyTempPass !== defaultSuperadminPass &&
        verifyPassword(legacyTempPass, saRecord.passwordHash)
      ) {
        saRecord.passwordHash = hashPassword(defaultSuperadminPass);
        saRecord.updatedAt = new Date().toISOString().slice(0, 10);
        migratedSuperadmin = true;
      }
      if (verifyPassword(defaultSuperadminPass, saRecord.passwordHash)) {
        sealPasswordInMemory(saRecord.id, defaultSuperadminPass);
      }
    }
    if (migratedSuperadmin) {
      try {
        const tmpPath = `${RUNTIME_STATE_PATH}.tmp`;
        fs.writeFileSync(
          tmpPath,
          JSON.stringify(
            {
              workspaceState: restoredWorkspace,
              users: Array.from(restoredUsers.values()),
            },
            null,
            2
          ),
          'utf8'
        );
        fs.renameSync(tmpPath, RUNTIME_STATE_PATH);
      } catch {
        // Non-fatal migration write error
      }
    }

    return { workspaceState: restoredWorkspace, userDirectory: restoredUsers };
  } catch (err) {
    console.warn('Warning: gagal memuat state tersimpan server, menggunakan default:', err);
    const saRecord = baseUsers.get('usr-superadmin');
    if (saRecord && verifyPassword(getDefaultSuperadminPassword(), saRecord.passwordHash)) {
      sealPasswordInMemory(saRecord.id, getDefaultSuperadminPassword());
    }
    return { workspaceState: baseWorkspace, userDirectory: baseUsers };
  }
}

const initialRuntime = loadPersistedRuntimeState();
const workspaceState: ArticDatabase = initialRuntime.workspaceState;
const userDirectory = initialRuntime.userDirectory;

function persistServerRuntimeState(): void {
  try {
    const payload: PersistedServerRuntimeState = {
      workspaceState,
      users: Array.from(userDirectory.values()),
    };
    const tmpPath = `${RUNTIME_STATE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, RUNTIME_STATE_PATH);
  } catch (err) {
    console.warn('Warning: gagal menyimpan state server ke disk:', err);
  }
}

function toPublicUserSummary(u: StoredUserRecord): UserLoginAccount {
  return {
    id: u.id,
    username: u.username,
    nama: u.nama,
    role: u.role,
    jabatan: u.jabatan,
    ...(u.pembinaId ? { pembinaId: u.pembinaId } : {}),
    aktif: u.aktif,
    ...(u.allowedFeatures ? { allowedFeatures: u.allowedFeatures } : {}),
    canRevealPassword: sealedPasswordStore.has(u.id),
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
      ...(stored.allowedFeatures ? { allowedFeatures: stored.allowedFeatures } : {}),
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

function requireFeature(feature: FeatureKey | 'programs') {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!hasFeatureAccess(req.staffCaller, feature)) {
      res.status(403).json({ error: 'Fitur ini tidak diaktifkan untuk akun Anda.' });
      return;
    }
    next();
  };
}

const MAX_MEDIA_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const MEDIA_TYPE_RULES: Record<
  string,
  { kind: MediaKind; mimeTypes: string[]; inlineSafe: boolean; defaultMime: string }
> = {
  '.jpg': { kind: 'foto', mimeTypes: ['image/jpeg', 'image/jpg'], inlineSafe: true, defaultMime: 'image/jpeg' },
  '.jpeg': { kind: 'foto', mimeTypes: ['image/jpeg', 'image/jpg'], inlineSafe: true, defaultMime: 'image/jpeg' },
  '.png': { kind: 'foto', mimeTypes: ['image/png'], inlineSafe: true, defaultMime: 'image/png' },
  '.webp': { kind: 'foto', mimeTypes: ['image/webp'], inlineSafe: true, defaultMime: 'image/webp' },
  '.gif': { kind: 'foto', mimeTypes: ['image/gif'], inlineSafe: true, defaultMime: 'image/gif' },
  '.mp4': { kind: 'video', mimeTypes: ['video/mp4'], inlineSafe: true, defaultMime: 'video/mp4' },
  '.webm': { kind: 'video', mimeTypes: ['video/webm'], inlineSafe: true, defaultMime: 'video/webm' },
  '.mov': { kind: 'video', mimeTypes: ['video/quicktime', 'video/mp4'], inlineSafe: true, defaultMime: 'video/quicktime' },
  '.pdf': { kind: 'dokumen', mimeTypes: ['application/pdf'], inlineSafe: true, defaultMime: 'application/pdf' },
  '.doc': { kind: 'dokumen', mimeTypes: ['application/msword'], inlineSafe: false, defaultMime: 'application/msword' },
  '.docx': {
    kind: 'dokumen',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    inlineSafe: false,
    defaultMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  '.xls': { kind: 'dokumen', mimeTypes: ['application/vnd.ms-excel'], inlineSafe: false, defaultMime: 'application/vnd.ms-excel' },
  '.xlsx': {
    kind: 'dokumen',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    inlineSafe: false,
    defaultMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  '.txt': { kind: 'dokumen', mimeTypes: ['text/plain'], inlineSafe: false, defaultMime: 'text/plain; charset=utf-8' },
};

function sanitizeMediaUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeMediaAttachments(raw: unknown): MediaAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: MediaAttachment[] = [];
  for (const entry of raw.slice(0, 12)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const cleanUrl = sanitizeMediaUrl(obj.url);
    if (!cleanUrl) continue;
    const mediaType: MediaKind =
      obj.mediaType === 'foto' || obj.mediaType === 'video' || obj.mediaType === 'dokumen'
        ? obj.mediaType
        : 'dokumen';
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `med-${Date.now().toString(36)}`,
      name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 160) : 'Lampiran',
      url: cleanUrl,
      mediaType,
      ...(typeof obj.mimeType === 'string' && obj.mimeType ? { mimeType: obj.mimeType.slice(0, 120) } : {}),
      ...(typeof obj.sizeBytes === 'number' && Number.isFinite(obj.sizeBytes) ? { sizeBytes: Math.max(0, obj.sizeBytes) } : {}),
      ...(typeof obj.caption === 'string' && obj.caption.trim() ? { caption: obj.caption.trim().slice(0, 240) } : {}),
      ...(typeof obj.uploadedAt === 'string' && obj.uploadedAt ? { uploadedAt: obj.uploadedAt.slice(0, 32) } : {}),
    });
  }
  return out;
}

// ==================== EXPRESS SERVER ====================
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (req.path === '/api/media/upload') {
      next();
      return;
    }
    express.json({ limit: '5mb' })(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Upload Foto / Video / Dokumen (Authenticated staff only)
  app.post(
    '/api/media/upload',
    express.json({ limit: '24mb' }),
    authenticateRequest,
    (req: AuthedRequest, res) => {
      const fileNameRaw = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
      const mimeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
      const dataBase64Raw = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
      const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 240) : '';

      if (!fileNameRaw || !dataBase64Raw) {
        res.status(400).json({ error: 'Nama berkas dan konten unggahan wajib diisi.' });
        return;
      }

      const ext = path.extname(fileNameRaw).toLowerCase();
      const rule = MEDIA_TYPE_RULES[ext];
      if (!rule) {
        res.status(400).json({
          error:
            'Format berkas tidak didukung. Gunakan Foto (JPG/PNG/WEBP/GIF), Video (MP4/WEBM/MOV), atau Dokumen (PDF/DOC/DOCX/XLS/XLSX/TXT).',
        });
        return;
      }

      if (mimeRaw && !rule.mimeTypes.includes(mimeRaw)) {
        // Allow generic octet-stream fallback for valid extension, reject obviously mismatched active formats
        if (mimeRaw !== 'application/octet-stream') {
          res.status(400).json({ error: 'Tipe MIME berkas tidak sesuai dengan ekstensi berkas.' });
          return;
        }
      }

      const base64Payload = dataBase64Raw.includes(',')
        ? dataBase64Raw.slice(dataBase64Raw.indexOf(',') + 1)
        : dataBase64Raw;
      const buffer = Buffer.from(base64Payload, 'base64');
      if (!buffer.length || buffer.length > MAX_MEDIA_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Ukuran berkas harus antara 1 byte hingga maksimal 15 MB.' });
        return;
      }

      const safeFilename = `med-${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      const destPath = path.resolve(UPLOAD_DIR, safeFilename);
      if (!destPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Jalur penyimpanan tidak valid.' });
        return;
      }

      try {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        fs.writeFileSync(destPath, buffer);
        const displayBase = path.basename(fileNameRaw).slice(0, 160);
        const media: MediaAttachment = {
          id: safeFilename.replace(ext, ''),
          name: displayBase,
          url: `/api/media/${safeFilename}`,
          mediaType: rule.kind,
          mimeType: rule.defaultMime,
          sizeBytes: buffer.length,
          ...(caption ? { caption } : {}),
          uploadedAt: new Date().toISOString().slice(0, 10),
        };
        res.status(201).json({ media });
      } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Gagal menyimpan berkas media ke server.' });
      }
    }
  );

  app.get('/api/media/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]{2,5}$/.test(rawName)) {
      res.status(400).json({ error: 'Nama berkas tidak valid.' });
      return;
    }
    const ext = path.extname(rawName).toLowerCase();
    const rule = MEDIA_TYPE_RULES[ext];
    if (!rule) {
      res.status(404).end();
      return;
    }
    const filePath = path.resolve(UPLOAD_DIR, rawName);
    if (!filePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Type', rule.defaultMime);
    res.setHeader(
      'Content-Disposition',
      `${rule.inlineSafe ? 'inline' : 'attachment'}; filename="${rawName}"`
    );
    res.sendFile(filePath);
  });

  // Public login configuration: returns minimal login-page info (header, ongoing/upcoming agendas, and shortcut availability)
  app.get('/api/auth/login-config', (_req, res) => {
    const programMap: Record<string, string> = {};
    for (const pr of workspaceState.programs) {
      programMap[pr.id] = pr.nama;
    }

    const institution: LoginInstitutionInfo = {
      namaPesantren: workspaceState.settings.namaPesantren,
      semesterAktif: workspaceState.settings.semesterAktif,
      tahunAjaranAktif: workspaceState.settings.tahunAjaranAktif,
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

    const sa = userDirectory.get('usr-superadmin');
    const superadminShortcutAvailable = Boolean(
      sa && sa.aktif && verifyPassword(getDefaultSuperadminPassword(), sa.passwordHash)
    );

    res.json({
      institution,
      agendas,
      superadminShortcutAvailable,
    });
  });

  // Superadmin 1-click login shortcut (active only while default password has not been changed)
  app.post('/api/auth/superadmin-shortcut', (_req, res) => {
    const sa = userDirectory.get('usr-superadmin');
    if (!sa || !sa.aktif) {
      res.status(403).json({ error: 'Akun Superadmin sedang dinonaktifkan.' });
      return;
    }
    if (!verifyPassword(getDefaultSuperadminPassword(), sa.passwordHash)) {
      res.status(403).json({
        error:
          'Pintasan masuk nonaktif karena kata sandi Superadmin telah diubah. Silakan masuk menggunakan formulir Login User.',
      });
      return;
    }

    sealPasswordInMemory(sa.id, getDefaultSuperadminPassword());
    const token = signSessionToken(sa);
    const staffUser: StaffUser = {
      uid: sa.id,
      email: `${sa.username}@artic.arrobbani.local`,
      nama: sa.nama,
      role: sa.role,
      jabatan: sa.jabatan,
      ...(sa.pembinaId ? { pembinaId: sa.pembinaId } : {}),
      ...(sa.allowedFeatures ? { allowedFeatures: sa.allowedFeatures } : {}),
      aktif: sa.aktif,
      updatedAt: sa.updatedAt,
    };

    res.json({ token, user: staffUser });
  });

  // Username + password login
  app.post('/api/auth/login', (req, res) => {
    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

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

    sealPasswordInMemory(found.id, password);

    const token = signSessionToken(found);
    const staffUser: StaffUser = {
      uid: found.id,
      email: `${found.username}@artic.arrobbani.local`,
      nama: found.nama,
      role: found.role,
      jabatan: found.jabatan,
      ...(found.pembinaId ? { pembinaId: found.pembinaId } : {}),
      ...(found.allowedFeatures ? { allowedFeatures: found.allowedFeatures } : {}),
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

  // List user login accounts (Admin / Pimpinan / Direktur with accounts feature)
  app.get(
    '/api/auth/users',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    requireFeature('accounts'),
    (_req, res) => {
      const list = Array.from(userDirectory.values()).map((u) => toPublicUserSummary(u));
      res.json({ users: list });
    }
  );

  // Superadmin-only: reveal sealed in-memory password for a UserLoginAccount
  app.post(
    '/api/auth/users/:id/reveal-password',
    authenticateRequest,
    requireRole(['superadmin']),
    (req: AuthedRequest, res) => {
      const targetId = String(req.params.id || '');
      const target = userDirectory.get(targetId);
      if (!target) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' });
        return;
      }
      const password = unsealPasswordInMemory(targetId);
      if (password === null) {
        res.json({ available: false, password: null });
        return;
      }
      res.json({ available: true, password });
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
      const allowedFeaturesInput = req.body?.allowedFeatures;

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
      const trimmedNewPassword = newPassword.trim();
      const passwordHash = trimmedNewPassword
        ? hashPassword(trimmedNewPassword)
        : existing!.passwordHash;

      if (trimmedNewPassword) {
        sealPasswordInMemory(targetId, trimmedNewPassword);
      }

      const sanitizedFeatures =
        allowedFeaturesInput !== undefined
          ? sanitizeAllowedFeatures(allowedFeaturesInput, role)
          : existing?.allowedFeatures
            ? sanitizeAllowedFeatures(existing.allowedFeatures, role)
            : undefined;

      const updatedRecord: StoredUserRecord = {
        id: targetId,
        username: usernameRaw,
        nama,
        role,
        jabatan: jabatan || (role === 'pimpinan' ? 'Pimpinan Pondok' : 'Pembina ARTIC'),
        ...(pembinaId ? { pembinaId } : {}),
        aktif,
        ...(sanitizedFeatures ? { allowedFeatures: sanitizedFeatures } : {}),
        passwordHash,
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      userDirectory.set(targetId, updatedRecord);
      persistServerRuntimeState();
      res.json({ user: toPublicUserSummary(updatedRecord) });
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
      sealedPasswordStore.delete(targetId);
      persistServerRuntimeState();
      res.json({ ok: true });
    }
  );

  // ==================== WORKSPACE API (AUTHENTICATED ONLY) ====================
  app.get('/api/workspace', authenticateRequest, (_req, res) => {
    res.json({
      database: workspaceState,
    });
  });

  app.get('/api/workspace/default-dataset', authenticateRequest, (_req, res) => {
    res.json(loadInitialSnapshot());
  });

  app.put(
    '/api/workspace/settings',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    requireFeature('settings'),
    (req: AuthedRequest, res) => {
      const incoming = req.body as Partial<InstitutionSettings>;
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
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      persistServerRuntimeState();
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
    | 'sertifikat'
    | 'laporanKegiatan'
    | 'penilaian';

  const COLLECTION_FEATURE_MAP: Record<ArrayCollectionKey, FeatureKey | 'programs'> = {
    pembina: 'pembina',
    programs: 'programs',
    santri: 'santri',
    inovasi: 'inovasi',
    jadwal: 'jadwal',
    kehadiran: 'kehadiran',
    perkembangan: 'perkembangan',
    events: 'events',
    prestasi: 'prestasi',
    sertifikat: 'sertifikat',
    laporanKegiatan: 'laporanKegiatan',
    penilaian: 'penilaian',
  };

  const ALLOWED_COLLECTIONS = new Set<ArrayCollectionKey>(
    Object.keys(COLLECTION_FEATURE_MAP) as ArrayCollectionKey[]
  );

  app.post('/api/workspace/collection/:name', authenticateRequest, (req: AuthedRequest, res) => {
    const colName = String(req.params.name || '') as ArrayCollectionKey;
    if (!ALLOWED_COLLECTIONS.has(colName)) {
      res.status(400).json({ error: 'Koleksi tidak valid.' });
      return;
    }
    const requiredFeature = COLLECTION_FEATURE_MAP[colName];
    if (!hasFeatureAccess(req.staffCaller, requiredFeature)) {
      res.status(403).json({ error: 'Fitur ini tidak diaktifkan untuk akun Anda.' });
      return;
    }

    const role = req.staffCaller?.role || 'pembina';
    const isLeadership = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
    if (colName === 'pembina' && !isLeadership) {
      res.status(403).json({ error: 'Hanya pimpinan/direktur/superadmin dapat mengubah data pembina.' });
      return;
    }

    const item = req.body as Record<string, unknown> & { id?: string; status?: string };
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) {
      res.status(400).json({ error: 'Data item tidak valid.' });
      return;
    }

    if (colName === 'santri') {
      item.nik = typeof item.nik === 'string' ? item.nik.trim().slice(0, 32) : '';
    }
    if (colName === 'kehadiran') {
      const validStatuses = ['Hadir', 'Izin', 'Sakit', 'Alpha'];
      item.records = Array.isArray(item.records)
        ? item.records
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .slice(0, 200)
            .map((r) => {
              const note =
                typeof r.keterangan === 'string' ? r.keterangan.trim().slice(0, 200) : '';
              return note
                ? {
                    santriId: String(r.santriId || '').trim().slice(0, 128),
                    status: validStatuses.includes(String(r.status)) ? String(r.status) : 'Hadir',
                    keterangan: note,
                  }
                : {
                    santriId: String(r.santriId || '').trim().slice(0, 128),
                    status: validStatuses.includes(String(r.status)) ? String(r.status) : 'Hadir',
                  };
            })
            .filter((r) => r.santriId)
        : [];
      item.mediaDokumentasi = sanitizeMediaAttachments(item.mediaDokumentasi);
    }
    if (colName === 'events') {
      item.mediaDokumentasi = sanitizeMediaAttachments(item.mediaDokumentasi);
    }
    if (colName === 'prestasi') {
      item.fotoJuaraUrl = sanitizeMediaUrl(item.fotoJuaraUrl);
      item.mediaDokumentasi = sanitizeMediaAttachments(item.mediaDokumentasi);
    }
    if (colName === 'sertifikat') {
      item.fotoJuaraUrl = sanitizeMediaUrl(item.fotoJuaraUrl);
      item.mediaLampiran = sanitizeMediaAttachments(item.mediaLampiran);
    }
    if (colName === 'laporanKegiatan') {
      const validKategori = ['Pembinaan', 'Perlombaan', 'Kegiatan Lainnya'];
      const validStatus = ['Draft', 'Diajukan', 'Disetujui'];
      item.judul = typeof item.judul === 'string' ? item.judul.trim().slice(0, 240) : '';
      if (!item.judul) {
        res.status(400).json({ error: 'Judul laporan kegiatan wajib diisi.' });
        return;
      }
      item.kategori = validKategori.includes(String(item.kategori))
        ? String(item.kategori)
        : 'Pembinaan';
      item.tanggalMulai =
        typeof item.tanggalMulai === 'string' && item.tanggalMulai.trim()
          ? item.tanggalMulai.trim().slice(0, 32)
          : new Date().toISOString().slice(0, 10);
      if (typeof item.tanggalSelesai === 'string') {
        item.tanggalSelesai = item.tanggalSelesai.trim().slice(0, 32);
      }
      item.lokasi = typeof item.lokasi === 'string' ? item.lokasi.trim().slice(0, 240) : '';
      if (typeof item.programId === 'string') item.programId = item.programId.trim().slice(0, 128);
      if (typeof item.eventId === 'string') item.eventId = item.eventId.trim().slice(0, 128);
      item.penanggungJawab =
        typeof item.penanggungJawab === 'string' && item.penanggungJawab.trim()
          ? item.penanggungJawab.trim().slice(0, 160)
          : req.staffCaller?.nama || 'Pembina ARTIC';
      if (typeof item.pembinaId === 'string') item.pembinaId = item.pembinaId.trim().slice(0, 128);
      if (item.jumlahPeserta !== undefined) {
        const n = Number(item.jumlahPeserta);
        item.jumlahPeserta = Number.isFinite(n) ? Math.max(0, Math.min(5000, Math.round(n))) : 0;
      }
      item.ringkasanKegiatan =
        typeof item.ringkasanKegiatan === 'string'
          ? item.ringkasanKegiatan.trim().slice(0, 2500)
          : '';
      if (typeof item.hasilCapaian === 'string') {
        item.hasilCapaian = item.hasilCapaian.trim().slice(0, 1500);
      }
      if (typeof item.kendalaTindakLanjut === 'string') {
        item.kendalaTindakLanjut = item.kendalaTindakLanjut.trim().slice(0, 1500);
      }
      const nextStatus = validStatus.includes(String(item.status)) ? String(item.status) : 'Draft';
      if (!isLeadership && nextStatus === 'Disetujui') {
        res.status(403).json({
          error: 'Hanya Pimpinan Pondok, Direktur ARTIC, atau Superadmin yang dapat menyetujui laporan.',
        });
        return;
      }
      item.status = nextStatus;
      item.mediaLampiran = sanitizeMediaAttachments(item.mediaLampiran);
      item.updatedAt = new Date().toISOString().slice(0, 10);
    }

    const list = workspaceState[colName] as Array<{ id: string; status?: string }>;
    const idx = list.findIndex((x) => x.id === item.id);
    if (colName === 'events' && idx !== -1 && list[idx].status === 'Selesai' && role !== 'superadmin') {
      res.status(403).json({ error: 'Agenda berstatus Selesai hanya dapat diubah oleh Superadmin.' });
      return;
    }
    if (colName === 'laporanKegiatan' && idx !== -1 && list[idx].status === 'Disetujui' && !isLeadership) {
      res.status(403).json({
        error: 'Laporan yang telah Disetujui hanya dapat diubah oleh Pimpinan, Direktur ARTIC, atau Superadmin.',
      });
      return;
    }

    if (idx === -1) {
      list.unshift(item as { id: string });
    } else {
      list[idx] = item as { id: string };
    }
    persistServerRuntimeState();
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
      const requiredFeature = COLLECTION_FEATURE_MAP[colName];
      if (!hasFeatureAccess(req.staffCaller, requiredFeature)) {
        res.status(403).json({ error: 'Fitur ini tidak diaktifkan untuk akun Anda.' });
        return;
      }
      if (colName === 'pembina' && req.staffCaller?.role !== 'superadmin') {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat menghapus data pembina.' });
        return;
      }
      const list = workspaceState[colName] as Array<{ id: string }>;
      const next = list.filter((x) => x.id !== targetId);
      (workspaceState[colName] as Array<{ id: string }>) = next;
      persistServerRuntimeState();
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/workspace/sync',
    authenticateRequest,
    requireRole(['superadmin', 'pimpinan', 'direktur']),
    requireFeature('settings'),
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
      if (Array.isArray(incoming.sertifikat)) workspaceState.sertifikat = incoming.sertifikat;
      if (Array.isArray(incoming.laporanKegiatan)) {
        workspaceState.laporanKegiatan = incoming.laporanKegiatan;
      }
      if (Array.isArray(incoming.penilaian)) workspaceState.penilaian = incoming.penilaian;
      persistServerRuntimeState();
      res.json({ database: workspaceState });
    }
  );

  // Block HTTP access to hidden dotfiles (e.g. .artic-runtime-state.json, .env)
  app.use((req, res, next) => {
    if (/\/\.[^/]+/.test(req.path)) {
      res.status(404).end();
      return;
    }
    next();
  });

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
