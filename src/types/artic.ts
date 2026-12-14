export type UserRole = 'superadmin' | 'pimpinan' | 'direktur' | 'pembina';

export interface InstitutionSettings {
  namaPesantren: string;
  alamatPesantren: string;
  namaPimpinan: string;
  namaKoordinatorArtic: string;
  semesterAktif: 'Ganjil' | 'Genap';
  tahunAjaranAktif: string;
  templateWaMingguan: string;
  templateWaRapor: string;
  showTempCredentials?: boolean;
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
  tempPassword?: string;
  updatedAt?: string;
}

export interface TempCredentialPreview {
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  password: string;
}

export interface LoginInstitutionInfo {
  namaPesantren: string;
  semesterAktif: 'Ganjil' | 'Genap';
  tahunAjaranAktif: string;
  showTempCredentials: boolean;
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
  penilaian: Penilaian[];
  riwayatWa: RiwayatWa[];
  accounts?: LegacyAccountRecord[];
}
