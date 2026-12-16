import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  ArticDatabase,
  EventItem,
  Penilaian,
  Prestasi,
  UserRole,
} from '../../types/artic';
import {
  computeKualifikasi,
  computeNilaiAkhir,
  computePredikat,
  computeSantriAttendanceRate,
  generateRaporDeskripsi,
} from '../../lib/raporGenerator';
import { ArrobbaniCrest, ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';
import { FotoJuaraField, MediaGalleryStrip, MediaUploadField } from '../ui/MediaManager';

// ==================== 1. EVENTS & PENGUTUSAN VIEW ====================
export function EventsView({
  data,
  role,
  onSaveEvent,
  onDeleteEvent,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveEvent: (item: EventItem) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'Semua' | EventItem['status']>('Semua');
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [originalStatus, setOriginalStatus] = useState<EventItem['status'] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);

  const filtered = useMemo(() => {
    return [...data.events]
      .filter((e) => (statusFilter === 'Semua' ? true : e.status === statusFilter))
      .sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
  }, [data.events, statusFilter]);

  const openCreate = () => {
    setOriginalStatus(null);
    setEditing({
      id: `evt-${Date.now().toString(36)}`,
      namaEvent: '',
      jenis: 'Lomba',
      penyelenggara: '',
      jenisPenyelenggara: 'Resmi Pemerintah',
      tingkat: 'Kabupaten',
      tanggalMulai: new Date().toISOString().slice(0, 10),
      tanggalSelesai: new Date().toISOString().slice(0, 10),
      lokasi: '',
      programId: data.programs[0]?.id || '',
      delegasiSantriIds: [],
      pembinaPendampingId: data.pembina[0]?.id || '',
      pembinaIds: data.pembina[0]?.id ? [data.pembina[0].id] : [],
      status: 'Terjadwal',
      targetHasil: '',
      deskripsi: '',
      tampilDiPublik: true,
      mediaDokumentasi: [],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.namaEvent.trim()) return;
    setBusy(true);
    try {
      await onSaveEvent({
        ...editing,
        pembinaIds: editing.pembinaPendampingId ? [editing.pembinaPendampingId] : [],
      });
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Agenda Kegiatan &amp; Pengutusan Lomba</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengelolaan jadwal kompetisi, karantina pembinaan, pengutusan delegasi, dan publikasi portal.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Agenda / Lomba
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(['Semua', 'Terjadwal', 'Persiapan', 'Berlangsung', 'Selesai'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Agenda"
          description="Tambahkan jadwal lomba, karantina pembinaan, atau agenda pengutusan delegasi santri."
          actionLabel="Tambah Agenda"
          onAction={openCreate}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((ev) => {
            const lockedForNonAdmin = ev.status === 'Selesai' && role !== 'superadmin';
            return (
              <div
                key={ev.id}
                className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{ev.jenis}</span>
                    <span aria-hidden="true">·</span>
                    <span>Tingkat {ev.tingkat}</span>
                    <span aria-hidden="true">·</span>
                    <span>{programMap.get(ev.programId)?.nama || 'Lintas Program'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ev.tampilDiPublik !== false ? 'Tampil di Portal Publik' : 'Internal'}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{ev.namaEvent}</h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {ev.tanggalMulai}
                      {ev.tanggalSelesai && ev.tanggalSelesai !== ev.tanggalMulai
                        ? ` s.d. ${ev.tanggalSelesai}`
                        : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {ev.lokasi || '-'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Penyelenggara: <span className="font-medium">{ev.penyelenggara || '-'}</span> ({ev.jenisPenyelenggara}) · Pendamping:{' '}
                    <span className="font-medium">
                      {pembinaMap.get(ev.pembinaPendampingId) || '-'}
                    </span>
                  </p>
                  {ev.delegasiSantriIds.length > 0 && (
                    <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/75 rounded-lg px-3 py-2">
                      <span className="font-semibold text-slate-800">
                        Delegasi ({ev.delegasiSantriIds.length}):
                      </span>{' '}
                      {ev.delegasiSantriIds
                        .map((id) => santriMap.get(id)?.nama || id)
                        .join(', ')}
                    </div>
                  )}
                  <MediaGalleryStrip attachments={ev.mediaDokumentasi} compact />
                </div>

                <div className="flex lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                  <StatusTag
                    label={ev.status}
                    tone={
                      ev.status === 'Berlangsung'
                        ? 'emerald'
                        : ev.status === 'Persiapan'
                          ? 'amber'
                          : ev.status === 'Selesai'
                            ? 'neutral'
                            : 'sky'
                    }
                  />
                  <div className="flex items-center gap-1">
                    {!lockedForNonAdmin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOriginalStatus(ev.status);
                          setEditing({
                            ...ev,
                            delegasiSantriIds: [...ev.delegasiSantriIds],
                            mediaDokumentasi: [...(ev.mediaDokumentasi || [])],
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200/75 hover:bg-slate-50 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400 px-2">Terkunci (Selesai)</span>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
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

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && data.events.some((e) => e.id === editing.id)
            ? 'Edit Agenda & Pengutusan'
            : 'Tambah Agenda / Pengutusan Baru'
        }
        maxWidth="max-w-3xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Kegiatan / Lomba
                </label>
                <input
                  required
                  value={editing.namaEvent}
                  onChange={(e) => setEditing({ ...editing, namaEvent: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
                <select
                  value={editing.jenis}
                  onChange={(e) => setEditing({ ...editing, jenis: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Lomba">Lomba</option>
                  <option value="Olimpiade">Olimpiade</option>
                  <option value="Karantina">Karantina</option>
                  <option value="Agenda Internal">Agenda Internal</option>
                  <option value="Pameran">Pameran</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
                <select
                  value={editing.tingkat}
                  onChange={(e) => setEditing({ ...editing, tingkat: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Internal">Internal</option>
                  <option value="Desa">Desa</option>
                  <option value="Kecamatan">Kecamatan</option>
                  <option value="Kabupaten">Kabupaten</option>
                  <option value="Provinsi">Provinsi</option>
                  <option value="Nasional">Nasional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Penyelenggara
                </label>
                <input
                  value={editing.penyelenggara}
                  onChange={(e) => setEditing({ ...editing, penyelenggara: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={editing.status}
                  disabled={originalStatus === 'Selesai' && role !== 'superadmin'}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as EventItem['status'] })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Terjadwal">Terjadwal</option>
                  <option value="Persiapan">Persiapan</option>
                  <option value="Berlangsung">Berlangsung</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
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
                  value={editing.tanggalSelesai}
                  onChange={(e) => setEditing({ ...editing, tanggalSelesai: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi</label>
                <input
                  value={editing.lokasi}
                  onChange={(e) => setEditing({ ...editing, lokasi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <select
                  value={editing.programId}
                  onChange={(e) => setEditing({ ...editing, programId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  {data.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode} · {p.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pembina Pendamping
                </label>
                <select
                  value={editing.pembinaPendampingId}
                  onChange={(e) => setEditing({ ...editing, pembinaPendampingId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Pendamping --</option>
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Hasil
                </label>
                <input
                  value={editing.targetHasil}
                  onChange={(e) => setEditing({ ...editing, targetHasil: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.tampilDiPublik !== false}
                    onChange={(e) => setEditing({ ...editing, tampilDiPublik: e.target.checked })}
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Tampilkan Agenda ini di Portal Publik
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delegasi Santri Diutus ({editing.delegasiSantriIds.length} dipilih)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-3 border border-slate-200/75 rounded-lg bg-slate-50">
                {data.santri.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editing.delegasiSantriIds.includes(s.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...editing.delegasiSantriIds, s.id]
                          : editing.delegasiSantriIds.filter((id) => id !== s.id);
                        setEditing({ ...editing, delegasiSantriIds: next });
                      }}
                      className="rounded border-slate-300/75 text-emerald-700"
                    />
                    <span className="truncate">
                      {s.nama} ({s.kelas})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <MediaUploadField
              label="Foto Kegiatan, Video & Dokumen Agenda"
              helperText="Unggah foto dokumentasi kegiatan, video pendek, atau surat tugas/juknis lomba (maks. 15 MB/berkas)."
              value={editing.mediaDokumentasi || []}
              onChange={(mediaDokumentasi) => setEditing({ ...editing, mediaDokumentasi })}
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
                {busy ? 'Menyimpan...' : 'Simpan Agenda'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Agenda"
        message={`Hapus agenda "${deleteTarget?.namaEvent}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteEvent(deleteTarget.id);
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

// ==================== 2. REKAM PRESTASI VIEW ====================
export function PrestasiView({
  data,
  role,
  onSavePrestasi,
  onDeletePrestasi,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSavePrestasi: (item: Prestasi) => Promise<void>;
  onDeletePrestasi: (id: string) => Promise<void>;
}) {
  const [tingkatFilter, setTingkatFilter] = useState('Semua');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Prestasi | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Prestasi | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);

  const tingkatList = useMemo(() => {
    const s = new Set(data.prestasi.map((p) => p.tingkat));
    return ['Semua', ...Array.from(s)];
  }, [data.prestasi]);

  const filtered = useMemo(() => {
    return [...data.prestasi]
      .filter((p) => {
        if (tingkatFilter !== 'Semua' && p.tingkat !== tingkatFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const sName = santriMap.get(p.santriId)?.nama.toLowerCase() || '';
          return (
            p.judulPrestasi.toLowerCase().includes(q) ||
            sName.includes(q) ||
            p.peringkat.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.prestasi, tingkatFilter, search, santriMap]);

  const openCreate = () => {
    setEditing({
      id: `prs-${Date.now().toString(36)}`,
      santriId: data.santri[0]?.id || '',
      programId: data.programs[0]?.id || '',
      pembinaId: data.pembina[0]?.id || '',
      judulPrestasi: '',
      peringkat: 'Juara 1',
      tingkat: 'Kabupaten',
      kategori: 'Individu',
      penyelenggara: '',
      jenisPenyelenggara: 'Resmi Pemerintah',
      tanggal: new Date().toISOString().slice(0, 10),
      noSertifikat: '',
      fotoJuaraUrl: '',
      mediaDokumentasi: [],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.judulPrestasi.trim() || !editing.santriId) return;
    setBusy(true);
    try {
      await onSavePrestasi(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekam Jejak Prestasi Santri</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {filtered.length} prestasi resmi tersinkron dengan Portal Publik
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Prestasi Baru
        </button>
      </div>

      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama santri, kejuaraan, atau peringkat..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg"
          />
        </div>
        <select
          value={tingkatFilter}
          onChange={(e) => setTingkatFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
        >
          {tingkatList.map((t) => (
            <option key={t} value={t}>
              {t === 'Semua' ? 'Semua Tingkat' : `Tingkat ${t}`}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Prestasi"
          description="Tambahkan piagam penghargaan atau juara kompetisi santri Arrobbani."
          actionLabel="Catat Prestasi Baru"
          onAction={openCreate}
        />
      ) : (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Santri</th>
                  <th className="py-3 px-4">Kejuaraan &amp; Program</th>
                  <th className="py-3 px-4">Peringkat</th>
                  <th className="py-3 px-4">Tingkat</th>
                  <th className="py-3 px-4">No. Sertifikat</th>
                  <th className="py-3 px-4">Foto Juara &amp; Media</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {filtered.map((p) => {
                  const s = santriMap.get(p.santriId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {p.tanggal}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s?.nama || p.santriId}</div>
                        <div className="text-xs text-slate-500">{s?.kelas || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{p.judulPrestasi}</div>
                        <div className="text-xs text-slate-500">
                          {programMap.get(p.programId)?.nama || p.programId} · {p.penyelenggara}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusTag label={p.peringkat} tone="emerald" />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {p.tingkat}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">
                        {p.noSertifikat || '-'}
                      </td>
                      <td className="py-3 px-4">
                        <MediaGalleryStrip
                          fotoJuaraUrl={p.fotoJuaraUrl}
                          fotoJuaraTitle={`Foto Juara · ${s?.nama || p.judulPrestasi}`}
                          attachments={p.mediaDokumentasi}
                          compact
                        />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...p,
                              mediaDokumentasi: [...(p.mediaDokumentasi || [])],
                            })
                          }
                          className="p-1.5 text-slate-500 hover:text-emerald-800 rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && data.prestasi.some((p) => p.id === editing.id)
            ? 'Edit Catatan Prestasi'
            : 'Catat Prestasi Baru'
        }
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Santri</label>
                <select
                  required
                  value={editing.santriId}
                  onChange={(e) => setEditing({ ...editing, santriId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  {data.santri.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({s.kelas})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <select
                  required
                  value={editing.programId}
                  onChange={(e) => setEditing({ ...editing, programId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  {data.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode} · {p.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Prestasi / Cabang Lomba
                </label>
                <input
                  required
                  value={editing.judulPrestasi}
                  onChange={(e) => setEditing({ ...editing, judulPrestasi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peringkat</label>
                <input
                  required
                  value={editing.peringkat}
                  onChange={(e) => setEditing({ ...editing, peringkat: e.target.value })}
                  placeholder="Juara 1 / Medali Perak"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
                <select
                  value={editing.tingkat}
                  onChange={(e) => setEditing({ ...editing, tingkat: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Internal">Internal</option>
                  <option value="Desa">Desa</option>
                  <option value="Kecamatan">Kecamatan</option>
                  <option value="Kabupaten">Kabupaten</option>
                  <option value="Provinsi">Provinsi</option>
                  <option value="Nasional">Nasional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Penyelenggara
                </label>
                <input
                  value={editing.penyelenggara}
                  onChange={(e) => setEditing({ ...editing, penyelenggara: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                <input
                  required
                  type="date"
                  value={editing.tanggal}
                  onChange={(e) => setEditing({ ...editing, tanggal: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pembina Pendamping
                </label>
                <select
                  value={editing.pembinaId}
                  onChange={(e) => setEditing({ ...editing, pembinaId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. Sertifikat / Piagam
                </label>
                <input
                  value={editing.noSertifikat}
                  onChange={(e) => setEditing({ ...editing, noSertifikat: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <FotoJuaraField
              label="Foto Juara / Penyerahan Piala"
              value={editing.fotoJuaraUrl}
              onChange={(fotoJuaraUrl) => setEditing({ ...editing, fotoJuaraUrl })}
            />

            <MediaUploadField
              label="Lampiran Foto Kegiatan, Video & Dokumen Prestasi"
              helperText="Unggah foto dokumentasi lomba, video penampilan, atau scan piagam/SK kejuaraan."
              value={editing.mediaDokumentasi || []}
              onChange={(mediaDokumentasi) => setEditing({ ...editing, mediaDokumentasi })}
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
                {busy ? 'Menyimpan...' : 'Simpan Prestasi'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Prestasi"
        message={`Hapus prestasi "${deleteTarget?.judulPrestasi}"?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeletePrestasi(deleteTarget.id);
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

// ==================== 3. PENILAIAN & RAPOR VIEW ====================
export function PenilaianRaporView({
  data,
  role,
  onSavePenilaian,
  onDeletePenilaian,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSavePenilaian: (item: Penilaian) => Promise<void>;
  onDeletePenilaian: (id: string) => Promise<void>;
}) {
  const [selectedProgramId, setSelectedProgramId] = useState(data.programs[0]?.id || '');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [editing, setEditing] = useState<Penilaian | null>(null);
  const [printSantriId, setPrintSantriId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Penilaian | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const activeProgram = useMemo(
    () => data.programs.find((p) => p.id === selectedProgramId) || data.programs[0],
    [data.programs, selectedProgramId]
  );

  const santriEnrolled = useMemo(() => {
    if (!activeProgram) return [];
    return data.santri.filter((s) => {
      if (!s.programIds.includes(activeProgram.id)) return false;
      if (kelasFilter !== 'Semua' && s.kelas !== kelasFilter) return false;
      return true;
    });
  }, [data.santri, activeProgram, kelasFilter]);

  const kelasOptions = useMemo(() => {
    const s = new Set(data.santri.map((x) => x.kelas));
    return ['Semua', ...Array.from(s)];
  }, [data.santri]);

  const penilaianBySantri = useMemo(() => {
    const map = new Map<string, Penilaian>();
    if (!activeProgram) return map;
    for (const p of data.penilaian) {
      if (p.programId === activeProgram.id) {
        map.set(p.santriId, p);
      }
    }
    return map;
  }, [data.penilaian, activeProgram]);

  const openEditorForSantri = (santriId: string) => {
    if (!activeProgram) return;
    const existing = penilaianBySantri.get(santriId);
    if (existing) {
      setEditing({
        ...existing,
        skorIndikator: { ...existing.skorIndikator },
        selectedIndikatorIds: [...existing.selectedIndikatorIds],
        selectedEventIds: [...existing.selectedEventIds],
      });
      return;
    }

    const defaultScores: Record<string, number> = {};
    for (const ind of activeProgram.indikatorPenilaian) {
      defaultScores[ind.id] = 85;
    }
    const nilaiAkhir = computeNilaiAkhir(defaultScores, activeProgram);
    const predikat = computePredikat(nilaiAkhir);
    const kualifikasi = computeKualifikasi(predikat);
    const selectedIndikatorIds = activeProgram.indikatorPenilaian.slice(0, 2).map((i) => i.id);
    const santriEvents = data.events.filter(
      (e) => e.programId === activeProgram.id && e.delegasiSantriIds.includes(santriId)
    );
    const selectedEventIds = santriEvents.map((e) => e.id);
    const att = computeSantriAttendanceRate(santriId, activeProgram.id, data.kehadiran);
    const desc = generateRaporDeskripsi({
      program: activeProgram,
      kualifikasi,
      selectedIndikatorIds,
      selectedEventIds,
      events: data.events,
      attendancePersen: att.persen,
      includeKualifikasi: true,
      includeIndikator: true,
      includeKehadiran: false,
      includePengutusan: selectedEventIds.length > 0,
      gayaKalimat: 'padat',
    });

    setEditing({
      id: `nil-${santriId}-${activeProgram.id}`.replace(/[^a-zA-Z0-9_\-]/g, '-'),
      santriId,
      programId: activeProgram.id,
      semester: data.settings.semesterAktif,
      tahunAjaran: data.settings.tahunAjaranAktif,
      skorIndikator: defaultScores,
      nilaiAkhir,
      predikat,
      kualifikasiDipilih: kualifikasi,
      selectedIndikatorIds,
      selectedEventIds,
      includeKualifikasi: true,
      includeIndikator: true,
      includeKehadiran: false,
      includePengutusan: selectedEventIds.length > 0,
      gayaKalimat: 'padat',
      deskripsiOtomatis: desc,
      deskripsiFinal: desc,
      catatanPembina: '',
      tanggalUpdate: new Date().toISOString().slice(0, 10),
    });
  };

  const regenerateDeskripsi = (draft: Penilaian): Penilaian => {
    if (!activeProgram) return draft;
    const nilaiAkhir = computeNilaiAkhir(draft.skorIndikator, activeProgram);
    const predikat = computePredikat(nilaiAkhir);
    const kualifikasi = computeKualifikasi(predikat);
    const att = computeSantriAttendanceRate(draft.santriId, activeProgram.id, data.kehadiran);
    const autoText = generateRaporDeskripsi({
      program: activeProgram,
      kualifikasi,
      selectedIndikatorIds: draft.selectedIndikatorIds,
      selectedEventIds: draft.selectedEventIds,
      events: data.events,
      attendancePersen: att.persen,
      includeKualifikasi: draft.includeKualifikasi,
      includeIndikator: draft.includeIndikator,
      includeKehadiran: draft.includeKehadiran,
      includePengutusan: draft.includePengutusan,
      gayaKalimat: draft.gayaKalimat,
    });
    return {
      ...draft,
      nilaiAkhir,
      predikat,
      kualifikasiDipilih: kualifikasi,
      deskripsiOtomatis: autoText,
      deskripsiFinal: autoText,
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await onSavePenilaian({
        ...editing,
        tanggalUpdate: new Date().toISOString().slice(0, 10),
      });
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const printSantri = data.santri.find((s) => s.id === printSantriId) || null;
  const printPenilaianList = useMemo(() => {
    if (!printSantri) return [];
    return data.penilaian.filter((n) => n.santriId === printSantri.id);
  }, [data.penilaian, printSantri]);
  const printPrestasiList = useMemo(() => {
    if (!printSantri) return [];
    return data.prestasi.filter((p) => p.santriId === printSantri.id);
  }, [data.prestasi, printSantri]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Penilaian Indikator &amp; Generator Rapor Santri
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hitung nilai berbobot per indikator, susun deskripsi rapor otomatis, dan cetak rapor resmi.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center gap-3 no-print">
        <select
          value={selectedProgramId}
          onChange={(e) => setSelectedProgramId(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white flex-1 min-w-[240px]"
        >
          {data.programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.kode} · {p.nama}
            </option>
          ))}
        </select>
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
        >
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              {k === 'Semua' ? 'Semua Kelas' : k}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          {santriEnrolled.length} santri terdaftar
        </span>
      </div>

      {/* Santri Score Table */}
      {santriEnrolled.length === 0 ? (
        <EmptyState
          title="Belum Ada Santri Terdaftar di Program Ini"
          description="Petakan santri ke program ini melalui menu Data Santri terlebih dahulu."
        />
      ) : (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Santri</th>
                  <th className="py-3 px-4">Kehadiran</th>
                  <th className="py-3 px-4">Nilai Akhir</th>
                  <th className="py-3 px-4">Predikat</th>
                  <th className="py-3 px-4">Deskripsi Rapor</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {santriEnrolled.map((s) => {
                  const nil = penilaianBySantri.get(s.id);
                  const att = activeProgram
                    ? computeSantriAttendanceRate(s.id, activeProgram.id, data.kehadiran)
                    : { hadir: 0, total: 0, persen: 100 };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.nama}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {s.nis} · {s.kelas}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {att.total > 0 ? `${att.persen}% (${att.hadir}/${att.total})` : 'Belum ada sesi'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-900">
                        {nil ? nil.nilaiAkhir : '-'}
                      </td>
                      <td className="py-3 px-4">
                        {nil ? (
                          <StatusTag
                            label={`Predikat ${nil.predikat}`}
                            tone={
                              nil.predikat === 'A'
                                ? 'emerald'
                                : nil.predikat === 'B'
                                  ? 'sky'
                                  : 'amber'
                            }
                          />
                        ) : (
                          <span className="text-xs text-slate-400">Belum dinilai</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-md">
                        <p className="line-clamp-2">{nil?.deskripsiFinal || '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditorForSantri(s.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/75 rounded-lg"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            {nil ? 'Edit Nilai' : 'Nilai Santri'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintSantriId(s.id)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title="Pratinjau & Cetak Rapor Resmi"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {nil && canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(nil)}
                              className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                              title="Hapus Penilaian"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Penilaian & Deskripsi Editor Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Input Nilai & Generator Deskripsi Rapor"
        subtitle={
          editing
            ? `${data.santri.find((s) => s.id === editing.santriId)?.nama || ''} · ${activeProgram?.nama || ''}`
            : undefined
        }
        maxWidth="max-w-3xl"
      >
        {editing && activeProgram && (
          <form onSubmit={handleSave} className="space-y-5">
            {/* Skor per indikator */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700">
                  Skor Indikator Penilaian (0 – 100)
                </h4>
                <div className="text-xs font-mono tabular-nums">
                  Nilai Akhir:{' '}
                  <span className="text-sm font-bold text-emerald-800">{editing.nilaiAkhir}</span>{' '}
                  · Predikat <span className="font-bold">{editing.predikat}</span> (
                  {editing.kualifikasiDipilih})
                </div>
              </div>
              <div className="space-y-2">
                {activeProgram.indikatorPenilaian.map((ind) => (
                  <div
                    key={ind.id}
                    className="flex items-center justify-between gap-4 p-3 bg-slate-50 border border-slate-200/75 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {ind.nama}{' '}
                        <span className="font-mono text-slate-500">({ind.bobot}%)</span>
                      </p>
                      <p className="text-[11px] text-slate-500">{ind.deskripsiPanduan}</p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editing.skorIndikator[ind.id] ?? 0}
                      onChange={(e) => {
                        const nextScores = {
                          ...editing.skorIndikator,
                          [ind.id]: Math.max(0, Math.min(100, Number(e.target.value))),
                        };
                        const nilaiAkhir = computeNilaiAkhir(nextScores, activeProgram);
                        const predikat = computePredikat(nilaiAkhir);
                        const kualifikasi = computeKualifikasi(predikat);
                        setEditing({
                          ...editing,
                          skorIndikator: nextScores,
                          nilaiAkhir,
                          predikat,
                          kualifikasiDipilih: kualifikasi,
                        });
                      }}
                      className="w-20 px-2.5 py-1.5 text-sm font-mono text-right bg-white border border-slate-300/75 rounded-lg shrink-0"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Opsi Generator Deskripsi */}
            <div className="p-4 bg-slate-50 border border-slate-200/75 rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-slate-800">
                  Pengaturan Deskripsi Otomatis
                </h4>
                <button
                  type="button"
                  onClick={() => setEditing(regenerateDeskripsi(editing))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Deskripsi Otomatis
                </button>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.includeKualifikasi}
                    onChange={(e) =>
                      setEditing({ ...editing, includeKualifikasi: e.target.checked })
                    }
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Sertakan Kualifikasi
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.includeIndikator}
                    onChange={(e) => setEditing({ ...editing, includeIndikator: e.target.checked })}
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Sertakan Indikator Unggulan
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.includeKehadiran}
                    onChange={(e) => setEditing({ ...editing, includeKehadiran: e.target.checked })}
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Sertakan % Kehadiran
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.includePengutusan}
                    onChange={(e) => setEditing({ ...editing, includePengutusan: e.target.checked })}
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Sertakan Pengutusan Event
                </label>
                <select
                  value={editing.gayaKalimat}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      gayaKalimat: e.target.value === 'naratif' ? 'naratif' : 'padat',
                    })
                  }
                  className="px-2 py-1 text-xs border border-slate-300/75 rounded bg-white"
                >
                  <option value="padat">Gaya Kalimat: Padat</option>
                  <option value="naratif">Gaya Kalimat: Naratif</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi Rapor Final (dapat disunting manual)
              </label>
              <textarea
                rows={3}
                value={editing.deskripsiFinal}
                onChange={(e) => setEditing({ ...editing, deskripsiFinal: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Pembina (opsional)
              </label>
              <input
                value={editing.catatanPembina}
                onChange={(e) => setEditing({ ...editing, catatanPembina: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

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
                {busy ? 'Menyimpan...' : 'Simpan Nilai Rapor'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Official Printable Rapor Modal */}
      <Modal
        open={Boolean(printSantri)}
        onClose={() => setPrintSantriId(null)}
        title="Pratinjau & Cetak Rapor Resmi ARTIC"
        maxWidth="max-w-4xl"
      >
        {printSantri && (
          <div className="space-y-6">
            <div className="flex justify-end no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
              >
                <Printer className="w-4 h-4" />
                Cetak / Simpan PDF
              </button>
            </div>

            <div className="print-sheet border border-slate-300/75 rounded-lg p-8 bg-white text-slate-900 space-y-6">
              {/* Kop Pesantren */}
              <div className="flex items-center gap-4 pb-4 border-b-2 border-slate-800">
                <ArrobbaniCrest className="w-12 h-12 shrink-0" />
                <div>
                  <h2 className="text-lg font-bold tracking-tight uppercase">
                    {data.settings.namaPesantren}
                  </h2>
                  <p className="text-xs font-semibold text-emerald-800">
                    ARROBBANI TALENT &amp; INNOVATION CENTER (ARTIC)
                  </p>
                  <p className="text-[11px] text-slate-600">{data.settings.alamatPesantren}</p>
                </div>
              </div>

              <div className="text-center">
                <h3 className="text-base font-bold uppercase tracking-wide">
                  Laporan Capaian Pembinaan Prestasi &amp; Ekstrakurikuler
                </h3>
                <p className="text-xs text-slate-600">
                  Semester {data.settings.semesterAktif} · Tahun Ajaran{' '}
                  {data.settings.tahunAjaranAktif}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200/75">
                <div>
                  <span className="text-slate-500">Nama Santri:</span>{' '}
                  <span className="font-semibold">{printSantri.nama}</span>
                </div>
                <div>
                  <span className="text-slate-500">NIS / NIK:</span>{' '}
                  <span className="font-mono font-semibold">
                    {printSantri.nis}
                    {printSantri.nik ? ` / ${printSantri.nik}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Kelas / Unit:</span>{' '}
                  <span className="font-semibold">
                    {printSantri.kelas} · {printSantri.sekolahAsal}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Potensi Utama:</span>{' '}
                  <span className="font-semibold">{printSantri.potensiUtama || '-'}</span>
                </div>
              </div>

              {/* Nilai Program */}
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-700 mb-2">
                  A. Nilai Pembinaan &amp; Ekstrakurikuler
                </h4>
                <table className="w-full text-left border-collapse border border-slate-300/75 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300/75 py-2 px-3 w-8">No</th>
                      <th className="border border-slate-300/75 py-2 px-3">Program</th>
                      <th className="border border-slate-300/75 py-2 px-3 w-16 text-center">Nilai</th>
                      <th className="border border-slate-300/75 py-2 px-3 w-20 text-center">
                        Predikat
                      </th>
                      <th className="border border-slate-300/75 py-2 px-3">Deskripsi Capaian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printPenilaianList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="border border-slate-300/75 py-3 px-3 text-center text-slate-500">
                          Belum ada nilai rapor yang diinput untuk santri ini.
                        </td>
                      </tr>
                    ) : (
                      printPenilaianList.map((n, idx) => (
                        <tr key={n.id}>
                          <td className="border border-slate-300/75 py-2 px-3 font-mono text-center">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-300/75 py-2 px-3 font-medium">
                            {data.programs.find((p) => p.id === n.programId)?.nama || n.programId}
                          </td>
                          <td className="border border-slate-300/75 py-2 px-3 font-mono text-center font-semibold">
                            {n.nilaiAkhir}
                          </td>
                          <td className="border border-slate-300/75 py-2 px-3 text-center font-semibold">
                            {n.predikat}
                          </td>
                          <td className="border border-slate-300/75 py-2 px-3 leading-relaxed">
                            {n.deskripsiFinal}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Prestasi Santri */}
              {printPrestasiList.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-700 mb-2">
                    B. Rekam Prestasi &amp; Penghargaan
                  </h4>
                  <ul className="list-disc pl-5 text-xs space-y-1">
                    {printPrestasiList.map((pr) => (
                      <li key={pr.id}>
                        <span className="font-semibold">{pr.peringkat}</span> — {pr.judulPrestasi}{' '}
                        (Tingkat {pr.tingkat}, {pr.penyelenggara}, {pr.tanggal})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tanda Tangan */}
              <div className="grid grid-cols-2 gap-8 pt-8 text-xs">
                <div className="text-center">
                  <p className="text-slate-600">Mengetahui,</p>
                  <p className="font-semibold">Pimpinan Pondok Pesantren</p>
                  <div className="h-16" />
                  <p className="font-bold underline underline-offset-4">
                    {data.settings.namaPimpinan}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-slate-600">Wanasaba, {new Date().toISOString().slice(0, 10)}</p>
                  <p className="font-semibold">Koordinator ARTIC</p>
                  <div className="h-16" />
                  <p className="font-bold underline underline-offset-4">
                    {data.settings.namaKoordinatorArtic}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Nilai Rapor"
        message="Hapus data penilaian rapor santri ini?"
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeletePenilaian(deleteTarget.id);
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
