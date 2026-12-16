import type { ArticDatabase, PembinaPublic, PublicMetadata } from '../types/artic';
import { fetchDefaultWorkspaceDataset } from './localAuthClient';

export async function fetchInitialArticDataset(
  token: string | null = null
): Promise<ArticDatabase> {
  const json = await fetchDefaultWorkspaceDataset(token);
  return normalizeArticDatabase(json);
}

export function normalizeArticDatabase(raw: Partial<ArticDatabase>): ArticDatabase {
  return {
    settings: {
      namaPesantren: raw.settings?.namaPesantren || 'Pondok Pesantren Arrobbani Wanasaba',
      alamatPesantren:
        raw.settings?.alamatPesantren ||
        'Jl. Karang Baru, Dusun Karang Asem, Desa Wanasaba Daya, Kec. Wanasaba, Kab. Lombok Timur, NTB',
      namaPimpinan: raw.settings?.namaPimpinan || 'TGH. Habiburrahman, Lc., M.A.',
      namaKoordinatorArtic:
        raw.settings?.namaKoordinatorArtic || 'M. Helmi Hariadi, S.Si., M.Pd.',
      semesterAktif: raw.settings?.semesterAktif === 'Genap' ? 'Genap' : 'Ganjil',
      tahunAjaranAktif: raw.settings?.tahunAjaranAktif || '2026/2027',
      updatedAt: raw.settings?.updatedAt || new Date().toISOString().slice(0, 10),
    },
    pembina: Array.isArray(raw.pembina) ? raw.pembina : [],
    programs: Array.isArray(raw.programs) ? raw.programs : [],
    santri: Array.isArray(raw.santri)
      ? raw.santri.map((s) => ({
          ...s,
          nik: typeof s.nik === 'string' ? s.nik : '',
        }))
      : [],
    inovasi: Array.isArray(raw.inovasi) ? raw.inovasi : [],
    jadwal: Array.isArray(raw.jadwal) ? raw.jadwal : [],
    kehadiran: Array.isArray(raw.kehadiran)
      ? raw.kehadiran.map((k) => ({
          ...k,
          mediaDokumentasi: Array.isArray(k.mediaDokumentasi) ? k.mediaDokumentasi : [],
        }))
      : [],
    perkembangan: Array.isArray(raw.perkembangan) ? raw.perkembangan : [],
    events: Array.isArray(raw.events)
      ? raw.events.map((e) => ({
          ...e,
          mediaDokumentasi: Array.isArray(e.mediaDokumentasi) ? e.mediaDokumentasi : [],
        }))
      : [],
    prestasi: Array.isArray(raw.prestasi)
      ? raw.prestasi.map((p) => ({
          ...p,
          fotoJuaraUrl: typeof p.fotoJuaraUrl === 'string' ? p.fotoJuaraUrl : '',
          mediaDokumentasi: Array.isArray(p.mediaDokumentasi) ? p.mediaDokumentasi : [],
        }))
      : [],
    sertifikat: Array.isArray(raw.sertifikat)
      ? raw.sertifikat.map((s) => ({
          ...s,
          mediaLampiran: Array.isArray(s.mediaLampiran) ? s.mediaLampiran : [],
        }))
      : [],
    laporanKegiatan: Array.isArray(raw.laporanKegiatan)
      ? raw.laporanKegiatan.map((l) => ({
          ...l,
          mediaLampiran: Array.isArray(l.mediaLampiran) ? l.mediaLampiran : [],
        }))
      : [],
    penilaian: Array.isArray(raw.penilaian) ? raw.penilaian : [],
    accounts: Array.isArray(raw.accounts) ? raw.accounts : [],
  };
}

export interface PublicPortalData {
  settings: ArticDatabase['settings'];
  metadata: PublicMetadata;
  programs: ArticDatabase['programs'];
  pembinaPublic: PembinaPublic[];
  inovasi: ArticDatabase['inovasi'];
  jadwal: ArticDatabase['jadwal'];
  events: ArticDatabase['events'];
  prestasi: ArticDatabase['prestasi'];
  sertifikat: ArticDatabase['sertifikat'];
  santriNameLookup: Record<string, string>;
}

export function extractPublicPortalData(dbData: ArticDatabase): PublicPortalData {
  const totalPutra = dbData.santri.filter((s) => s.jenisKelamin === 'Putra').length;
  const totalPutri = dbData.santri.filter((s) => s.jenisKelamin === 'Putri').length;
  const santriNameLookup: Record<string, string> = {};
  for (const s of dbData.santri) {
    santriNameLookup[s.id] = s.nama;
  }

  return {
    settings: dbData.settings,
    metadata: {
      seeded: false,
      totalSantri: dbData.santri.length,
      totalPutra,
      totalPutri,
    },
    programs: dbData.programs.filter((p) => p.statusAktif),
    pembinaPublic: dbData.pembina
      .filter((p) => p.statusAktif)
      .map((p) => ({
        id: p.id,
        nama: p.nama,
        bidangKeahlian: p.bidangKeahlian,
        peran: p.peran,
        pendidikan: p.pendidikan,
        statusAktif: p.statusAktif,
        programIds: p.programIds || [],
      })),
    inovasi: dbData.inovasi,
    jadwal: dbData.jadwal,
    events: dbData.events.filter((e) => e.tampilDiPublik !== false),
    prestasi: dbData.prestasi,
    sertifikat: dbData.sertifikat || [],
    santriNameLookup,
  };
}
