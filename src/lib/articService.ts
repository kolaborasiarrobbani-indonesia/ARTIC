import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  ArticDatabase,
  EventItem,
  Inovasi,
  InstitutionSettings,
  Jadwal,
  Kehadiran,
  Pembina,
  PembinaPublic,
  Penilaian,
  Perkembangan,
  Prestasi,
  Program,
  PublicMetadata,
  RiwayatWa,
  Santri,
  StaffInvite,
  StaffUser,
} from '../types/artic';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  extractPublicPortalData,
  fetchInitialArticDataset,
  type PublicPortalData,
} from './defaultData';

export function normalizeInviteId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function sanitizeId(id: string): string {
  const cleaned = id.trim().replace(/[^a-zA-Z0-9_\-]/g, '-');
  return cleaned.slice(0, 128) || `id-${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampArr(val: unknown, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((v) => String(v)).slice(0, maxLen);
}

// ==================== AUTH & RBAC RESOLUTION ====================
export async function resolveStaffUser(user: User): Promise<StaffUser | null> {
  if (!user.email || !user.emailVerified) {
    return null;
  }
  const emailLower = user.email.toLowerCase();
  const userRef = doc(db, 'staffUsers', user.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as StaffUser;
      return data.aktif ? data : null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staffUsers/${user.uid}`);
  }

  // Bootstrapped Superadmin
  if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    const adminProfile: StaffUser = {
      uid: user.uid,
      email: emailLower,
      nama: clampStr(user.displayName || 'Administrator Utama Arrobbani', 160),
      role: 'superadmin',
      jabatan: 'Superadmin Sistem ARTIC',
      aktif: true,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    try {
      await setDoc(userRef, adminProfile);
      return adminProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `staffUsers/${user.uid}`);
    }
  }

  // Check active invite for this verified Google email
  const inviteId = normalizeInviteId(emailLower);
  const inviteRef = doc(db, 'staffInvites', inviteId);
  try {
    const inviteSnap = await getDoc(inviteRef);
    if (inviteSnap.exists()) {
      const invite = inviteSnap.data() as StaffInvite;
      if (invite.aktif && invite.email.toLowerCase() === emailLower) {
        const staffProfile: StaffUser = {
          uid: user.uid,
          email: emailLower,
          nama: clampStr(invite.nama || user.displayName || emailLower, 160),
          role: invite.role,
          jabatan: clampStr(invite.jabatan || 'Pembina ARTIC', 160),
          ...(invite.pembinaId ? { pembinaId: clampStr(invite.pembinaId, 128) } : {}),
          aktif: true,
          updatedAt: new Date().toISOString().slice(0, 10),
        };
        await setDoc(userRef, staffProfile);
        return staffProfile;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staffInvites/${inviteId}`);
  }

  return null;
}

// ==================== AUTHENTICATED PORTAL LOADER ====================
export async function loadPublicPortalData(): Promise<{
  publicData: PublicPortalData;
  isCloudSeeded: boolean;
}> {
  const metaSnap = await getDoc(doc(db, 'metadata', 'publicStats'));
  if (!metaSnap.exists() || !(metaSnap.data() as PublicMetadata).seeded) {
    const fallback = await fetchInitialArticDataset();
    return {
      publicData: extractPublicPortalData(fallback),
      isCloudSeeded: false,
    };
  }

  const metadata = metaSnap.data() as PublicMetadata;
  const [
    settingsSnap,
    programsSnap,
    pembinaSnap,
    inovasiSnap,
    jadwalSnap,
    eventsSnap,
    prestasiSnap,
    santriSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'settings', 'main')),
    getDocs(query(collection(db, 'programs'), where('statusAktif', '==', true), limit(100))),
    getDocs(query(collection(db, 'pembinaPublic'), where('statusAktif', '==', true), limit(100))),
    getDocs(query(collection(db, 'inovasi'), where('tahun', '!=', ''), limit(100))),
    getDocs(query(collection(db, 'jadwal'), where('hari', '!=', ''), limit(100))),
    getDocs(query(collection(db, 'events'), where('tampilDiPublik', '==', true), limit(100))),
    getDocs(query(collection(db, 'prestasi'), where('tingkat', '!=', ''), limit(150))),
    getDocs(query(collection(db, 'santri'), limit(250))),
  ]);

  const santriNameLookup: Record<string, string> = {};
  for (const d of santriSnap.docs) {
    const s = d.data() as Santri;
    santriNameLookup[s.id] = s.nama;
  }

  const fallbackSettings: InstitutionSettings = {
    namaPesantren: 'Pondok Pesantren Arrobbani Wanasaba',
    alamatPesantren: '',
    namaPimpinan: '',
    namaKoordinatorArtic: '',
    semesterAktif: 'Ganjil',
    tahunAjaranAktif: '2026/2027',
    templateWaMingguan: '',
    templateWaRapor: '',
    showTempCredentials: true,
  };

  return {
    isCloudSeeded: true,
    publicData: {
      settings: settingsSnap.exists()
        ? (settingsSnap.data() as InstitutionSettings)
        : fallbackSettings,
      metadata,
      programs: programsSnap.docs.map((d) => d.data() as Program),
      pembinaPublic: pembinaSnap.docs.map((d) => d.data() as PembinaPublic),
      inovasi: inovasiSnap.docs.map((d) => d.data() as Inovasi),
      jadwal: jadwalSnap.docs.map((d) => d.data() as Jadwal),
      events: eventsSnap.docs.map((d) => d.data() as EventItem),
      prestasi: prestasiSnap.docs.map((d) => d.data() as Prestasi),
      santriNameLookup,
    },
  };
}

// ==================== STAFF FULL DATABASE LOADER ====================
export async function loadStaffDatabase(
  canViewAccounts: boolean,
  autoProvisionInvites = false
): Promise<{
  database: ArticDatabase;
  staffUsers: StaffUser[];
  staffInvites: StaffInvite[];
  isCloudSeeded: boolean;
}> {
  let metaSeeded = false;
  try {
    const metaSnap = await getDoc(doc(db, 'metadata', 'publicStats'));
    metaSeeded = metaSnap.exists() && Boolean((metaSnap.data() as PublicMetadata).seeded);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'metadata/publicStats');
  }

  if (!metaSeeded) {
    const initial = await fetchInitialArticDataset();
    return {
      database: initial,
      staffUsers: [],
      staffInvites: [],
      isCloudSeeded: false,
    };
  }

  try {
    const [
      settingsSnap,
      pembinaSnap,
      programsSnap,
      santriSnap,
      inovasiSnap,
      jadwalSnap,
      kehadiranSnap,
      perkembanganSnap,
      eventsSnap,
      prestasiSnap,
      penilaianSnap,
      riwayatWaSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'settings', 'main')),
      getDocs(query(collection(db, 'pembina'), limit(150))),
      getDocs(query(collection(db, 'programs'), limit(150))),
      getDocs(query(collection(db, 'santri'), limit(250))),
      getDocs(query(collection(db, 'inovasi'), limit(150))),
      getDocs(query(collection(db, 'jadwal'), limit(150))),
      getDocs(query(collection(db, 'kehadiran'), limit(250))),
      getDocs(query(collection(db, 'perkembangan'), limit(250))),
      getDocs(query(collection(db, 'events'), limit(150))),
      getDocs(query(collection(db, 'prestasi'), limit(250))),
      getDocs(query(collection(db, 'penilaian'), limit(250))),
      getDocs(query(collection(db, 'riwayatWa'), limit(250))),
    ]);

    let staffUsers: StaffUser[] = [];
    let staffInvites: StaffInvite[] = [];
    if (canViewAccounts) {
      const [usersSnap, invitesSnap] = await Promise.all([
        getDocs(query(collection(db, 'staffUsers'), limit(100))),
        getDocs(query(collection(db, 'staffInvites'), limit(100))),
      ]);
      staffUsers = usersSnap.docs.map((d) => d.data() as StaffUser);
      staffInvites = invitesSnap.docs.map((d) => d.data() as StaffInvite);
    }

    const fallback = await fetchInitialArticDataset();
    const resolvedSettings = settingsSnap.exists()
      ? (settingsSnap.data() as InstitutionSettings)
      : fallback.settings;
    const resolvedPembina = pembinaSnap.docs.map((d) => d.data() as Pembina);

    if (
      canViewAccounts &&
      autoProvisionInvites &&
      (staffInvites.length === 0 || !staffInvites.some((i) => i.role === 'pimpinan'))
    ) {
      staffInvites = await seedOfficialStaffInvites(
        resolvedSettings,
        resolvedPembina,
        staffInvites
      );
    }

    return {
      isCloudSeeded: true,
      staffUsers,
      staffInvites,
      database: {
        settings: resolvedSettings,
        pembina: resolvedPembina,
        programs: programsSnap.docs.map((d) => d.data() as Program),
        santri: santriSnap.docs.map((d) => d.data() as Santri),
        inovasi: inovasiSnap.docs.map((d) => d.data() as Inovasi),
        jadwal: jadwalSnap.docs.map((d) => d.data() as Jadwal),
        kehadiran: kehadiranSnap.docs.map((d) => d.data() as Kehadiran),
        perkembangan: perkembanganSnap.docs.map((d) => d.data() as Perkembangan),
        events: eventsSnap.docs.map((d) => d.data() as EventItem),
        prestasi: prestasiSnap.docs.map((d) => d.data() as Prestasi),
        penilaian: penilaianSnap.docs.map((d) => d.data() as Penilaian),
        riwayatWa: riwayatWaSnap.docs.map((d) => d.data() as RiwayatWa),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staffDatabase');
  }
}

// ==================== SANITIZATION HELPERS ====================
function cleanSettings(s: InstitutionSettings): InstitutionSettings {
  return {
    namaPesantren: clampStr(s.namaPesantren || 'Pondok Pesantren Arrobbani Wanasaba', 200),
    alamatPesantren: clampStr(s.alamatPesantren, 400),
    namaPimpinan: clampStr(s.namaPimpinan, 160),
    namaKoordinatorArtic: clampStr(s.namaKoordinatorArtic, 160),
    semesterAktif: s.semesterAktif === 'Genap' ? 'Genap' : 'Ganjil',
    tahunAjaranAktif: clampStr(s.tahunAjaranAktif || '2026/2027', 32),
    templateWaMingguan: clampStr(s.templateWaMingguan, 1000),
    templateWaRapor: clampStr(s.templateWaRapor, 1000),
    showTempCredentials: s.showTempCredentials !== false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

function cleanPembina(p: Pembina): { full: Pembina; pub: PembinaPublic } {
  const id = sanitizeId(p.id);
  const programIds = clampArr(p.programIds, 25);
  return {
    full: {
      id,
      nip: clampStr(p.nip || 'ARTIC-000', 64),
      nama: clampStr(p.nama, 160),
      bidangKeahlian: clampStr(p.bidangKeahlian, 200),
      peran: clampStr(p.peran || 'Pembina Ekstrakurikuler', 100),
      noWa: clampStr(p.noWa, 32),
      pendidikan: clampStr(p.pendidikan, 160),
      statusAktif: Boolean(p.statusAktif),
      programIds,
    },
    pub: {
      id,
      nama: clampStr(p.nama, 160),
      bidangKeahlian: clampStr(p.bidangKeahlian, 200),
      peran: clampStr(p.peran || 'Pembina Ekstrakurikuler', 100),
      pendidikan: clampStr(p.pendidikan, 160),
      statusAktif: Boolean(p.statusAktif),
      programIds,
    },
  };
}

function cleanProgram(p: Program): Program {
  return {
    id: sanitizeId(p.id),
    kode: clampStr(p.kode, 40),
    nama: clampStr(p.nama, 200),
    jenis: p.jenis === 'pembinaan' ? 'pembinaan' : 'ekstrakurikuler',
    bidang: clampStr(p.bidang || 'Umum', 120),
    deskripsi: clampStr(p.deskripsi, 1500),
    pembinaId: clampStr(p.pembinaId, 128),
    kuota: Math.max(0, Math.min(1000, Number(p.kuota || 25))),
    targetCapaian: clampStr(p.targetCapaian, 600),
    statusAktif: Boolean(p.statusAktif),
    indikatorPenilaian: Array.isArray(p.indikatorPenilaian)
      ? p.indikatorPenilaian.slice(0, 20).map((ind) => ({
          id: sanitizeId(ind.id),
          nama: clampStr(ind.nama, 160),
          bobot: Math.max(0, Math.min(100, Number(ind.bobot || 0))),
          deskripsiPanduan: clampStr(ind.deskripsiPanduan, 400),
        }))
      : [],
  };
}

function cleanSantri(s: Santri): Santri {
  return {
    id: sanitizeId(s.id),
    nis: clampStr(s.nis, 40),
    nama: clampStr(s.nama, 160),
    jenisKelamin: s.jenisKelamin === 'Putri' ? 'Putri' : 'Putra',
    kelas: clampStr(s.kelas, 64),
    sekolahAsal: clampStr(s.sekolahAsal, 160),
    asrama: clampStr(s.asrama || '-', 120),
    minatBakat: clampArr(s.minatBakat, 20),
    potensiUtama: clampStr(s.potensiUtama, 240),
    namaWali: clampStr(s.namaWali || '-', 160),
    noWaWali: clampStr(s.noWaWali, 32),
    programIds: clampArr(s.programIds, 25),
    catatanKhusus: clampStr(s.catatanKhusus, 1000),
  };
}

function cleanInovasi(item: Inovasi): Inovasi {
  const validTahap = ['Ideasi', 'Prototipe', 'Implementasi', 'Kompetisi'];
  return {
    id: sanitizeId(item.id),
    kodeKarya: clampStr(item.kodeKarya, 64),
    judul: clampStr(item.judul, 240),
    kategori: clampStr(item.kategori, 120),
    deskripsi: clampStr(item.deskripsi, 2000),
    programId: clampStr(item.programId, 128),
    pembinaId: clampStr(item.pembinaId, 128),
    santriIds: clampArr(item.santriIds, 30),
    tahap: validTahap.includes(item.tahap) ? item.tahap : 'Ideasi',
    tahun: clampStr(item.tahun || '2026', 16),
    dampakKarya: clampStr(item.dampakKarya, 1000),
  };
}

function cleanJadwal(j: Jadwal): Jadwal {
  return {
    id: sanitizeId(j.id),
    programId: clampStr(j.programId, 128),
    pembinaId: clampStr(j.pembinaId, 128),
    hari: clampStr(j.hari || 'Sabtu', 32),
    jamMulai: clampStr(j.jamMulai, 16),
    jamSelesai: clampStr(j.jamSelesai, 16),
    lokasi: clampStr(j.lokasi, 200),
    fokusMateri: clampStr(j.fokusMateri, 500),
    frekuensi: clampStr(j.frekuensi || 'Mingguan', 64),
  };
}

function cleanKehadiran(k: Kehadiran): Kehadiran {
  return {
    id: sanitizeId(k.id),
    tanggal: clampStr(k.tanggal, 32),
    programId: clampStr(k.programId, 128),
    pembinaId: clampStr(k.pembinaId, 128),
    materiPertemuan: clampStr(k.materiPertemuan, 600),
    records: Array.isArray(k.records)
      ? k.records.slice(0, 200).map((r) => ({
          santriId: clampStr(r.santriId, 128),
          status: r.status,
          ...(r.keterangan ? { keterangan: clampStr(r.keterangan, 200) } : {}),
        }))
      : [],
  };
}

function cleanPerkembangan(p: Perkembangan): Perkembangan {
  return {
    id: sanitizeId(p.id),
    tanggal: clampStr(p.tanggal, 32),
    santriId: clampStr(p.santriId, 128),
    programId: clampStr(p.programId, 128),
    pembinaId: clampStr(p.pembinaId, 128),
    aspekDiamati: clampStr(p.aspekDiamati, 240),
    levelCapaian: clampStr(p.levelCapaian, 100),
    catatan: clampStr(p.catatan, 1500),
    tindakLanjut: clampStr(p.tindakLanjut, 1000),
  };
}

function cleanEvent(e: EventItem): EventItem {
  const validStatus = ['Terjadwal', 'Persiapan', 'Berlangsung', 'Selesai'];
  return {
    id: sanitizeId(e.id),
    namaEvent: clampStr(e.namaEvent, 240),
    jenis: clampStr(e.jenis || 'Lomba', 64),
    penyelenggara: clampStr(e.penyelenggara, 200),
    jenisPenyelenggara: clampStr(e.jenisPenyelenggara || 'Resmi Pemerintah', 100),
    tingkat: clampStr(e.tingkat || 'Kabupaten', 64),
    tanggalMulai: clampStr(e.tanggalMulai, 32),
    tanggalSelesai: clampStr(e.tanggalSelesai || e.tanggalMulai, 32),
    lokasi: clampStr(e.lokasi, 240),
    programId: clampStr(e.programId, 128),
    delegasiSantriIds: clampArr(e.delegasiSantriIds, 100),
    pembinaPendampingId: clampStr(e.pembinaPendampingId, 128),
    pembinaIds: clampArr(e.pembinaIds || (e.pembinaPendampingId ? [e.pembinaPendampingId] : []), 30),
    status: validStatus.includes(e.status) ? e.status : 'Terjadwal',
    targetHasil: clampStr(e.targetHasil, 400),
    deskripsi: clampStr(e.deskripsi, 1500),
    tampilDiPublik: e.tampilDiPublik !== false,
  };
}

function cleanPrestasi(p: Prestasi): Prestasi {
  return {
    id: sanitizeId(p.id),
    santriId: clampStr(p.santriId, 128),
    ...(p.eventId ? { eventId: clampStr(p.eventId, 128) } : {}),
    programId: clampStr(p.programId, 128),
    pembinaId: clampStr(p.pembinaId, 128),
    judulPrestasi: clampStr(p.judulPrestasi, 240),
    peringkat: clampStr(p.peringkat, 80),
    tingkat: clampStr(p.tingkat || 'Kabupaten', 64),
    kategori: clampStr(p.kategori, 120),
    penyelenggara: clampStr(p.penyelenggara, 200),
    jenisPenyelenggara: clampStr(p.jenisPenyelenggara, 100),
    tanggal: clampStr(p.tanggal, 32),
    noSertifikat: clampStr(p.noSertifikat, 120),
  };
}

function cleanPenilaian(n: Penilaian): Penilaian {
  const skorMap: Record<string, number> = {};
  if (n.skorIndikator && typeof n.skorIndikator === 'object') {
    for (const [k, v] of Object.entries(n.skorIndikator)) {
      skorMap[k] = Math.max(0, Math.min(100, Number(v || 0)));
    }
  }
  const validPred = ['A', 'B', 'C', 'D'];
  return {
    id: sanitizeId(n.id),
    santriId: clampStr(n.santriId, 128),
    programId: clampStr(n.programId, 128),
    semester: n.semester === 'Genap' ? 'Genap' : 'Ganjil',
    tahunAjaran: clampStr(n.tahunAjaran || '2026/2027', 32),
    skorIndikator: skorMap,
    nilaiAkhir: Math.max(0, Math.min(100, Number(n.nilaiAkhir || 0))),
    predikat: validPred.includes(n.predikat) ? n.predikat : 'A',
    kualifikasiDipilih: clampStr(n.kualifikasiDipilih || 'baik', 40),
    selectedIndikatorIds: clampArr(n.selectedIndikatorIds, 20),
    selectedEventIds: clampArr(n.selectedEventIds, 20),
    includeKualifikasi: Boolean(n.includeKualifikasi),
    includeIndikator: Boolean(n.includeIndikator),
    includeKehadiran: Boolean(n.includeKehadiran),
    includePengutusan: Boolean(n.includePengutusan),
    gayaKalimat: n.gayaKalimat === 'naratif' ? 'naratif' : 'padat',
    deskripsiOtomatis: clampStr(n.deskripsiOtomatis, 2000),
    deskripsiFinal: clampStr(n.deskripsiFinal, 2000),
    catatanPembina: clampStr(n.catatanPembina, 1000),
    tanggalUpdate: clampStr(n.tanggalUpdate || new Date().toISOString().slice(0, 10), 32),
  };
}

function cleanRiwayatWa(w: RiwayatWa): RiwayatWa {
  return {
    id: sanitizeId(w.id),
    tanggalKirim: clampStr(w.tanggalKirim, 32),
    santriId: clampStr(w.santriId, 128),
    namaWali: clampStr(w.namaWali, 160),
    noWaWali: clampStr(w.noWaWali, 32),
    periodeLaporan: clampStr(w.periodeLaporan, 64),
    ringkasanPesan: clampStr(w.ringkasanPesan, 1500),
    statusKirim: clampStr(w.statusKirim, 64),
  };
}

// ==================== EXPLICIT BATCHED CLOUD SEEDING / JSON IMPORT ====================
export async function syncDatasetToFirestore(dataset: ArticDatabase): Promise<void> {
  const ops: Array<{ ref: ReturnType<typeof doc>; data: unknown }> = [];

  ops.push({ ref: doc(db, 'settings', 'main'), data: cleanSettings(dataset.settings) });

  for (const p of dataset.pembina) {
    const cleaned = cleanPembina(p);
    ops.push({ ref: doc(db, 'pembina', cleaned.full.id), data: cleaned.full });
    ops.push({ ref: doc(db, 'pembinaPublic', cleaned.pub.id), data: cleaned.pub });
  }
  for (const pr of dataset.programs) {
    const c = cleanProgram(pr);
    ops.push({ ref: doc(db, 'programs', c.id), data: c });
  }
  for (const s of dataset.santri) {
    const c = cleanSantri(s);
    ops.push({ ref: doc(db, 'santri', c.id), data: c });
  }
  for (const inv of dataset.inovasi) {
    const c = cleanInovasi(inv);
    ops.push({ ref: doc(db, 'inovasi', c.id), data: c });
  }
  for (const j of dataset.jadwal) {
    const c = cleanJadwal(j);
    ops.push({ ref: doc(db, 'jadwal', c.id), data: c });
  }
  for (const k of dataset.kehadiran) {
    const c = cleanKehadiran(k);
    ops.push({ ref: doc(db, 'kehadiran', c.id), data: c });
  }
  for (const pkb of dataset.perkembangan) {
    const c = cleanPerkembangan(pkb);
    ops.push({ ref: doc(db, 'perkembangan', c.id), data: c });
  }
  for (const ev of dataset.events) {
    const c = cleanEvent(ev);
    ops.push({ ref: doc(db, 'events', c.id), data: c });
  }
  for (const prs of dataset.prestasi) {
    const c = cleanPrestasi(prs);
    ops.push({ ref: doc(db, 'prestasi', c.id), data: c });
  }
  for (const nl of dataset.penilaian) {
    const c = cleanPenilaian(nl);
    ops.push({ ref: doc(db, 'penilaian', c.id), data: c });
  }
  for (const wa of dataset.riwayatWa) {
    const c = cleanRiwayatWa(wa);
    ops.push({ ref: doc(db, 'riwayatWa', c.id), data: c });
  }

  const totalPutra = dataset.santri.filter((s) => s.jenisKelamin === 'Putra').length;
  const totalPutri = dataset.santri.filter((s) => s.jenisKelamin === 'Putri').length;
  const meta: PublicMetadata = {
    seeded: true,
    totalSantri: dataset.santri.length,
    totalPutra,
    totalPutri,
    seededAt: new Date().toISOString(),
  };
  ops.push({ ref: doc(db, 'metadata', 'publicStats'), data: meta });

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      for (const op of chunk) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batchImport');
  }
}

// ==================== SINGLE ENTITY MUTATIONS ====================
export async function saveSettingsDoc(settings: InstitutionSettings): Promise<InstitutionSettings> {
  const cleaned = cleanSettings(settings);
  try {
    await setDoc(doc(db, 'settings', 'main'), cleaned);
    return cleaned;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/main');
  }
}

export async function savePembinaDoc(pembina: Pembina): Promise<Pembina> {
  const { full, pub } = cleanPembina(pembina);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'pembina', full.id), full);
    batch.set(doc(db, 'pembinaPublic', pub.id), pub);
    await batch.commit();
    return full;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pembina/${full.id}`);
  }
}

