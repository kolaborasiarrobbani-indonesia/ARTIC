export type UserRole = 'superadmin' | 'pimpinan' | 'direktur' | 'pembina';

export type FeatureKey =
  | 'dashboard'
  | 'santri'
  | 'pembina'
  | 'ekstrakurikuler'
  | 'pembinaan'
  | 'inovasi'
  | 'jadwal'
  | 'kehadiran'
  | 'perkembangan'
  | 'events'
  | 'prestasi'
  | 'sertifikat'
  | 'laporanKegiatan'
  | 'penilaian'
  | 'publicPortal'
  | 'settings'
  | 'accounts';

export interface AppFeatureMeta {
  key: FeatureKey;
  label: string;
  group: string;
  description: string;
}

export const APP_FEATURE_CATALOG: AppFeatureMeta[] = [
  {
    key: 'dashboard',
    label: 'Dashboard Utama',
    group: 'Utama',
    description: 'Ringkasan statistik santri, program, prestasi, dan aksi cepat.',
  },
  {
    key: 'santri',
    label: 'Data Santri & NIK',
    group: 'Basis Data',
    description: 'Kelola biodata, NIK, kelas, sekolah asal, dan pemetaan talenta santri.',
  },
  {
    key: 'pembina',
    label: 'Dewan Pembina',
    group: 'Basis Data',
    description: 'Lihat dan kelola data pembina/pelatih beserta bidang keahlian.',
  },
  {
    key: 'ekstrakurikuler',
    label: 'Ekstrakurikuler',
    group: 'Basis Data',
    description: 'Kelola daftar ekstrakurikuler, kuota, dan indikator.',
  },
  {
    key: 'pembinaan',
    label: 'Program Pembinaan',
    group: 'Basis Data',
    description: 'Kelola program pembinaan prestasi dan bobot indikator.',
  },
  {
    key: 'inovasi',
    label: 'Inovasi & Karya',
    group: 'Pembinaan & Inovasi',
    description: 'Catat riset, prototipe, dan karya inovasi santri.',
  },
  {
    key: 'jadwal',
    label: 'Jadwal Mingguan',
    group: 'Pembinaan & Inovasi',
    description: 'Atur jadwal pertemuan rutin pembinaan dan ekstrakurikuler.',
  },
  {
    key: 'kehadiran',
    label: 'Presensi & Keaktifan Santri',
    group: 'Pembinaan & Inovasi',
    description: 'Catatan presensi peserta didik dan rekap tingkat keaktifan per ekstrakurikuler atau program pembinaan.',
  },
  {
    key: 'perkembangan',
    label: 'Catatan Coaching',
    group: 'Pembinaan & Inovasi',
    description: 'Catat perkembangan dan tindak lanjut pembinaan santri.',
  },
  {
    key: 'events',
    label: 'Agenda & Pengutusan',
    group: 'Prestasi & Pelaporan',
    description: 'Kelola lomba, foto kegiatan, delegasi santri, dan lampiran acara.',
  },
  {
    key: 'prestasi',
    label: 'Rekam Prestasi & Foto Juara',
    group: 'Prestasi & Pelaporan',
    description: 'Catat kejuaraan, foto juara, peringkat, dan nomor piagam santri.',
  },
  {
    key: 'sertifikat',
    label: 'Sertifikat, Piagam & Penghargaan',
    group: 'Prestasi & Pelaporan',
    description: 'Arsip sertifikat, piagam, penghargaan dengan upload foto, video, dan dokumen.',
  },
  {
    key: 'laporanKegiatan',
    label: 'Laporan Kegiatan',
    group: 'Prestasi & Pelaporan',
    description:
      'Laporan kegiatan pembinaan, perlombaan, dan kegiatan lainnya beserta upload foto, video, dan dokumen.',
  },
  {
    key: 'penilaian',
    label: 'Penilaian & Rapor',
    group: 'Prestasi & Pelaporan',
    description: 'Input nilai indikator, deskripsi otomatis, dan cetak rapor.',
  },
  {
    key: 'publicPortal',
    label: 'Lihat Portal Publik',
    group: 'Pengaturan & Portal',
    description: 'Akses tampilan Portal Informasi Publik ARTIC.',
  },
  {
    key: 'settings',
    label: 'Identitas & Backup JSON',
    group: 'Pengaturan & Portal',
    description: 'Ubah identitas pondok, semester aktif, dan ekspor/impor data.',
  },
  {
    key: 'accounts',
    label: 'Manajemen Akun & Hak Akses',
    group: 'Pengaturan & Portal',
    description: 'Kelola akun login user, undangan Google, dan hak fitur pengguna.',
  },
];

const VALID_FEATURE_SET = new Set<FeatureKey>(APP_FEATURE_CATALOG.map((f) => f.key));

export function isValidFeatureKey(val: string): val is FeatureKey {
  return VALID_FEATURE_SET.has(val as FeatureKey);
}

