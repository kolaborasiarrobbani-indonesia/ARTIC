import type { EventItem, Kehadiran, Program, Santri } from '../types/artic';

export function computeNilaiAkhir(
  skorIndikator: Record<string, number>,
  program?: Program
): number {
  if (!program || !program.indikatorPenilaian?.length) {
    const vals = Object.values(skorIndikator);
    if (!vals.length) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  let totalBobot = 0;
  let weightedSum = 0;
  for (const ind of program.indikatorPenilaian) {
    const score = Number(skorIndikator[ind.id] ?? 0);
    const bobot = Number(ind.bobot || 0);
    weightedSum += score * bobot;
    totalBobot += bobot;
  }
  if (totalBobot <= 0) return 0;
  return Math.round(weightedSum / totalBobot);
}

export function computePredikat(nilai: number): 'A' | 'B' | 'C' | 'D' {
  if (nilai >= 88) return 'A';
  if (nilai >= 78) return 'B';
  if (nilai >= 68) return 'C';
  return 'D';
}

export function computeKualifikasi(predikat: 'A' | 'B' | 'C' | 'D'): string {
  switch (predikat) {
    case 'A':
      return 'sangat baik';
    case 'B':
      return 'baik';
    case 'C':
      return 'cukup';
    default:
      return 'perlu bimbingan';
  }
}

export function computeSantriAttendanceRate(
  santriId: string,
  programId: string,
  kehadiranList: Kehadiran[]
): { hadir: number; total: number; persen: number } {
  const sessions = kehadiranList.filter((k) => k.programId === programId);
  let total = 0;
  let hadir = 0;
  for (const s of sessions) {
    const rec = s.records?.find((r) => r.santriId === santriId);
    if (rec) {
      total += 1;
      if (rec.status === 'Hadir') hadir += 1;
    }
  }
  const persen = total > 0 ? Math.round((hadir / total) * 100) : 100;
  return { hadir, total, persen };
}

export function generateRaporDeskripsi(params: {
  program: Program;
  kualifikasi: string;
  selectedIndikatorIds: string[];
  selectedEventIds: string[];
  events: EventItem[];
  attendancePersen: number;
  includeKualifikasi: boolean;
  includeIndikator: boolean;
  includeKehadiran: boolean;
  includePengutusan: boolean;
  gayaKalimat: 'padat' | 'naratif';
}): string {
  const {
    program,
    kualifikasi,
    selectedIndikatorIds,
    selectedEventIds,
    events,
    attendancePersen,
    includeKualifikasi,
    includeIndikator,
    includeKehadiran,
    includePengutusan,
    gayaKalimat,
  } = params;

  const prefix = program.jenis === 'pembinaan' ? 'pembinaan' : 'ekstrakurikuler';
  const parts: string[] = [];

  if (includeKualifikasi) {
    parts.push(
      gayaKalimat === 'naratif'
        ? `Ananda mengikuti kegiatan ${prefix} ${program.nama} dengan capaian kualifikasi ${kualifikasi}`
        : `Mengikuti ${prefix} ${program.nama} dengan ${kualifikasi}`
    );
  } else {
    parts.push(
      gayaKalimat === 'naratif'
        ? `Ananda aktif berpartisipasi dalam kegiatan ${prefix} ${program.nama}`
        : `Mengikuti ${prefix} ${program.nama}`
    );
  }

  if (includeIndikator && selectedIndikatorIds.length > 0) {
    const names = program.indikatorPenilaian
      .filter((ind) => selectedIndikatorIds.includes(ind.id))
      .map((ind) => ind.nama.toLowerCase());
    if (names.length > 0) {
      const joined = names.join(' & ');
      if (gayaKalimat === 'naratif') {
        parts[0] += ` serta menunjukkan keunggulan pada aspek ${joined}.`;
      } else {
        parts[0] += `; unggul dalam ${joined}.`;
      }
    } else {
      parts[0] += '.';
    }
  } else {
    parts[0] += '.';
  }

  if (includeKehadiran) {
    parts.push(
      gayaKalimat === 'naratif'
        ? `Tingkat kehadiran dan kedisiplinan selama semester berjalan mencapai ${attendancePersen}%.`
        : `Kehadiran tercatat ${attendancePersen}%.`
    );
  }

  if (includePengutusan && selectedEventIds.length > 0) {
    const evNames = events
      .filter((e) => selectedEventIds.includes(e.id))
      .map((e) => `${e.namaEvent} Tingkat ${e.tingkat}`);
    if (evNames.length > 0) {
      parts.push(
        gayaKalimat === 'naratif'
          ? `Selain itu, santri dipercaya sebagai delegasi resmi pada ajang ${evNames.join(', ')}.`
          : `Diutus mengikuti ${evNames.join(', ')}.`
      );
    }
  }

  return parts.join(' ').trim();
}

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function buildWhatsappMessage(params: {
  santri: Santri;
  periode: 'Mingguan' | 'Rapor Semester';
  templateHeader: string;
  bodySummary: string;
  pesantrenName: string;
  semester: string;
  tahunAjaran: string;
}): string {
  const { santri, periode, templateHeader, bodySummary, pesantrenName, semester, tahunAjaran } =
    params;
  const wali = santri.namaWali && santri.namaWali !== '-' ? santri.namaWali : `Wali Santri ${santri.nama}`;
  return [
    `Assalamu'alaikum Wr. Wb.`,
    `Yth. Bapak/Ibu ${wali},`,
    ``,
    `${templateHeader}`,
    ``,
    `*Data Santri:*`,
    `• Nama: ${santri.nama}`,
    `• NIS / Kelas: ${santri.nis} · ${santri.kelas}`,
    `• Periode: ${periode} (${semester} ${tahunAjaran})`,
    ``,
    `*Ringkasan Perkembangan:*`,
    `${bodySummary}`,
    ``,
    `Hormat kami,`,
    `Tim ARTIC — ${pesantrenName}`,
  ].join('\n');
}