export async function deletePembinaDoc(id: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'pembina', id));
    batch.delete(doc(db, 'pembinaPublic', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pembina/${id}`);
  }
}

export async function saveProgramDoc(program: Program): Promise<Program> {
  const c = cleanProgram(program);
  try {
    await setDoc(doc(db, 'programs', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `programs/${c.id}`);
  }
}

export async function deleteProgramDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'programs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `programs/${id}`);
  }
}

export async function saveSantriDoc(
  santri: Santri,
  allSantriAfter: Santri[],
  canUpdateStats = true
): Promise<Santri> {
  const c = cleanSantri(santri);
  const totalPutra = allSantriAfter.filter((s) => s.jenisKelamin === 'Putra').length;
  const totalPutri = allSantriAfter.filter((s) => s.jenisKelamin === 'Putri').length;
  try {
    await setDoc(doc(db, 'santri', c.id), c);
    if (canUpdateStats) {
      await setDoc(doc(db, 'metadata', 'publicStats'), {
        seeded: true,
        totalSantri: allSantriAfter.length,
        totalPutra,
        totalPutri,
        seededAt: new Date().toISOString(),
      });
    }
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `santri/${c.id}`);
  }
}

export async function deleteSantriDoc(id: string, allSantriAfter: Santri[]): Promise<void> {
  const totalPutra = allSantriAfter.filter((s) => s.jenisKelamin === 'Putra').length;
  const totalPutri = allSantriAfter.filter((s) => s.jenisKelamin === 'Putri').length;
  try {
    await deleteDoc(doc(db, 'santri', id));
    await setDoc(doc(db, 'metadata', 'publicStats'), {
      seeded: true,
      totalSantri: allSantriAfter.length,
      totalPutra,
      totalPutri,
      seededAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `santri/${id}`);
  }
}

export async function saveInovasiDoc(item: Inovasi): Promise<Inovasi> {
  const c = cleanInovasi(item);
  try {
    await setDoc(doc(db, 'inovasi', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inovasi/${c.id}`);
  }
}