export function getDefaultFeaturesForRole(role: UserRole): FeatureKey[] {
  if (role === 'pembina') {
    return APP_FEATURE_CATALOG.map((f) => f.key).filter(
      (key) => key !== 'settings' && key !== 'accounts'
    );
  }
  return APP_FEATURE_CATALOG.map((f) => f.key);
}

export function resolveAllowedFeatures(user: {
  role: UserRole;
  allowedFeatures?: string[];
}): FeatureKey[] {
  if (!Array.isArray(user.allowedFeatures)) {
    return getDefaultFeaturesForRole(user.role);
  }
  const unique: FeatureKey[] = [];
  const seen = new Set<FeatureKey>();
  for (const raw of user.allowedFeatures) {
    if (typeof raw === 'string' && isValidFeatureKey(raw) && !seen.has(raw)) {
      seen.add(raw);
      unique.push(raw);
    }
  }
  if (user.role === 'superadmin') {
    for (const essential of ['dashboard', 'accounts'] as FeatureKey[]) {
      if (!seen.has(essential)) {
        seen.add(essential);
        unique.push(essential);
      }
    }
  }
  return unique;
}

export function hasFeatureAccess(
  user: { role: UserRole; allowedFeatures?: string[] } | null | undefined,
  feature: FeatureKey | 'programs'
): boolean {
  if (!user) return false;
  const allowed = resolveAllowedFeatures(user);
  if (feature === 'programs') {
    return allowed.includes('pembinaan') || allowed.includes('ekstrakurikuler');
  }
  return allowed.includes(feature);
}

export interface InstitutionSettings {
  namaPesantren: string;
  alamatPesantren: string;
  namaPimpinan: string;
  namaKoordinatorArtic: string;
  semesterAktif: 'Ganjil' | 'Genap';
  tahunAjaranAktif: string;
  templateWaMingguan?: string;
  templateWaRapor?: string;
  updatedAt?: string;
}

export type MediaKind = 'foto' | 'video' | 'dokumen';

export interface MediaAttachment {
  id: string;
  name: string;
  url: string;
  mediaType: MediaKind;
  mimeType?: string;
  sizeBytes?: number;
  caption?: string;
  uploadedAt?: string;
}

export type JenisPenghargaan = 'Sertifikat' | 'Piagam' | 'Penghargaan';

export interface SertifikatPenghargaan {
  id: string;
  jenis: JenisPenghargaan;
  nomorDokumen: string;
  judul: string;
  penerimaType: 'Santri' | 'Pembina' | 'Lembaga';
  santriId?: string;
  pembinaId?: string;
  namaPenerima: string;
  programId?: string;
  tingkat: string;
  pemberi: string;
  tanggalTerbit: string;
  keterangan?: string;
  fotoJuaraUrl?: string;
  mediaLampiran: MediaAttachment[];
}

export type JenisLaporanKegiatan = 'Pembinaan' | 'Perlombaan' | 'Kegiatan Lainnya';
export type StatusLaporanKegiatan = 'Draft' | 'Diajukan' | 'Disetujui';

export interface LaporanKegiatan {
  id: string;
  judul: string;
  kategori: JenisLaporanKegiatan;
  tanggalMulai: string;
  tanggalSelesai?: string;
  lokasi: string;
  programId?: string;
  eventId?: string;
  penanggungJawab: string;
  pembinaId?: string;
  jumlahPeserta?: number;
  ringkasanKegiatan: string;
  hasilCapaian?: string;
  kendalaTindakLanjut?: string;
  status: StatusLaporanKegiatan;
  mediaLampiran: MediaAttachment[];
  updatedAt?: string;
}

export interface IndikatorPenilaian {
  id: string;
  nama: string;
  bobot: number;
  deskripsiPanduan: string;
}

export interface Pembina {
  id: string;
  nip: string;
  nama: string;
  bidangKeahlian: string;
  peran: string;
  noWa: string;
  pendidikan: string;
  statusAktif: boolean;
  programIds: string[];
}

export interface PembinaPublic {
  id: string;
  nama: string;
  bidangKeahlian: string;
  peran: string;
  pendidikan: string;
  statusAktif: boolean;
  programIds: string[];
}

export interface Program {
  id: string;
  kode: string;
  nama: string;
  jenis: 'pembinaan' | 'ekstrakurikuler';
  bidang: string;
  deskripsi: string;
  pembinaId: string;
  kuota: number;
  targetCapaian: string;
  statusAktif: boolean;
  indikatorPenilaian: IndikatorPenilaian[];
}

export interface Santri {
  id: string;
  nis: string;
  nik?: string;
  nama: string;
  jenisKelamin: 'Putra' | 'Putri';
  kelas: string;
  sekolahAsal: string;
  asrama: string;
  minatBakat: string[];
  potensiUtama: string;
  namaWali: string;
  noWaWali: string;
  programIds: string[];
  catatanKhusus: string;
}

