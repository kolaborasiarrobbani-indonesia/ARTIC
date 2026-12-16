import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  FileBadge2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  ArticDatabase,
  JenisPenghargaan,
  SertifikatPenghargaan,
  UserRole,
} from '../../types/artic';
import {
  FotoJuaraField,
  MediaGalleryStrip,
  MediaUploadField,
} from '../ui/MediaManager';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';

export function SertifikatView({
  data,
  role,
  onSaveSertifikat,
  onDeleteSertifikat,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveSertifikat: (item: SertifikatPenghargaan) => Promise<void>;
  onDeleteSertifikat: (id: string) => Promise<void>;
}) {
  const [jenisFilter, setJenisFilter] = useState<'Semua' | JenisPenghargaan>('Semua');
  const [tingkatFilter, setTingkatFilter] = useState('Semua');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<SertifikatPenghargaan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SertifikatPenghargaan | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p])), [data.pembina]);

  const counts = useMemo(() => {
    const list = data.sertifikat || [];
    return {
      total: list.length,
      sertifikat: list.filter((x) => x.jenis === 'Sertifikat').length,
      piagam: list.filter((x) => x.jenis === 'Piagam').length,
      penghargaan: list.filter((x) => x.jenis === 'Penghargaan').length,
    };
  }, [data.sertifikat]);

  const tingkatOptions = useMemo(() => {
    const set = new Set((data.sertifikat || []).map((x) => x.tingkat).filter(Boolean));
    return ['Semua', ...Array.from(set)];
  }, [data.sertifikat]);

  const filtered = useMemo(() => {
    return [...(data.sertifikat || [])]
      .filter((item) => {
        if (jenisFilter !== 'Semua' && item.jenis !== jenisFilter) return false;
        if (tingkatFilter !== 'Semua' && item.tingkat !== tingkatFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            item.judul.toLowerCase().includes(q) ||
            item.namaPenerima.toLowerCase().includes(q) ||
            item.nomorDokumen.toLowerCase().includes(q) ||
            item.pemberi.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.tanggalTerbit.localeCompare(a.tanggalTerbit));
  }, [data.sertifikat, jenisFilter, tingkatFilter, search]);

  const openCreate = () => {
    const firstSantri = data.santri[0];
    setEditing({
      id: `srt-${Date.now().toString(36)}`,
      jenis: 'Sertifikat',
      nomorDokumen: '',
      judul: '',
      penerimaType: 'Santri',
      santriId: firstSantri?.id || '',
      pembinaId: '',
      namaPenerima: firstSantri?.nama || '',
      programId: data.programs[0]?.id || '',
      tingkat: 'Kabupaten',
      pemberi: '',
      tanggalTerbit: new Date().toISOString().slice(0, 10),
      keterangan: '',
      fotoJuaraUrl: '',
      mediaLampiran: [],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.judul.trim() || !editing.namaPenerima.trim()) return;
    setBusy(true);
    try {
      await onSaveSertifikat(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Sertifikat, Piagam &amp; Penghargaan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Arsip terpadu sertifikat, piagam kejuaraan, foto juara, serta lampiran foto, video, dan
            dokumen resmi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Sertifikat / Piagam
        </button>
      </div>

      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Total Arsip</span>
            <FileBadge2 className="w-4 h-4 text-[#0b2f63]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">{counts.total}</p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Sertifikat</span>
            <BadgeCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.sertifikat}
          </p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Piagam</span>
            <Award className="w-4 h-4 text-sky-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.piagam}
          </p>
        </div>
        <div className="bg-white border border-slate-200/75 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Penghargaan</span>
            <Trophy className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.penghargaan}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/75">
          {(['Semua', 'Sertifikat', 'Piagam', 'Penghargaan'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => setJenisFilter(j)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                jenisFilter === j
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {j}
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
              placeholder="Cari judul, penerima, nomor dokumen..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg"
            />
          </div>
          <select
            value={tingkatFilter}
            onChange={(e) => setTingkatFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white"
          >
            {tingkatOptions.map((t) => (
              <option key={t} value={t}>
                {t === 'Semua' ? 'Semua Tingkat' : `Tingkat ${t}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Arsip Sertifikat / Piagam / Penghargaan"
          description="Tambahkan data sertifikat, piagam kejuaraan, penghargaan santri maupun pembina beserta lampiran foto, video, dan dokumen."
          actionLabel="Tambah Sertifikat / Piagam"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const programName = item.programId ? programMap.get(item.programId)?.nama : '';
            const tone =
              item.jenis === 'Penghargaan'
                ? 'amber'
                : item.jenis === 'Piagam'
                  ? 'sky'
                  : 'emerald';
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusTag label={item.jenis} tone={tone} />
                      {item.tingkat && (
                        <span className="text-xs font-medium text-slate-500">
                          Tingkat {item.tingkat}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {item.tanggalTerbit}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      {item.judul}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Penerima ({item.penerimaType}):{' '}
                      <span className="font-semibold text-slate-900">{item.namaPenerima}</span>
                    </p>
                    <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>No: {item.nomorDokumen || '-'}</span>
                      {item.pemberi && <span>Pemberi: {item.pemberi}</span>}
                      {programName && <span>Program: {programName}</span>}
                    </div>
                  </div>

                  {item.keterangan && (
                    <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/75 rounded-lg p-2.5">
                      {item.keterangan}
                    </p>
                  )}

                  <MediaGalleryStrip
                    fotoJuaraUrl={item.fotoJuaraUrl}
                    fotoJuaraTitle={`Foto Juara · ${item.namaPenerima}`}
                    attachments={item.mediaLampiran}
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100/75 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    {(item.mediaLampiran?.length || 0) + (item.fotoJuaraUrl ? 1 : 0)} media
                    terlampir
                  </span>
                  <div className="flex items-center gap-1">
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
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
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

      {/* Modal Tambah / Edit Sertifikat */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && (data.sertifikat || []).some((x) => x.id === editing.id)
            ? 'Edit Arsip Sertifikat / Piagam / Penghargaan'
            : 'Tambah Sertifikat / Piagam / Penghargaan'
        }
        maxWidth="max-w-3xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Arsip
                </label>
                <select
                  value={editing.jenis}
                  onChange={(e) =>
                    setEditing({ ...editing, jenis: e.target.value as JenisPenghargaan })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Sertifikat">Sertifikat</option>
                  <option value="Piagam">Piagam</option>
                  <option value="Penghargaan">Penghargaan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor Dokumen
                </label>
                <input
                  value={editing.nomorDokumen}
                  onChange={(e) => setEditing({ ...editing, nomorDokumen: e.target.value })}
                  placeholder="Contoh: 042/ARTIC/XII/2026"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Terbit
                </label>
                <input
                  required
                  type="date"
                  value={editing.tanggalTerbit}
                  onChange={(e) => setEditing({ ...editing, tanggalTerbit: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Sertifikat / Piagam / Penghargaan
              </label>
              <input
                required
                value={editing.judul}
                onChange={(e) => setEditing({ ...editing, judul: e.target.value })}
                placeholder="Contoh: Juara 1 Olimpiade Sains Nasional Bidang Matematika"
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kategori Penerima
                </label>
                <select
                  value={editing.penerimaType}
                  onChange={(e) => {
                    const nextType = e.target.value as SertifikatPenghargaan['penerimaType'];
                    if (nextType === 'Santri') {
                      const first = data.santri[0];
                      setEditing({
                        ...editing,
                        penerimaType: nextType,
                        santriId: first?.id || '',
                        pembinaId: '',
                        namaPenerima: first?.nama || editing.namaPenerima,
                      });
                    } else if (nextType === 'Pembina') {
                      const first = data.pembina[0];
                      setEditing({
                        ...editing,
                        penerimaType: nextType,
                        pembinaId: first?.id || '',
                        santriId: '',
                        namaPenerima: first?.nama || editing.namaPenerima,
                      });
                    } else {
                      setEditing({
                        ...editing,
                        penerimaType: nextType,
                        santriId: '',
                        pembinaId: '',
                        namaPenerima: data.settings.namaPesantren,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Santri">Santri</option>
                  <option value="Pembina">Pembina</option>
                  <option value="Lembaga">Lembaga / Tim</option>
                </select>
              </div>

              {editing.penerimaType === 'Santri' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pilih Santri
                  </label>
                  <select
                    value={editing.santriId || ''}
                    onChange={(e) => {
                      const s = santriMap.get(e.target.value);
                      setEditing({
                        ...editing,
                        santriId: e.target.value,
                        namaPenerima: s?.nama || editing.namaPenerima,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih Santri --</option>
                    {data.santri.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editing.penerimaType === 'Pembina' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pilih Pembina
                  </label>
                  <select
                    value={editing.pembinaId || ''}
                    onChange={(e) => {
                      const p = pembinaMap.get(e.target.value);
                      setEditing({
                        ...editing,
                        pembinaId: e.target.value,
                        namaPenerima: p?.nama || editing.namaPenerima,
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
              )}

              <div className={editing.penerimaType === 'Lembaga' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Tertulis pada Dokumen
                </label>
                <input
                  required
                  value={editing.namaPenerima}
                  onChange={(e) => setEditing({ ...editing, namaPenerima: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  <option value="Internasional">Internasional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instansi Pemberi
                </label>
                <input
                  value={editing.pemberi}
                  onChange={(e) => setEditing({ ...editing, pemberi: e.target.value })}
                  placeholder="Contoh: Kemenag / Dinas Dikbud"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program Terkait
                </label>
                <select
                  value={editing.programId || ''}
                  onChange={(e) => setEditing({ ...editing, programId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Lintas Program --</option>
                  {data.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode} · {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan Tambahan
              </label>
              <textarea
                rows={2}
                value={editing.keterangan || ''}
                onChange={(e) => setEditing({ ...editing, keterangan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <FotoJuaraField
              label="Foto Juara / Penyerahan Piagam"
              value={editing.fotoJuaraUrl}
              onChange={(nextUrl) => setEditing({ ...editing, fotoJuaraUrl: nextUrl })}
            />

            <MediaUploadField
              label="Upload Foto, Video & Dokumen Sertifikat"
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
                {busy ? 'Menyimpan...' : 'Simpan Arsip'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Arsip Penghargaan"
        message={`Hapus arsip "${deleteTarget?.judul}" atas nama ${deleteTarget?.namaPenerima}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteSertifikat(deleteTarget.id);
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
