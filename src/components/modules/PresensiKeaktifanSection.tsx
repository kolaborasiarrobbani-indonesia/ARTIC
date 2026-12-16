import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  Search,
  Users,
} from 'lucide-react';
import type { ArticDatabase, KehadiranRecord, Program, Santri } from '../../types/artic';
import { EmptyState, Modal, StatusTag } from '../ui/SharedUI';

export type TingkatKeaktifanLabel =
  | 'Sangat Aktif'
  | 'Aktif'
  | 'Cukup Aktif'
  | 'Kurang Aktif'
  | 'Belum Ada Sesi';

interface SessionDetailEntry {
  kehadiranId: string;
  tanggal: string;
  materiPertemuan: string;
  pembinaNama: string;
  status: KehadiranRecord['status'];
  keterangan?: string;
}

export interface SantriKeaktifanRow {
  key: string;
  santri: Santri;
  program: Program;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  tercatat: number;
  totalSesiProgram: number;
  persentase: number | null;
  tingkat: TingkatKeaktifanLabel;
  tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'neutral';
  catatanCount: number;
  sessions: SessionDetailEntry[];
}

function classifyKeaktifan(persentase: number | null): {
  tingkat: TingkatKeaktifanLabel;
  tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'neutral';
  barColor: string;
} {
  if (persentase === null) {
    return { tingkat: 'Belum Ada Sesi', tone: 'neutral', barColor: 'bg-slate-300' };
  }
  if (persentase >= 85) {
    return { tingkat: 'Sangat Aktif', tone: 'emerald', barColor: 'bg-emerald-700' };
  }
  if (persentase >= 70) {
    return { tingkat: 'Aktif', tone: 'sky', barColor: 'bg-sky-600' };
  }
  if (persentase >= 50) {
    return { tingkat: 'Cukup Aktif', tone: 'amber', barColor: 'bg-amber-600' };
  }
  return { tingkat: 'Kurang Aktif', tone: 'rose', barColor: 'bg-rose-600' };
}