export async function deleteInovasiDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inovasi', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `inovasi/${id}`);
  }
}

export async function saveJadwalDoc(item: Jadwal): Promise<Jadwal> {
  const c = cleanJadwal(item);
  try {
    await setDoc(doc(db, 'jadwal', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `jadwal/${c.id}`);
  }
}

export async function deleteJadwalDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'jadwal', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `jadwal/${id}`);
  }
}

export async function saveKehadiranDoc(item: Kehadiran): Promise<Kehadiran> {
  const c = cleanKehadiran(item);
  try {
    await setDoc(doc(db, 'kehadiran', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kehadiran/${c.id}`);
  }
}

export async function deleteKehadiranDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kehadiran', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kehadiran/${id}`);
  }
}

export async function savePerkembanganDoc(item: Perkembangan): Promise<Perkembangan> {
  const c = cleanPerkembangan(item);
  try {
    await setDoc(doc(db, 'perkembangan', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `perkembangan/${c.id}`);
  }
}

export async function deletePerkembanganDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'perkembangan', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `perkembangan/${id}`);
  }
}

export async function saveEventDoc(item: EventItem): Promise<EventItem> {
  const c = cleanEvent(item);
  try {
    await setDoc(doc(db, 'events', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${c.id}`);
  }
}

export async function deleteEventDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${id}`);
  }
}

export async function savePrestasiDoc(item: Prestasi): Promise<Prestasi> {
  const c = cleanPrestasi(item);
  try {
    await setDoc(doc(db, 'prestasi', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `prestasi/${c.id}`);
  }
}

export async function deletePrestasiDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'prestasi', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `prestasi/${id}`);
  }
}

