import React, { useMemo } from 'react';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  Compass,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Users,
} from 'lucide-react';
import type { ArticDatabase } from '../../types/artic';
import type { WorkspaceTab } from '../CommandCenterLayout';
import { StatusTag } from '../ui/SharedUI';

export function DashboardView({
  data,
  onNavigate,
}: {
  data: ArticDatabase;
  onNavigate: (tab: WorkspaceTab) => void;
}) {
  const stats = useMemo(() => {
    const putra = data.santri.filter((s) => s.jenisKelamin === 'Putra').length;
    const putri = data.santri.filter((s) => s.jenisKelamin === 'Putri').length;
    const pembinaanCount = data.programs.filter((p) => p.jenis === 'pembinaan').length;
    const ekskulCount = data.programs.filter((p) => p.jenis === 'ekstrakurikuler').length;
    const activeEvents = data.events.filter((e) => e.status !== 'Selesai').length;
    const santriMap = new Map(data.santri.map((s) => [s.id, s]));
    const programMap = new Map(data.programs.map((p) => [p.id, p]));

    const enrollmentCounts = data.programs
      .map((prg) => {
        const count = data.santri.filter((s) => s.programIds.includes(prg.id)).length;
        return { program: prg, count };
      })
      .sort((a, b) => b.count - a.count);

    const tingkatMap: Record<string, number> = {};
    for (const prs of data.prestasi) {
      tingkatMap[prs.tingkat] = (tingkatMap[prs.tingkat] || 0) + 1;
    }

    const recentPrestasi = [...data.prestasi]
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .slice(0, 5);

    const recentKehadiran = [...data.kehadiran]
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .slice(0, 5);

    return {
      putra,
      putri,
      pembinaanCount,
      ekskulCount,
      activeEvents,
      santriMap,
      programMap,
      enrollmentCounts,
      tingkatMap,
      recentPrestasi,
      recentKehadiran,
    };
  }, [data]);

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard Eksekutif ARTIC
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {data.settings.namaPesantren} · Semester {data.settings.semesterAktif}{' '}
            {data.settings.tahunAjaranAktif}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('kehadiran')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700" />
            Presensi &amp; Keaktifan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('penilaian')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Penilaian &amp; Rapor
          </button>
        </div>
      </div>

      {/* 6 Primary KPI Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('santri')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Total Santri</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {data.santri.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.putra} Putra · {stats.putri} Putri
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('programs')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Program Aktif</span>
            <Compass className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {data.programs.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.pembinaanCount} Pembinaan · {stats.ekskulCount} Ekskul
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inovasi')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Karya Inovasi</span>
            <FlaskConical className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {data.inovasi.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Riset &amp; prototipe aktif</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('events')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Agenda Aktif</span>
            <BookOpen className="w-4 h-4 text-sky-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.activeEvents}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Total {data.events.length} agenda tercatat
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('prestasi')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Prestasi</span>
            <Award className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {data.prestasi.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Piagam &amp; kejuaraan</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('penilaian')}
          className="text-left bg-white border border-slate-200/75 rounded-xl p-4 hover:border-emerald-700/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Rapor Dinilai</span>
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {data.penilaian.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {data.sertifikat.length} sertifikat &amp; penghargaan
          </p>
        </button>
      </div>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Program Enrollment Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200/75 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sebaran Santri per Program
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan jumlah peserta terdaftar terhadap kuota pembinaan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('programs')}
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              Kelola Program
            </button>
          </div>

          <div className="space-y-3.5">
            {stats.enrollmentCounts.slice(0, 8).map(({ program, count }) => {
              const pct = program.kuota > 0 ? Math.min(100, Math.round((count / program.kuota) * 100)) : 0;
              return (
                <div key={program.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 truncate pr-3">
                      <span className="font-mono text-slate-400 mr-1.5">{program.kode}</span>
                      {program.nama}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {count} / {program.kuota} santri
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        program.jenis === 'pembinaan' ? 'bg-emerald-700' : 'bg-amber-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Prestasi by Level & Quick Actions */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200/75 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Distribusi Tingkat Prestasi
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('prestasi')}
                className="text-xs font-semibold text-emerald-800 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(stats.tingkatMap).map(([tingkat, count]) => (
                <div
                  key={tingkat}
                  className="p-3 bg-slate-50 border border-slate-200/75 rounded-lg flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-slate-700">{tingkat}</span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200/75 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Aksi Cepat Pembina</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('santri')}
                className="p-3 text-left border border-slate-200/75 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Users className="w-4 h-4 text-emerald-700 mb-1.5" />
                <p className="text-xs font-semibold text-slate-900">Pemetaan Santri</p>
                <p className="text-[11px] text-slate-500">Atur program &amp; minat</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('laporanKegiatan')}
                className="p-3 text-left border border-slate-200/75 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <FileText className="w-4 h-4 text-[#0b2f63] mb-1.5" />
                <p className="text-xs font-semibold text-slate-900">Laporan Kegiatan</p>
                <p className="text-[11px] text-slate-500">
                  {(data.laporanKegiatan || []).length} laporan tercatat
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sertifikat')}
                className="p-3 text-left border border-slate-200/75 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <FileBadge2 className="w-4 h-4 text-emerald-700 mb-1.5" />
                <p className="text-xs font-semibold text-slate-900">Sertifikat &amp; Piagam</p>
                <p className="text-[11px] text-slate-500">Arsip foto, video &amp; dokumen</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('prestasi')}
                className="p-3 text-left border border-slate-200/75 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Award className="w-4 h-4 text-amber-700 mb-1.5" />
                <p className="text-xs font-semibold text-slate-900">Rekam Prestasi</p>
                <p className="text-[11px] text-slate-500">Kejuaraan &amp; foto juara</p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Recent Prestasi & Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Prestasi Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('prestasi')}
              className="text-xs font-medium text-emerald-800 hover:underline"
            >
              Kelola
            </button>
          </div>
          <div className="divide-y divide-slate-100/75">
            {stats.recentPrestasi.map((p) => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{p.judulPrestasi}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {stats.santriMap.get(p.santriId)?.nama || p.santriId} · {p.tingkat} ·{' '}
                    <span className="font-mono tabular-nums">{p.tanggal}</span>
                  </p>
                </div>
                <StatusTag label={p.peringkat} tone="emerald" />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Presensi Sesi Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('kehadiran')}
              className="text-xs font-medium text-emerald-800 hover:underline"
            >
              Lihat Keaktifan
            </button>
          </div>
          <div className="divide-y divide-slate-100/75">
            {stats.recentKehadiran.map((k) => {
              const hadirCount = k.records.filter((r) => r.status === 'Hadir').length;
              return (
                <div key={k.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {stats.programMap.get(k.programId)?.nama || k.programId}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono tabular-nums">{k.tanggal}</span> ·{' '}
                      {k.materiPertemuan}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-800 shrink-0">
                    {hadirCount}/{k.records.length} Hadir
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