function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function PresensiKeaktifanSection({
  data,
  onOpenNewSession,
}: {
  data: ArticDatabase;
  onOpenNewSession: (defaultProgramId?: string) => void;
}) {
  const [jenisFilter, setJenisFilter] = useState<'semua' | 'ekstrakurikuler' | 'pembinaan'>('semua');
  const [programFilter, setProgramFilter] = useState<string>('Semua');
  const [tingkatFilter, setTingkatFilter] = useState<'Semua' | TingkatKeaktifanLabel>('Semua');
  const [sortBy, setSortBy] = useState<'tertinggi' | 'terendah' | 'nama' | 'alpha'>('tertinggi');
  const [search, setSearch] = useState('');
  const [detailRow, setDetailRow] = useState<SantriKeaktifanRow | null>(null);

  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);

  const availablePrograms = useMemo(() => {
    return data.programs.filter((p) =>
      jenisFilter === 'semua' ? true : p.jenis === jenisFilter
    );
  }, [data.programs, jenisFilter]);

  const selectedPrograms = useMemo(() => {
    if (programFilter === 'Semua') return availablePrograms;
    return availablePrograms.filter((p) => p.id === programFilter);
  }, [availablePrograms, programFilter]);

  const handleChangeJenis = (nextJenis: 'semua' | 'ekstrakurikuler' | 'pembinaan') => {
    setJenisFilter(nextJenis);
    if (programFilter !== 'Semua') {
      const stillExists = data.programs.some(
        (p) => p.id === programFilter && (nextJenis === 'semua' || p.jenis === nextJenis)
      );
      if (!stillExists) {
        setProgramFilter('Semua');
      }
    }
  };

  // Compute program-level summary and student-level activity rows
  const { programSummaries, allRows, totalFilteredSessions } = useMemo(() => {
    const rows: SantriKeaktifanRow[] = [];
    const summaries: Array<{
      program: Program;
      pembinaNama: string;
      totalSesi: number;
      totalPeserta: number;
      avgKehadiran: number | null;
      sangatAktifCount: number;
      perluPerhatianCount: number;
      tingkat: TingkatKeaktifanLabel;
      tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'neutral';
      barColor: string;
    }> = [];

    let sessionCountSum = 0;

    for (const prog of selectedPrograms) {
      const progSessions = data.kehadiran
        .filter((k) => k.programId === prog.id)
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
      sessionCountSum += progSessions.length;

      // Union of enrolled santri + any santri with historical records in this program
      const participantIds = new Set<string>();
      for (const s of data.santri) {
        if (s.programIds.includes(prog.id)) {
          participantIds.add(s.id);
        }
      }
      for (const ses of progSessions) {
        for (const rec of ses.records) {
          participantIds.add(rec.santriId);
        }
      }

      let progPctSum = 0;
      let progPctDenom = 0;
      let sangatAktifCount = 0;
      let perluPerhatianCount = 0;

      for (const sid of participantIds) {
        const santriObj = santriMap.get(sid);
        if (!santriObj) continue;

        let hadir = 0;
        let izin = 0;
        let sakit = 0;
        let alpha = 0;
        let catatanCount = 0;
        const sessions: SessionDetailEntry[] = [];

        for (const ses of progSessions) {
          const rec = ses.records.find((r) => r.santriId === sid);
          if (!rec) continue;
          if (rec.status === 'Hadir') hadir++;
          else if (rec.status === 'Izin') izin++;
          else if (rec.status === 'Sakit') sakit++;
          else if (rec.status === 'Alpha') alpha++;
          if (rec.keterangan && rec.keterangan.trim()) catatanCount++;

          sessions.push({
            kehadiranId: ses.id,
            tanggal: ses.tanggal,
            materiPertemuan: ses.materiPertemuan || 'Pertemuan Rutin',
            pembinaNama: pembinaMap.get(ses.pembinaId) || '-',
            status: rec.status,
            ...(rec.keterangan ? { keterangan: rec.keterangan } : {}),
          });
        }

        const tercatat = hadir + izin + sakit + alpha;
        const persentase = tercatat > 0 ? Math.round((hadir / tercatat) * 100) : null;
        const cls = classifyKeaktifan(persentase);

        if (persentase !== null) {
          progPctSum += persentase;
          progPctDenom++;
          if (persentase >= 85) sangatAktifCount++;
          if (persentase < 60) perluPerhatianCount++;
        }

        rows.push({
          key: `${prog.id}::${santriObj.id}`,
          santri: santriObj,
          program: prog,
          hadir,
          izin,
          sakit,
          alpha,
          tercatat,
          totalSesiProgram: progSessions.length,
          persentase,
          tingkat: cls.tingkat,
          tone: cls.tone,
          catatanCount,
          sessions,
        });
      }

      const avgKehadiran = progPctDenom > 0 ? Math.round(progPctSum / progPctDenom) : null;
      const progCls = classifyKeaktifan(avgKehadiran);

      summaries.push({
        program: prog,
        pembinaNama: pembinaMap.get(prog.pembinaId) || '-',
        totalSesi: progSessions.length,
        totalPeserta: participantIds.size,
        avgKehadiran,
        sangatAktifCount,
        perluPerhatianCount,
        tingkat: progCls.tingkat,
        tone: progCls.tone,
        barColor: progCls.barColor,
      });
    }

    return {
      programSummaries: summaries,
      allRows: rows,
      totalFilteredSessions: sessionCountSum,
    };
  }, [selectedPrograms, data.kehadiran, data.santri, santriMap, pembinaMap]);

  const kpi = useMemo(() => {
    const withData = allRows.filter((r) => r.persentase !== null);
    const avgPct =
      withData.length > 0
        ? Math.round(withData.reduce((acc, r) => acc + (r.persentase || 0), 0) / withData.length)
        : null;
    const sangatAktif = allRows.filter((r) => r.tingkat === 'Sangat Aktif').length;
    const perluPembinaan = allRows.filter(
      (r) => r.persentase !== null && r.persentase < 60
    ).length;
    return {
      totalRows: allRows.length,
      totalSesi: totalFilteredSessions,
      avgPct,
      sangatAktif,
      perluPembinaan,
    };
  }, [allRows, totalFilteredSessions]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...allRows]
      .filter((r) => {
        if (tingkatFilter !== 'Semua' && r.tingkat !== tingkatFilter) return false;
        if (q) {
          return (
            r.santri.nama.toLowerCase().includes(q) ||
            r.santri.nis.toLowerCase().includes(q) ||
            r.santri.kelas.toLowerCase().includes(q) ||
            r.program.nama.toLowerCase().includes(q) ||
            r.program.kode.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'nama') {
          return a.santri.nama.localeCompare(b.santri.nama);
        }
        if (sortBy === 'alpha') {
          if (b.alpha !== a.alpha) return b.alpha - a.alpha;
          return (a.persentase ?? 101) - (b.persentase ?? 101);
        }
        if (sortBy === 'terendah') {
          if (a.persentase === null && b.persentase === null) {
            return a.santri.nama.localeCompare(b.santri.nama);
          }
          if (a.persentase === null) return 1;
          if (b.persentase === null) return -1;
          if (a.persentase !== b.persentase) return a.persentase - b.persentase;
          return a.santri.nama.localeCompare(b.santri.nama);
        }
        // 'tertinggi'
        if (a.persentase === null && b.persentase === null) {
          return a.santri.nama.localeCompare(b.santri.nama);
        }
        if (a.persentase === null) return 1;
        if (b.persentase === null) return -1;
        if (b.persentase !== a.persentase) return b.persentase - a.persentase;
        return b.hadir - a.hadir;
      });
  }, [allRows, tingkatFilter, search, sortBy]);

  const handleExportCsv = () => {
    const headers = [
      'NIS',
      'Nama Peserta Didik',
      'Kelas',
      'Jenis Kelamin',
      'Jenis Program',
      'Kode Program',
      'Nama Ekstrakurikuler / Program',
      'Hadir',
      'Izin',
      'Sakit',
      'Alpha',
      'Total Sesi Tercatat',
      'Persentase Kehadiran (%)',
      'Tingkat Keaktifan',
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...filteredRows.map((r) =>
        [
          r.santri.nis,
          r.santri.nama,
          r.santri.kelas,
          r.santri.jenisKelamin,
          r.program.jenis === 'ekstrakurikuler' ? 'Ekstrakurikuler' : 'Program Pembinaan',
          r.program.kode,
          r.program.nama,
          r.hadir,
          r.izin,
          r.sakit,
          r.alpha,
          r.tercatat,
          r.persentase === null ? '-' : r.persentase,
          r.tingkat,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const labelSlug =
      programFilter === 'Semua'
        ? jenisFilter
        : data.programs.find((p) => p.id === programFilter)?.kode.toLowerCase() || 'program';
    a.download = `catatan-presensi-keaktifan-${labelSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeSingleProgram =
    programFilter !== 'Semua'
      ? data.programs.find((p) => p.id === programFilter) || null
      : null;

  return (
    <div className="space-y-6">
      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Total Sesi Tercatat</span>
            <CalendarDays className="w-4 h-4 text-[#0b2f63]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpi.totalSesi}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Pada {selectedPrograms.length} program terpilih
          </p>
        </div>

        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Rata-rata Keaktifan</span>
            <Activity className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpi.avgPct === null ? '-' : `${kpi.avgPct}%`}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {classifyKeaktifan(kpi.avgPct).tingkat}
          </p>
        </div>

        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Sangat Aktif (≥85%)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpi.sangatAktif}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Dari {kpi.totalRows} keikutsertaan santri
          </p>
        </div>

        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Perlu Perhatian (&lt;60%)</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpi.perluPembinaan}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Kehadiran di bawah target</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200/75 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/75">
            {(
              [
                { id: 'semua', label: 'Semua Jenis' },
                { id: 'pembinaan', label: 'Program Pembinaan' },
                { id: 'ekstrakurikuler', label: 'Ekstrakurikuler' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeJenis(opt.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  jenisFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            <select
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white max-w-xs"
            >
              <option value="Semua">
                Semua{' '}
                {jenisFilter === 'pembinaan'
                  ? 'Program Pembinaan'
                  : jenisFilter === 'ekstrakurikuler'
                    ? 'Ekstrakurikuler'
                    : 'Ekskul & Pembinaan'}{' '}
                ({availablePrograms.length})
              </option>
              {availablePrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.kode} · {p.nama} ({p.jenis === 'ekstrakurikuler' ? 'Ekskul' : 'Pembinaan'})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100/75">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama peserta didik, NIS, kelas, atau program..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg"
            />
          </div>

          <select
            value={tingkatFilter}
            onChange={(e) =>
              setTingkatFilter(e.target.value as 'Semua' | TingkatKeaktifanLabel)
            }
            className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
          >
            <option value="Semua">Semua Tingkat Keaktifan</option>
            <option value="Sangat Aktif">Sangat Aktif (≥85%)</option>
            <option value="Aktif">Aktif (70–84%)</option>
            <option value="Cukup Aktif">Cukup Aktif (50–69%)</option>
            <option value="Kurang Aktif">Kurang Aktif (&lt;50%)</option>
            <option value="Belum Ada Sesi">Belum Ada Sesi</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'tertinggi' | 'terendah' | 'nama' | 'alpha')
            }
            className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
          >
            <option value="tertinggi">Urutkan: Keaktifan Tertinggi</option>
            <option value="terendah">Urutkan: Keaktifan Terendah</option>
            <option value="alpha">Urutkan: Alpha Terbanyak</option>
            <option value="nama">Urutkan: Nama A–Z</option>
          </select>
        </div>
      </div>

      {/* Ringkasan per Ekstrakurikuler / Program Pembinaan (when "Semua" program is selected) */}
      {programFilter === 'Semua' && programSummaries.length > 0 && (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/75 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Ringkasan Keaktifan per Ekstrakurikuler &amp; Program Pembinaan
              </h2>
              <p className="text-xs text-slate-500">
                Klik salah satu program untuk meninjau daftar presensi peserta didik secara khusus.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {programSummaries.length} program
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Ekstrakurikuler / Program</th>
                  <th className="py-2.5 px-4">Jenis</th>
                  <th className="py-2.5 px-4">Pembina</th>
                  <th className="py-2.5 px-4 text-right">Sesi</th>
                  <th className="py-2.5 px-4 text-right">Peserta</th>
                  <th className="py-2.5 px-4">Rata-rata Hadir</th>
                  <th className="py-2.5 px-4">Tingkat Keaktifan</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-xs">
                {programSummaries.map((sum) => (
                  <tr key={sum.program.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{sum.program.nama}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {sum.program.kode} · {sum.program.bidang}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {sum.program.jenis === 'ekstrakurikuler'
                        ? 'Ekstrakurikuler'
                        : 'Program Pembinaan'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{sum.pembinaNama}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {sum.totalSesi}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {sum.totalPeserta}
                    </td>
                    <td className="py-2.5 px-4 min-w-[140px]">
                      {sum.avgKehadiran === null ? (
                        <span className="text-slate-400 font-mono">-</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${sum.barColor}`}
                              style={{ width: `${sum.avgKehadiran}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums font-semibold text-slate-800 w-9 text-right">
                            {sum.avgKehadiran}%
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusTag label={sum.tingkat} tone={sum.tone} />
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setProgramFilter(sum.program.id)}
                        className="text-xs font-semibold text-[#0b2f63] hover:underline"
                      >
                        Lihat Santri
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Active Single Program Header Banner */}
      {activeSingleProgram && (
        <div className="bg-slate-50/80 border border-slate-200/75 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#0b2f63]">
                {activeSingleProgram.kode}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activeSingleProgram.jenis === 'ekstrakurikuler'
                  ? 'Ekstrakurikuler'
                  : 'Program Pembinaan'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Pembina: {pembinaMap.get(activeSingleProgram.pembinaId) || '-'}</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">
              {activeSingleProgram.nama}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setProgramFilter('Semua')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-100 rounded-lg"
            >
              Lihat Semua Program
            </button>
            <button
              type="button"
              onClick={() => onOpenNewSession(activeSingleProgram.id)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
            >
              Catat Sesi Program Ini
            </button>
          </div>
        </div>
      )}

      {/* Detailed Student Attendance & Activity Table */}
      {filteredRows.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Keaktifan Peserta Didik"
          description="Pastikan santri sudah dipetakan ke program terkait atau ubah filter pencarian untuk melihat tingkat keaktifannya."
          actionLabel="Catat Presensi Sesi"
          onAction={() =>
            onOpenNewSession(programFilter !== 'Semua' ? programFilter : undefined)
          }
        />
      ) : (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/75 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Catatan Presensi &amp; Tingkat Keaktifan Peserta Didik
              </h2>
              <p className="text-xs text-slate-500">
                Persentase kehadiran dihitung dari rasio sesi Hadir terhadap total pertemuan yang
                diikuti peserta didik pada program terkait.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Menampilkan {filteredRows.length} data
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Peserta Didik</th>
                  {programFilter === 'Semua' && (
                    <th className="py-3 px-4">Ekstrakurikuler / Program</th>
                  )}
                  <th className="py-3 px-3 text-right">Hadir</th>
                  <th className="py-3 px-3 text-right">Izin</th>
                  <th className="py-3 px-3 text-right">Sakit</th>
                  <th className="py-3 px-3 text-right">Alpha</th>
                  <th className="py-3 px-3 text-right">Sesi</th>
                  <th className="py-3 px-4">Persentase Hadir</th>
                  <th className="py-3 px-4">Tingkat Keaktifan</th>
                  <th className="py-3 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {filteredRows.map((row) => {
                  const barCls = classifyKeaktifan(row.persentase).barColor;
                  return (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{row.santri.nama}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {row.santri.nis} · {row.santri.kelas} · {row.santri.jenisKelamin}
                        </div>
                      </td>
                      {programFilter === 'Semua' && (
                        <td className="py-3 px-4">
                          <div className="text-xs font-medium text-slate-900">
                            {row.program.nama}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.program.jenis === 'ekstrakurikuler'
                              ? 'Ekstrakurikuler'
                              : 'Pembinaan'}{' '}
                            · <span className="font-mono">{row.program.kode}</span>
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-emerald-800">
                        {row.hadir}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-amber-700">
                        {row.izin}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-sky-700">
                        {row.sakit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-rose-700">
                        {row.alpha}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {row.hadir}/{row.tercatat}
                      </td>
                      <td className="py-3 px-4 min-w-[140px]">
                        {row.persentase === null ? (
                          <span className="text-xs font-mono text-slate-400">-</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barCls}`}
                                style={{ width: `${row.persentase}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 w-9 text-right">
                              {row.persentase}%
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start gap-0.5">
                          <StatusTag label={row.tingkat} tone={row.tone} />
                          {row.catatanCount > 0 && (
                            <span className="text-[11px] text-slate-500">
                              {row.catatanCount} catatan pembina
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailRow(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0b2f63] bg-white border border-slate-200/75 hover:bg-slate-50 rounded-lg"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Riwayat
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Detail Riwayat Presensi Peserta Didik */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={`Catatan Presensi · ${detailRow?.santri.nama || ''}`}
        subtitle={
          detailRow
            ? `${detailRow.program.kode} · ${detailRow.program.nama} (${
                detailRow.program.jenis === 'ekstrakurikuler'
                  ? 'Ekstrakurikuler'
                  : 'Program Pembinaan'
              })`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {detailRow && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="p-3 bg-slate-50 border border-slate-200/75 rounded-lg">
                <p className="text-[11px] text-slate-500">Keaktifan</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {detailRow.persentase === null ? '-' : `${detailRow.persentase}%`}
                </p>
              </div>
              <div className="p-3 bg-emerald-50/70 border border-emerald-200/75 rounded-lg">
                <p className="text-[11px] text-emerald-800">Hadir</p>
                <p className="text-lg font-bold font-mono tabular-nums text-emerald-900 mt-0.5">
                  {detailRow.hadir}
                </p>
              </div>
              <div className="p-3 bg-amber-50/70 border border-amber-200/75 rounded-lg">
                <p className="text-[11px] text-amber-800">Izin</p>
                <p className="text-lg font-bold font-mono tabular-nums text-amber-900 mt-0.5">
                  {detailRow.izin}
                </p>
              </div>
              <div className="p-3 bg-sky-50/70 border border-sky-200/75 rounded-lg">
                <p className="text-[11px] text-sky-800">Sakit</p>
                <p className="text-lg font-bold font-mono tabular-nums text-sky-900 mt-0.5">
                  {detailRow.sakit}
                </p>
              </div>
              <div className="p-3 bg-rose-50/70 border border-rose-200/75 rounded-lg">
                <p className="text-[11px] text-rose-800">Alpha</p>
                <p className="text-lg font-bold font-mono tabular-nums text-rose-900 mt-0.5">
                  {detailRow.alpha}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 px-1">
              <span>
                NIS {detailRow.santri.nis} · {detailRow.santri.kelas} ·{' '}
                {detailRow.santri.jenisKelamin}
              </span>
              <StatusTag label={detailRow.tingkat} tone={detailRow.tone} />
            </div>

            {detailRow.sessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-slate-200/75 rounded-xl bg-slate-50/50">
                <Users className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                Belum ada sesi presensi yang mencatat kehadiran santri ini pada program{' '}
                {detailRow.program.nama}.
              </div>
            ) : (
              <div className="border border-slate-200/75 rounded-xl overflow-hidden">
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100/75">
                  {detailRow.sessions.map((ses) => {
                    const statusTone =
                      ses.status === 'Hadir'
                        ? 'emerald'
                        : ses.status === 'Alpha'
                          ? 'rose'
                          : ses.status === 'Sakit'
                            ? 'sky'
                            : 'amber';
                    return (
                      <div
                        key={ses.kehadiranId}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-slate-500">
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {ses.tanggal}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">Pembina: {ses.pembinaNama}</span>
                          </div>
                          <p className="font-medium text-slate-800 mt-0.5">
                            {ses.materiPertemuan}
                          </p>
                          {ses.keterangan && (
                            <p className="text-[11px] text-slate-600 mt-0.5 italic">
                              Catatan: {ses.keterangan}
                            </p>
                          )}
                        </div>
                        <StatusTag label={ses.status} tone={statusTone} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 hover:bg-slate-50 rounded-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