export async function savePenilaianDoc(item: Penilaian): Promise<Penilaian> {
  const c = cleanPenilaian(item);
  try {
    await setDoc(doc(db, 'penilaian', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `penilaian/${c.id}`);
  }
}

export async function deletePenilaianDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'penilaian', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `penilaian/${id}`);
  }
}

export async function saveRiwayatWaDoc(item: RiwayatWa): Promise<RiwayatWa> {
  const c = cleanRiwayatWa(item);
  try {
    await setDoc(doc(db, 'riwayatWa', c.id), c);
    return c;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `riwayatWa/${c.id}`);
  }
}

export async function saveStaffInviteDoc(invite: Omit<StaffInvite, 'id'>): Promise<StaffInvite> {
  const emailLower = invite.email.trim().toLowerCase();
  const id = normalizeInviteId(emailLower);
  const payload: StaffInvite = {
    id,
    email: clampStr(emailLower, 160),
    nama: clampStr(invite.nama, 160),
    role: invite.role,
    jabatan: clampStr(invite.jabatan, 160),
    ...(invite.pembinaId ? { pembinaId: clampStr(invite.pembinaId, 128) } : {}),
    aktif: Boolean(invite.aktif),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  try {
    await setDoc(doc(db, 'staffInvites', id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffInvites/${id}`);
  }
}

export async function deleteStaffInviteDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staffInvites', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staffInvites/${id}`);
  }
}

export async function saveStaffUserDoc(user: StaffUser): Promise<StaffUser> {
  const payload: StaffUser = {
    uid: sanitizeId(user.uid),
    email: clampStr(user.email.toLowerCase(), 160),
    nama: clampStr(user.nama, 160),
    role: user.role,
    jabatan: clampStr(user.jabatan, 160),
    ...(user.pembinaId ? { pembinaId: clampStr(user.pembinaId, 128) } : {}),
    aktif: Boolean(user.aktif),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  try {
    await setDoc(doc(db, 'staffUsers', payload.uid), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffUsers/${payload.uid}`);
  }
}

function slugEmailPart(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/,.*$/, '')
    .replace(/\b(tgh|lc|ma|m\.a|s\.si|m\.pd|s\.pd\.i|s\.pd|q\.h|h|hj|ust|ustadz)\b/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return clean || 'pembina';
}

export function buildOfficialStaffInvites(
  settings: InstitutionSettings,
  pembinaList: Pembina[]
): StaffInvite[] {
  const today = new Date().toISOString().slice(0, 10);
  const matchedDirekturPembina = pembinaList.find((p) =>
    p.nama.toLowerCase().includes('helmi')
  );

  const coreInvites: Array<Omit<StaffInvite, 'id'>> = [
    {
      email: BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      nama: 'Administrator Utama ARTIC',
      role: 'superadmin',
      jabatan: 'Superadmin Sistem ARTIC',
      aktif: true,
      updatedAt: today,
    },
    {
      email: 'pimpinan.arrobbani@gmail.com',
      nama: clampStr(settings.namaPimpinan || 'TGH. Habiburrahman, Lc., M.A.', 160),
      role: 'pimpinan',
      jabatan: 'Pimpinan Pondok Pesantren Arrobbani Wanasaba',
      aktif: true,
      updatedAt: today,
    },
    {
      email: 'direktur.artic.arrobbani@gmail.com',
      nama: clampStr(settings.namaKoordinatorArtic || 'M. Helmi Hariadi, S.Si., M.Pd.', 160),
      role: 'direktur',
      jabatan: 'Direktur ARTIC',
      ...(matchedDirekturPembina ? { pembinaId: matchedDirekturPembina.id } : {}),
      aktif: true,
      updatedAt: today,
    },
  ];

  const usedEmails = new Set(coreInvites.map((i) => i.email));

  for (const p of pembinaList) {
    const baseSlug = slugEmailPart(p.nama);
    let candidate = `${baseSlug}.pembina.arrobbani@gmail.com`;
    let suffix = 2;
    while (usedEmails.has(candidate)) {
      candidate = `${baseSlug}.${suffix}.pembina.arrobbani@gmail.com`;
      suffix++;
    }
    usedEmails.add(candidate);

    coreInvites.push({
      email: candidate,
      nama: clampStr(p.nama, 160),
      role: 'pembina',
      jabatan: clampStr(p.peran || 'Pembina Ekstrakurikuler', 160),
      pembinaId: p.id,
      aktif: p.statusAktif !== false,
      updatedAt: today,
    });
  }

  return coreInvites.map((item) => ({
    ...item,
    id: normalizeInviteId(item.email),
  }));
}

export async function seedOfficialStaffInvites(
  settings: InstitutionSettings,
  pembinaList: Pembina[],
  existingInvites: StaffInvite[]
): Promise<StaffInvite[]> {
  const blueprint = buildOfficialStaffInvites(settings, pembinaList);
  const existingById = new Set(existingInvites.map((i) => i.id));
  const existingRoles = new Set(existingInvites.map((i) => i.role));
  const existingPembinaIds = new Set(
    existingInvites.filter((i) => i.pembinaId && i.role === 'pembina').map((i) => i.pembinaId!)
  );

  const toCreate: StaffInvite[] = [];
  for (const inv of blueprint) {
    if (existingById.has(inv.id)) continue;
    if (inv.role !== 'pembina' && existingRoles.has(inv.role)) continue;
    if (inv.role === 'pembina' && inv.pembinaId && existingPembinaIds.has(inv.pembinaId)) continue;
    toCreate.push(inv);
  }

  if (toCreate.length === 0) return existingInvites;

  try {
    const batch = writeBatch(db);
    for (const inv of toCreate) {
      batch.set(doc(db, 'staffInvites', inv.id), inv);
    }
    await batch.commit();
    return [...existingInvites, ...toCreate];
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'staffInvites');
  }
}