export interface Inovasi {
  id: string;
  kodeKarya: string;
  judul: string;
  kategori: string;
  deskripsi: string;
  programId: string;
  pembinaId: string;
  santriIds: string[];
  tahap: 'Ideasi' | 'Prototipe' | 'Implementasi' | 'Kompetisi';
  tahun: string;
  dampakKarya: string;
}

export interface Jadwal {
  id: string;
  programId: string;
  pembinaId: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  lokasi: string;
  fokusMateri: string;
  frekuensi: string;
}

export interface KehadiranRecord {
  santriId: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
  keterangan?: string;
}

export interface Kehadiran {
  id: string;
  tanggal: string;
  programId: string;
  pembinaId: string;
  materiPertemuan: string;
  records: KehadiranRecord[];
  mediaDokumentasi?: MediaAttachment[];
}

export interface Perkembangan {
  id: string;
  tanggal: string;
  santriId: string;
  programId: string;
  pembinaId: string;
  aspekDiamati: string;
  levelCapaian: string;
  catatan: string;
  tindakLanjut: string;
}

export interface EventItem {
  id: string;
  namaEvent: string;
  jenis: string;
  penyelenggara: string;
  jenisPenyelenggara: string;
  tingkat: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  lokasi: string;
  programId: string;
  delegasiSantriIds: string[];
  pembinaPendampingId: string;
  pembinaIds?: string[];
  status: 'Terjadwal' | 'Persiapan' | 'Berlangsung' | 'Selesai';
  targetHasil: string;
  deskripsi?: string;
  tampilDiPublik?: boolean;
  mediaDokumentasi?: MediaAttachment[];
}

export interface Prestasi {
  id: string;
  santriId: string;
  eventId?: string;
  programId: string;
  pembinaId: string;
  judulPrestasi: string;
  peringkat: string;
  tingkat: string;
  kategori: string;
  penyelenggara: string;
  jenisPenyelenggara: string;
  tanggal: string;
  noSertifikat: string;
  fotoJuaraUrl?: string;
  mediaDokumentasi?: MediaAttachment[];
}

export interface Penilaian {
  id: string;
  santriId: string;
  programId: string;
  semester: 'Ganjil' | 'Genap';
  tahunAjaran: string;
  skorIndikator: Record<string, number>;
  nilaiAkhir: number;
  predikat: 'A' | 'B' | 'C' | 'D';
  kualifikasiDipilih: string;
  selectedIndikatorIds: string[];
  selectedEventIds: string[];
  includeKualifikasi: boolean;
  includeIndikator: boolean;
  includeKehadiran: boolean;
  includePengutusan: boolean;
  gayaKalimat: 'padat' | 'naratif';
  deskripsiOtomatis: string;
  deskripsiFinal: string;
  catatanPembina: string;
  tanggalUpdate: string;
}

export interface RiwayatWa {
  id: string;
  tanggalKirim: string;
  santriId: string;
  namaWali: string;
  noWaWali: string;
  periodeLaporan: string;
  ringkasanPesan: string;
  statusKirim: string;
}

export interface StaffUser {
  uid: string;
  email: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pembinaId?: string;
  aktif: boolean;
  allowedFeatures?: FeatureKey[];
  updatedAt?: string;
}

export interface StaffInvite {
  id: string;
  email: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pembinaId?: string;
  aktif: boolean;
  allowedFeatures?: FeatureKey[];
  updatedAt?: string;
}

export interface UserLoginAccount {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pembinaId?: string;
  aktif: boolean;
  allowedFeatures?: FeatureKey[];
  canRevealPassword?: boolean;
  updatedAt?: string;
}

export interface LoginInstitutionInfo {
  namaPesantren: string;
  semesterAktif: 'Ganjil' | 'Genap';
  tahunAjaranAktif: string;
}

export interface LoginAgendaItem {
  id: string;
  namaEvent: string;
  jenis: string;
  tingkat: string;
  programNama: string;
  tanggalMulai: string;
  tanggalSelesai?: string;
  lokasi?: string;
  status: 'Terjadwal' | 'Persiapan' | 'Berlangsung';
  targetHasil?: string;
}

export interface PublicMetadata {
  seeded: boolean;
  totalSantri: number;
  totalPutra?: number;
  totalPutri?: number;
  seededAt?: string;
}

export interface LegacyAccountRecord {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pembinaId?: string;
  passHash?: string;
  aktif: boolean;
}

export interface ArticDatabase {
  settings: InstitutionSettings;
  pembina: Pembina[];
  programs: Program[];
  santri: Santri[];
  inovasi: Inovasi[];
  jadwal: Jadwal[];
  kehadiran: Kehadiran[];
  perkembangan: Perkembangan[];
  events: EventItem[];
  prestasi: Prestasi[];
  sertifikat: SertifikatPenghargaan[];
  laporanKegiatan: LaporanKegiatan[];
  penilaian: Penilaian[];
  riwayatWa?: RiwayatWa[];
  accounts?: LegacyAccountRecord[];
}
