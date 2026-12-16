import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  FileText,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  ArticDatabase,
  JenisLaporanKegiatan,
  LaporanKegiatan,
  StatusLaporanKegiatan,
  StaffUser,
} from '../../types/artic';
import { MediaGalleryStrip, MediaUploadField } from '../ui/MediaManager';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';

export function LaporanKegiatanView({
  data,
  staffUser,
  onSaveLaporan,
  onDeleteLaporan,
}: {
  data: ArticDatabase;
  staffUser: StaffUser;
  onSaveLaporan: (item: LaporanKegiatan) => Promise<void>;
  onDeleteLaporan: (id: string) => Promise<void>;
}) {
  const [kategoriFilter, setKategoriFilter] = useState<'Semua' | JenisLaporanKegiatan>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | StatusLaporanKegiatan>('Semua');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<LaporanKegiatan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LaporanKegiatan | null>(null);
  const [busy, setBusy] = useState(false);

  const isLeadership =
    staffUser.role === 'superadmin' ||
    staffUser.role === 'pimpinan' ||
    staffUser.role === 'direktur';

  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const eventMap = useMemo(() => new Map(data.events.map((e) => [e.id, e])), [data.events]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p])), [data.pembina]);

  const counts = useMemo(() => {
    const list = data.laporanKegiatan || [];
    return {
      total: list.length,
      pembinaan: list.filter((x) => x.kategori === 'Pembinaan').length,
      perlombaan: list.filter((x) => x.kategori === 'Perlombaan').length,
      lainnya: list.filter((x) => x.kategori === 'Kegiatan Lainnya').length,
    };
  }, [data.laporanKegiatan]);

  const filtered = useMemo(() => {
    return [...(data.laporanKegiatan || [])]
      .filter((item) => {
        if (kategoriFilter !== 'Semua' && item.kategori !== kategoriFilter) return false;
        if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const programName = item.programId ? programMap.get(item.programId)?.nama || '' : '';
          const eventName = item.eventId ? eventMap.get(item.eventId)?.namaEvent || '' : '';
          return (
            item.judul.toLowerCase().includes(q) ||
            item.penanggungJawab.toLowerCase().includes(q) ||
            item.lokasi.toLowerCase().includes(q) ||
            item.ringkasanKegiatan.toLowerCase().includes(q) ||
            programName.toLowerCase().includes(q) ||
            eventName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
  }, [data.laporanKegiatan, kategoriFilter, statusFilter, search, programMap, eventMap]);

  const openCreate = () => {
    const linkedPembina = staffUser.pembinaId ? pembinaMap.get(staffUser.pembinaId) : undefined;
    const today = new Date().toISOString().slice(0, 10);
    setEditing({
      id: `lap-${Date.now().toString(36)}`,
      judul: '',
      kategori: 'Pembinaan',
      tanggalMulai: today,
      tanggalSelesai: today,
      lokasi: 'Pondok Pesantren Arrobbani Wanasaba',
      programId: '',
      eventId: '',
      penanggungJawab: linkedPembina?.nama || staffUser.nama,
      pembinaId: staffUser.pembinaId || '',
      jumlahPeserta: 0,
      ringkasanKegiatan: '',
      hasilCapaian: '',
      kendalaTindakLanjut: '',
      status: 'Diajukan',
      mediaLampiran: [],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.judul.trim() || !editing.penanggungJawab.trim()) return;
    setBusy(true);
    try {
      await onSaveLaporan(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const getKategoriTone = (kategori: JenisLaporanKegiatan) => {
    if (kategori === 'Perlombaan') return 'sky' as const;
    if (kategori === 'Kegiatan Lainnya') return 'amber' as const;
    return 'emerald' as const;
  };

  const getStatusTone = (status: StatusLaporanKegiatan) => {
    if (status === 'Disetujui') return 'emerald' as const;
    if (status === 'Diajukan') return 'sky' as const;
    return 'neutral' as const;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Laporan Kegiatan</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Dokumentasi dan pelaporan kegiatan pembinaan, perlombaan, serta kegiatan lainnya
            lengkap dengan unggahan foto, video, dan dokumen.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Laporan Kegiatan
        </button>
      </div>

      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Total Laporan</span>
            <FileText className="w-4 h-4 text-[#0b2f63]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">{counts.total}</p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Pembinaan</span>
            <Compass className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.pembinaan}
          </p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Perlombaan</span>
            <Trophy className="w-4 h-4 text-sky-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.perlombaan}
          </p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Kegiatan Lainnya</span>
            <Layers className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.lainnya}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/75">
          {(['Semua', 'Pembinaan', 'Perlombaan', 'Kegiatan Lainnya'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKategoriFilter(k)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                kategoriFilter === k
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, lokasi, pembina, program..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Semua' | StatusLaporanKegiatan)}
            className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
          >
            <option value="Semua">Semua Status</option>
            <option value="Draft">Draft</option>
            <option value="Diajukan">Diajukan</option>
            <option value="Disetujui">Disetujui</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Laporan Kegiatan"
          description="Catat laporan kegiatan pembinaan rutin, pengutusan perlombaan, maupun kegiatan pondok lainnya beserta lampiran foto, video, dan dokumen resmi."
          actionLabel="Buat Laporan Kegiatan"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const programName = item.programId ? programMap.get(item.programId)?.nama : '';
            const eventName = item.eventId ? eventMap.get(item.eventId)?.namaEvent : '';
            const lockedForStaff = !isLeadership && item.status === 'Disetujui';
            const dateDisplay =
              item.tanggalSelesai && item.tanggalSelesai !== item.tanggalMulai
                ? `${item.tanggalMulai} s/d ${item.tanggalSelesai}`
                : item.tanggalMulai;

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusTag label={item.kategori} tone={getKategoriTone(item.kategori)} />
                      {programName && (
                        <span className="text-xs font-medium text-slate-500 truncate max-w-[200px]">
                          {programName}
                        </span>
                      )}
                    </div>
                    <StatusTag label={item.status} tone={getStatusTone(item.status)} />
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      {item.judul}
                    </h3>
                    <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {dateDisplay}
                      </span>
                      {item.lokasi && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {item.lokasi}
                        </span>
                      )}
                      {typeof item.jumlahPeserta === 'number' && item.jumlahPeserta > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {item.jumlahPeserta} peserta
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Penanggung jawab:{' '}
                      <span className="font-semibold text-slate-800">{item.penanggungJawab}</span>
                      {eventName ? ` · Agenda: ${eventName}` : ''}
                    </p>
                  </div>

                  {item.ringkasanKegiatan && (
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {item.ringkasanKegiatan}
                    </p>
                  )}

                  {(item.hasilCapaian || item.kendalaTindakLanjut) && (
                    <div className="bg-slate-50 border border-slate-200/75 rounded-lg p-3 space-y-1.5 text-xs">
                      {item.hasilCapaian && (
                        <p className="text-slate-700">
                          <span className="font-semibold text-slate-900">Hasil &amp; Capaian:</span>{' '}
                          {item.hasilCapaian}
                        </p>
                      )}
                      {item.kendalaTindakLanjut && (
                        <p className="text-slate-600">
                          <span className="font-semibold text-slate-800">
                            Kendala &amp; Tindak Lanjut:
                          </span>{' '}
                          {item.kendalaTindakLanjut}
                        </p>
                      )}
                    </div>
                  )}

                  <MediaGalleryStrip attachments={item.mediaLampiran} />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100/75 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    {(item.mediaLampiran || []).length} lampiran media/dokumen
                  </span>
                  <div className="flex items-center gap-1">
                    {lockedForStaff ? (
                      <span className="text-[11px] font-medium text-emerald-800 px-2 py-1">
                        Disetujui &amp; Terkunci
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...item,
                            mediaLampiran: [...(item.mediaLampiran || [])],
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200/75 hover:bg-slate-50 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    )}
                    {isLeadership && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                        title="Hapus laporan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Laporan Kegiatan */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && (data.laporanKegiatan || []).some((x) => x.id === editing.id)
            ? 'Edit Laporan Kegiatan'
            : 'Buat Laporan Kegiatan Baru'
        }
        maxWidth="max-w-3xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Kegiatan / Laporan
                </label>
                <input
                  required
                  value={editing.judul}
                  onChange={(e) => setEditing({ ...editing, judul: e.target.value })}
                  placeholder="Contoh: Laporan Pembinaan Intensif KSM Matematika / Delegasi MTQ Provinsi"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kategori Kegiatan
                </label>
                <select
                  value={editing.kategori}
                  onChange={(e) =>
                    setEditing({ ...editing, kategori: e.target.value as JenisLaporanKegiatan })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Pembinaan">Pembinaan</option>
                  <option value="Perlombaan">Perlombaan</option>
                  <option value="Kegiatan Lainnya">Kegiatan Lainnya</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  required
                  type="date"
                  value={editing.tanggalMulai}
                  onChange={(e) => setEditing({ ...editing, tanggalMulai: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={editing.tanggalSelesai || ''}
                  onChange={(e) => setEditing({ ...editing, tanggalSelesai: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jumlah Peserta
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={editing.jumlahPeserta ?? 0}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      jumlahPeserta: Math.max(0, Number(e.target.value || 0)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Laporan
                </label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as StatusLaporanKegiatan })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Draft">Draft</option>
                  <option value="Diajukan">Diajukan</option>
                  {isLeadership && <option value="Disetujui">Disetujui</option>}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lokasi Pelaksanaan
                </label>
                <input
                  value={editing.lokasi}
                  onChange={(e) => setEditing({ ...editing, lokasi: e.target.value })}
                  placeholder="Aula Pondok / Lokasi Lomba"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Penanggung Jawab / Pelapor
                </label>
                <input
                  required
                  value={editing.penanggungJawab}
                  onChange={(e) => setEditing({ ...editing, penanggungJawab: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tautkan Program (Opsional)
                </label>
                <select
                  value={editing.programId || ''}
                  onChange={(e) => setEditing({ ...editing, programId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Lintas Program / Umum --</option>
                  {data.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode} · {p.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tautkan Agenda Lomba (Opsional)
                </label>
                <select
                  value={editing.eventId || ''}
                  onChange={(e) => {
                    const selectedEvent = eventMap.get(e.target.value);
                    setEditing({
                      ...editing,
                      eventId: e.target.value,
                      ...(selectedEvent
                        ? {
                            programId: editing.programId || selectedEvent.programId,
                            lokasi: editing.lokasi || selectedEvent.lokasi,
                          }
                        : {}),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Tidak Ditautkan --</option>
                  {data.events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.namaEvent} ({ev.tingkat})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pembina Terkait (Opsional)
                </label>
                <select
                  value={editing.pembinaId || ''}
                  onChange={(e) => {
                    const p = pembinaMap.get(e.target.value);
                    setEditing({
                      ...editing,
                      pembinaId: e.target.value,
                      ...(p ? { penanggungJawab: p.nama } : {}),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Pembina --</option>
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ringkasan Pelaksanaan Kegiatan
              </label>
              <textarea
                rows={3}
                value={editing.ringkasanKegiatan}
                onChange={(e) => setEditing({ ...editing, ringkasanKegiatan: e.target.value })}
                placeholder="Uraikan jalannya kegiatan pembinaan, perlombaan, materi yang disampaikan, atau aktivitas utama..."
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hasil &amp; Capaian (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={editing.hasilCapaian || ''}
                  onChange={(e) => setEditing({ ...editing, hasilCapaian: e.target.value })}
                  placeholder="Hasil lomba, capaian target materi, atau evaluasi peserta..."
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kendala &amp; Tindak Lanjut (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={editing.kendalaTindakLanjut || ''}
                  onChange={(e) => setEditing({ ...editing, kendalaTindakLanjut: e.target.value })}
                  placeholder="Kendala di lapangan dan rencana tindak lanjut pembinaan..."
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <MediaUploadField
              label="Upload Foto, Video & Dokumen Kegiatan"
              helperText="Unggah foto dokumentasi kegiatan, video pelaksanaan, maupun dokumen laporan/LPJ/daftar hadir (maks. 15 MB per berkas)."
              value={editing.mediaLampiran}
              onChange={(next) => setEditing({ ...editing, mediaLampiran: next })}
            />

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Laporan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Laporan Kegiatan"
        message={`Hapus laporan "${deleteTarget?.judul}" (${deleteTarget?.kategori})?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteLaporan(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
        busy={busy}
      />
    </div>
  );
}
