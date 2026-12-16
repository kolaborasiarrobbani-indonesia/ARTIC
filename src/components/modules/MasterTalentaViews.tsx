import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  ArticDatabase,
  IndikatorPenilaian,
  Pembina,
  Program,
  Santri,
  UserRole,
} from '../../types/artic';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';

// ==================== 1. SANTRI VIEW ====================
export function SantriView({
  data,
  role,
  onSaveSantri,
  onDeleteSantri,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveSantri: (santri: Santri) => Promise<void>;
  onDeleteSantri: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [genderFilter, setGenderFilter] = useState<'Semua' | 'Putra' | 'Putri'>('Semua');
  const [sekolahFilter, setSekolahFilter] = useState('Semua');
  const [programFilter, setProgramFilter] = useState('Semua');
  const [editing, setEditing] = useState<Santri | null>(null);
  const [detailSantri, setDetailSantri] = useState<Santri | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Santri | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);

  const kelasList = useMemo(() => {
    const set = new Set(data.santri.map((s) => s.kelas).filter(Boolean));
    return ['Semua', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [data.santri]);

  const sekolahList = useMemo(() => {
    const set = new Set(data.santri.map((s) => s.sekolahAsal).filter(Boolean));
    return ['Semua', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [data.santri]);

  const filtered = useMemo(() => {
    return data.santri.filter((s) => {
      if (kelasFilter !== 'Semua' && s.kelas !== kelasFilter) return false;
      if (genderFilter !== 'Semua' && s.jenisKelamin !== genderFilter) return false;
      if (sekolahFilter !== 'Semua' && s.sekolahAsal !== sekolahFilter) return false;
      if (programFilter !== 'Semua' && !s.programIds.includes(programFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.nama.toLowerCase().includes(q) ||
          (s.nik || '').toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.potensiUtama.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.santri, kelasFilter, genderFilter, sekolahFilter, programFilter, search]);

  const filteredPutra = useMemo(
    () => filtered.filter((s) => s.jenisKelamin === 'Putra').length,
    [filtered]
  );
  const filteredPutri = useMemo(
    () => filtered.filter((s) => s.jenisKelamin === 'Putri').length,
    [filtered]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    kelasFilter !== 'Semua' ||
    genderFilter !== 'Semua' ||
    sekolahFilter !== 'Semua' ||
    programFilter !== 'Semua';

  const resetFilters = () => {
    setSearch('');
    setKelasFilter('Semua');
    setGenderFilter('Semua');
    setSekolahFilter('Semua');
    setProgramFilter('Semua');
  };

  const openCreate = () => {
    const nextNum = data.santri.length + 1;
    setEditing({
      id: `str-${Date.now().toString(36)}`,
      nis: `2026${String(nextNum).padStart(3, '0')}`,
      nik: '',
      nama: '',
      jenisKelamin: 'Putra',
      kelas: 'VII Putra',
      sekolahAsal: 'SMP Tahfidz Arrobbani Wanasaba',
      asrama: '-',
      minatBakat: [],
      potensiUtama: '',
      namaWali: '-',
      noWaWali: '',
      programIds: [],
      catatanKhusus: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.nama.trim() || !editing.nis.trim()) return;
    setBusy(true);
    try {
      await onSaveSantri({
        ...editing,
        nik: (editing.nik || '').trim(),
      });
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await onDeleteSantri(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Santri &amp; Pemetaan Talenta</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Menampilkan {filtered.length} dari {data.santri.length} santri terdaftar ·{' '}
            <span className="font-medium text-sky-700">{filteredPutra} Santriwan</span> ·{' '}
            <span className="font-medium text-rose-700">{filteredPutri} Santriwati</span>
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Santri
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama santri, NIK, NIS, atau potensi..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          aria-label="Filter Kelas"
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
        >
          {kelasList.map((k) => (
            <option key={k} value={k}>
              {k === 'Semua' ? 'Semua Kelas' : k}
            </option>
          ))}
        </select>
        <select
          value={genderFilter}
          onChange={(e) =>
            setGenderFilter(
              e.target.value === 'Putra' || e.target.value === 'Putri'
                ? e.target.value
                : 'Semua'
            )
          }
          aria-label="Filter Santriwan atau Santriwati"
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
        >
          <option value="Semua">Semua Santriwan / Santriwati</option>
          <option value="Putra">Santriwan (Putra)</option>
          <option value="Putri">Santriwati (Putri)</option>
        </select>
        <select
          value={sekolahFilter}
          onChange={(e) => setSekolahFilter(e.target.value)}
          aria-label="Filter Sekolah Asal"
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white focus:outline-none focus:border-emerald-700 max-w-xs"
        >
          {sekolahList.map((sk) => (
            <option key={sk} value={sk}>
              {sk === 'Semua' ? 'Semua Sekolah Asal' : sk}
            </option>
          ))}
        </select>
        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
          aria-label="Filter Program"
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white focus:outline-none focus:border-emerald-700 max-w-xs"
        >
          <option value="Semua">Semua Program</option>
          {data.programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.kode} · {p.nama}
            </option>
          ))}
        </select>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300/75 rounded-lg hover:bg-slate-50"
          >
            Reset Filter
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Data Santri Tidak Ditemukan"
          description="Sesuaikan filter kelas, santriwan/santriwati, sekolah asal, program, atau kata kunci nama/NIK."
          actionLabel="Tambah Santri"
          onAction={openCreate}
        />
      ) : (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">NIS</th>
                  <th className="py-3 px-4">NIK</th>
                  <th className="py-3 px-4">Nama Santri</th>
                  <th className="py-3 px-4">Kelas &amp; Sekolah Asal</th>
                  <th className="py-3 px-4">Program Diikuti</th>
                  <th className="py-3 px-4">Wali Santri</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                      {s.nis}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {s.nik ? (
                        <span className="text-slate-700 font-medium">{s.nik}</span>
                      ) : (
                        <span className="text-slate-400 italic font-sans">Belum diisi</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{s.nama}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            s.jenisKelamin === 'Putra'
                              ? 'bg-sky-50 text-sky-800 border border-sky-200/75'
                              : 'bg-rose-50 text-rose-800 border border-rose-200/75'
                          }`}
                        >
                          {s.jenisKelamin === 'Putra' ? 'Santriwan' : 'Santriwati'}
                        </span>
                        {s.potensiUtama && <span>· {s.potensiUtama}</span>}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-xs font-medium text-slate-800">{s.kelas}</div>
                      <div className="text-[11px] text-slate-500">{s.sekolahAsal || '-'}</div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs">
                      {s.programIds.length > 0 ? (
                        <div className="flex flex-wrap gap-x-2 gap-y-1">
                          {s.programIds.map((pid) => (
                            <span key={pid} className="text-emerald-800 font-medium">
                              {programMap.get(pid)?.nama || pid}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum dipetakan</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <div>{s.namaWali || '-'}</div>
                      {s.noWaWali && (
                        <div className="font-mono text-[11px] text-slate-400">{s.noWaWali}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailSantri(s)}
                          className="p-1.5 text-slate-500 hover:text-emerald-800 hover:bg-slate-100 rounded-lg"
                          title="Lihat Portofolio Santri"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing({ ...s, nik: s.nik || '' })}
                          className="p-1.5 text-slate-500 hover:text-emerald-800 hover:bg-slate-100 rounded-lg"
                          title="Edit Santri"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                            title="Hapus Santri"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailSantri)}
        onClose={() => setDetailSantri(null)}
        title={detailSantri?.nama || 'Profil Santri'}
        subtitle={
          detailSantri
            ? `NIS ${detailSantri.nis} · ${
                detailSantri.jenisKelamin === 'Putra' ? 'Santriwan' : 'Santriwati'
              } · ${detailSantri.kelas}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {detailSantri && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200/75 rounded-lg text-xs">
              <div>
                <span className="text-slate-400">NIK (Nomor Induk Kependudukan)</span>
                <p className="font-mono font-semibold text-slate-800 mt-0.5">
                  {detailSantri.nik || 'Belum diisi'}
                </p>
              </div>
              <div>
                <span className="text-slate-400">NIS &amp; Kategori</span>
                <p className="font-medium text-slate-800 mt-0.5">
                  <span className="font-mono">{detailSantri.nis}</span> ·{' '}
                  {detailSantri.jenisKelamin === 'Putra' ? 'Santriwan (Putra)' : 'Santriwati (Putri)'}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Sekolah Asal</span>
                <p className="font-medium text-slate-800 mt-0.5">{detailSantri.sekolahAsal || '-'}</p>
              </div>
              <div>
                <span className="text-slate-400">Potensi Utama</span>
                <p className="font-medium text-slate-800 mt-0.5">
                  {detailSantri.potensiUtama || '-'}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Wali Santri</span>
                <p className="font-medium text-slate-800 mt-0.5">{detailSantri.namaWali || '-'}</p>
              </div>
              <div>
                <span className="text-slate-400">WhatsApp Wali</span>
                <p className="font-mono font-medium text-slate-800 mt-0.5">
                  {detailSantri.noWaWali || '-'}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Program Diikuti</h4>
              {detailSantri.programIds.length === 0 ? (
                <p className="text-xs text-slate-500">Belum terdaftar di program mana pun.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detailSantri.programIds.map((pid) => (
                    <StatusTag
                      key={pid}
                      label={programMap.get(pid)?.nama || pid}
                      tone="emerald"
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">
                Prestasi &amp; Nilai Rapor Terkait
              </h4>
              <div className="space-y-2">
                {data.prestasi
                  .filter((p) => p.santriId === detailSantri.id)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="p-3 border border-slate-200/75 rounded-lg flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {p.judulPrestasi} ({p.tingkat})
                      </span>
                      <StatusTag label={p.peringkat} tone="emerald" />
                    </div>
                  ))}
                {data.penilaian
                  .filter((n) => n.santriId === detailSantri.id)
                  .map((n) => (
                    <div
                      key={n.id}
                      className="p-3 bg-slate-50 border border-slate-200/75 rounded-lg text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-900 mb-1">
                        <span>{programMap.get(n.programId)?.nama || n.programId}</span>
                        <span className="font-mono tabular-nums text-emerald-800">
                          Nilai {n.nilaiAkhir} ({n.predikat})
                        </span>
                      </div>
                      <p className="text-slate-600">{n.deskripsiFinal}</p>
                    </div>
                  ))}
                {data.prestasi.filter((p) => p.santriId === detailSantri.id).length === 0 &&
                  data.penilaian.filter((n) => n.santriId === detailSantri.id).length === 0 && (
                    <p className="text-xs text-slate-500">Belum ada catatan prestasi atau nilai rapor.</p>
                  )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit/Create Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing && data.santri.some((s) => s.id === editing.id) ? 'Edit Data Santri' : 'Tambah Santri Baru'}
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                <input
                  required
                  value={editing.nis}
                  onChange={(e) => setEditing({ ...editing, nis: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIK (16 Digit Kependudukan)
                </label>
                <input
                  value={editing.nik || ''}
                  maxLength={32}
                  inputMode="numeric"
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      nik: e.target.value.replace(/[^0-9A-Za-z-]/g, ''),
                    })
                  }
                  placeholder="Contoh: 5203091208100001"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  value={editing.nama}
                  onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Santriwan / Santriwati
                </label>
                <select
                  value={editing.jenisKelamin}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      jenisKelamin: e.target.value === 'Putri' ? 'Putri' : 'Putra',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Putra">Santriwan (Putra)</option>
                  <option value="Putri">Santriwati (Putri)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                <input
                  required
                  value={editing.kelas}
                  onChange={(e) => setEditing({ ...editing, kelas: e.target.value })}
                  placeholder="Contoh: VIII Putra"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sekolah Asal / Unit
                </label>
                <input
                  value={editing.sekolahAsal}
                  onChange={(e) => setEditing({ ...editing, sekolahAsal: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Potensi Utama
                </label>
                <input
                  value={editing.potensiUtama}
                  onChange={(e) => setEditing({ ...editing, potensiUtama: e.target.value })}
                  placeholder="Misal: Sains Terapan & IoT"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Wali</label>
                <input
                  value={editing.namaWali}
                  onChange={(e) => setEditing({ ...editing, namaWali: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. WhatsApp Wali
                </label>
                <input
                  value={editing.noWaWali}
                  onChange={(e) => setEditing({ ...editing, noWaWali: e.target.value })}
                  placeholder="0819..."
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Program Pembinaan &amp; Ekstrakurikuler Diikuti
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 border border-slate-200/75 rounded-lg bg-slate-50">
                {data.programs.map((prg) => {
                  const checked = editing.programIds.includes(prg.id);
                  return (
                    <label
                      key={prg.id}
                      className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...editing.programIds, prg.id]
                            : editing.programIds.filter((id) => id !== prg.id);
                          setEditing({ ...editing, programIds: next });
                        }}
                        className="rounded border-slate-300/75 text-emerald-700"
                      />
                      <span className="truncate">
                        {prg.kode} · {prg.nama}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Minat &amp; Bakat (pisahkan dengan koma)
              </label>
              <input
                value={editing.minatBakat.join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    minatBakat: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Robotika, Tilawah, Kaligrafi"
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Khusus Pembina
              </label>
              <textarea
                rows={2}
                value={editing.catatanKhusus}
                onChange={(e) => setEditing({ ...editing, catatanKhusus: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Santri'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Santri"
        message={`Apakah Anda yakin ingin menghapus data ${deleteTarget?.nama}? Tindakan ini tidak dapat dibatalkan.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        busy={busy}
      />
    </div>
  );
}

// ==================== 2. PROGRAMS VIEW ====================
export function ProgramsView({
  data,
  role,
  initialFilter = 'all',
  onSaveProgram,
  onDeleteProgram,
}: {
  data: ArticDatabase;
  role: UserRole;
  initialFilter?: 'all' | 'pembinaan' | 'ekstrakurikuler';
  onSaveProgram: (program: Program) => Promise<void>;
  onDeleteProgram: (id: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<'all' | 'pembinaan' | 'ekstrakurikuler'>(initialFilter);
  const [editing, setEditing] = useState<Program | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Program | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);

  const filtered = useMemo(() => {
    return data.programs.filter((p) => (filter === 'all' ? true : p.jenis === filter));
  }, [data.programs, filter]);

  const openCreate = () => {
    setEditing({
      id: `prg-${Date.now().toString(36)}`,
      kode: `PRG-${String(data.programs.length + 1).padStart(2, '0')}`,
      nama: '',
      jenis: filter === 'ekstrakurikuler' ? 'ekstrakurikuler' : 'pembinaan',
      bidang: filter === 'ekstrakurikuler' ? 'Ekstrakurikuler' : 'Sains',
      deskripsi: '',
      pembinaId: data.pembina[0]?.id || '',
      kuota: 25,
      targetCapaian: '',
      statusAktif: true,
      indikatorPenilaian: [
        {
          id: `ind-${Date.now().toString(36)}-1`,
          nama: 'Kehadiran & Kedisiplinan',
          bobot: 25,
          deskripsiPanduan: 'Ketepatan hadir dan kepatuhan tata tertib kegiatan.',
        },
        {
          id: `ind-${Date.now().toString(36)}-2`,
          nama: 'Penguasaan Materi & Teknik',
          bobot: 35,
          deskripsiPanduan: 'Keterampilan teknis dan pemahaman substansi bidang.',
        },
        {
          id: `ind-${Date.now().toString(36)}-3`,
          nama: 'Kreativitas & Inisiatif Karya',
          bobot: 25,
          deskripsiPanduan: 'Kemampuan berkreasi dan berinovasi dalam latihan.',
        },
        {
          id: `ind-${Date.now().toString(36)}-4`,
          nama: 'Adab, Akhlak & Kerjasama',
          bobot: 15,
          deskripsiPanduan: 'Etika terhadap pembina dan solidaritas antar santri.',
        },
      ],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.nama.trim()) return;
    setBusy(true);
    try {
      await onSaveProgram(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const addIndikator = () => {
    if (!editing) return;
    const next: IndikatorPenilaian = {
      id: `ind-${Date.now().toString(36)}`,
      nama: 'Indikator Baru',
      bobot: 10,
      deskripsiPanduan: '',
    };
    setEditing({ ...editing, indikatorPenilaian: [...editing.indikatorPenilaian, next] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {filter === 'ekstrakurikuler'
              ? 'Basis Data Ekstrakurikuler'
              : filter === 'pembinaan'
                ? 'Basis Data Program Pembinaan'
                : 'Program Pembinaan & Indikator Penilaian'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur bidang pembinaan prestasi, ekstrakurikuler, kuota, pembina, dan bobot indikator rapor.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['all', 'Semua'],
                ['pembinaan', 'Pembinaan'],
                ['ekstrakurikuler', 'Ekstrakurikuler'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  filter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Program
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((prg) => {
          const enrolled = data.santri.filter((s) => s.programIds.includes(prg.id)).length;
          return (
            <div
              key={prg.id}
              className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono font-semibold text-emerald-800">
                    {prg.kode} · {prg.bidang}
                  </span>
                  <StatusTag
                    label={prg.jenis === 'pembinaan' ? 'Pembinaan Prestasi' : 'Ekstrakurikuler'}
                    tone={prg.jenis === 'pembinaan' ? 'emerald' : 'amber'}
                  />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{prg.nama}</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Pembina: <span className="font-medium">{pembinaMap.get(prg.pembinaId) || '-'}</span>{' '}
                  · Peserta:{' '}
                  <span className="font-mono tabular-nums font-medium">
                    {enrolled}/{prg.kuota}
                  </span>
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100/75">
                  <p className="text-[11px] font-semibold text-slate-500 mb-2">
                    Indikator Penilaian ({prg.indikatorPenilaian.length})
                  </p>
                  <div className="space-y-1">
                    {prg.indikatorPenilaian.map((ind) => (
                      <div
                        key={ind.id}
                        className="flex items-center justify-between text-xs text-slate-700"
                      >
                        <span className="truncate pr-2">{ind.nama}</span>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">
                          {ind.bobot}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100/75 text-xs">
                <span className={prg.statusAktif ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                  {prg.statusAktif ? 'Status: Aktif' : 'Status: Nonaktif'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...prg,
                        indikatorPenilaian: prg.indikatorPenilaian.map((i) => ({ ...i })),
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(prg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Program Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && data.programs.some((p) => p.id === editing.id)
            ? 'Edit Program & Indikator'
            : 'Tambah Program Baru'
        }
        maxWidth="max-w-3xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode</label>
                <input
                  required
                  value={editing.kode}
                  onChange={(e) => setEditing({ ...editing, kode: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Program
                </label>
                <input
                  required
                  value={editing.nama}
                  onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
                <select
                  value={editing.jenis}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      jenis: e.target.value === 'ekstrakurikuler' ? 'ekstrakurikuler' : 'pembinaan',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="pembinaan">Pembinaan Prestasi</option>
                  <option value="ekstrakurikuler">Ekstrakurikuler</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang</label>
                <input
                  required
                  value={editing.bidang}
                  onChange={(e) => setEditing({ ...editing, bidang: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kuota</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={editing.kuota}
                  onChange={(e) => setEditing({ ...editing, kuota: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pembina Penanggung Jawab
                </label>
                <select
                  value={editing.pembinaId}
                  onChange={(e) => setEditing({ ...editing, pembinaId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Pembina --</option>
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({p.bidangKeahlian})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.statusAktif}
                    onChange={(e) => setEditing({ ...editing, statusAktif: e.target.checked })}
                    className="rounded border-slate-300/75 text-emerald-700"
                  />
                  Program Aktif
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi &amp; Target Capaian
              </label>
              <textarea
                rows={2}
                value={editing.deskripsi}
                onChange={(e) => setEditing({ ...editing, deskripsi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            {/* Indikator Penilaian Builder */}
            <div className="border-t border-slate-200/75 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-800">
                    Indikator Penilaian Rapor
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Total bobot saat ini:{' '}
                    <span className="font-mono font-semibold">
                      {editing.indikatorPenilaian.reduce((sum, i) => sum + Number(i.bobot || 0), 0)}%
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addIndikator}
                  className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/75 rounded-lg hover:bg-emerald-100"
                >
                  + Indikator
                </button>
              </div>

              <div className="space-y-2">
                {editing.indikatorPenilaian.map((ind, idx) => (
                  <div
                    key={ind.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 bg-slate-50 border border-slate-200/75 rounded-lg"
                  >
                    <input
                      value={ind.nama}
                      onChange={(e) => {
                        const list = [...editing.indikatorPenilaian];
                        list[idx] = { ...ind, nama: e.target.value };
                        setEditing({ ...editing, indikatorPenilaian: list });
                      }}
                      placeholder="Nama indikator"
                      className="col-span-6 px-2.5 py-1.5 text-xs bg-white border border-slate-300/75 rounded"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={ind.bobot}
                      onChange={(e) => {
                        const list = [...editing.indikatorPenilaian];
                        list[idx] = { ...ind, bobot: Number(e.target.value) };
                        setEditing({ ...editing, indikatorPenilaian: list });
                      }}
                      className="col-span-2 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300/75 rounded"
                    />
                    <input
                      value={ind.deskripsiPanduan}
                      onChange={(e) => {
                        const list = [...editing.indikatorPenilaian];
                        list[idx] = { ...ind, deskripsiPanduan: e.target.value };
                        setEditing({ ...editing, indikatorPenilaian: list });
                      }}
                      placeholder="Panduan penilaian"
                      className="col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300/75 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const list = editing.indikatorPenilaian.filter((_, i) => i !== idx);
                        setEditing({ ...editing, indikatorPenilaian: list });
                      }}
                      className="col-span-1 p-1 text-rose-600 hover:bg-rose-50 rounded flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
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
                {busy ? 'Menyimpan...' : 'Simpan Program'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Program"
        message={`Hapus program ${deleteTarget?.nama}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteProgram(deleteTarget.id);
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

// ==================== 3. PEMBINA VIEW ====================
export function PembinaView({
  data,
  role,
  onSavePembina,
  onDeletePembina,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSavePembina: (pembina: Pembina) => Promise<void>;
  onDeletePembina: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Pembina | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Pembina | null>(null);
  const [busy, setBusy] = useState(false);

  const canManage = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';

  const openCreate = () => {
    setEditing({
      id: `pbn-${Date.now().toString(36)}`,
      nip: `ARTIC-${String(data.pembina.length + 1).padStart(3, '0')}`,
      nama: '',
      bidangKeahlian: '',
      peran: 'Pembina Ekstrakurikuler',
      noWa: '',
      pendidikan: '',
      statusAktif: true,
      programIds: [],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.nama.trim()) return;
    setBusy(true);
    try {
      await onSavePembina(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dewan Pembina &amp; Pelatih</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar ustadz/ustadzah pembina ekstrakurikuler, pelatih prestasi, dan koordinator inovasi.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Pembina
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">NIP / Kode</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Bidang Keahlian</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Program Diampu</th>
                <th className="py-3 px-4">Status</th>
                {canManage && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/75 text-sm">
              {data.pembina.map((p) => {
                const handledPrograms = data.programs.filter((pr) => pr.pembinaId === p.id);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {p.nip}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{p.nama}</div>
                      <div className="text-xs text-slate-500">
                        {p.pendidikan || '-'} {p.noWa ? `· WA ${p.noWa}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{p.bidangKeahlian}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800">{p.peran}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {handledPrograms.length > 0
                        ? handledPrograms.map((pr) => pr.nama).join(', ')
                        : '-'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag
                        label={p.statusAktif ? 'Aktif' : 'Nonaktif'}
                        tone={p.statusAktif ? 'emerald' : 'neutral'}
                      />
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditing({ ...p })}
                          className="p-1.5 text-slate-500 hover:text-emerald-800 rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {role === 'superadmin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && data.pembina.some((p) => p.id === editing.id)
            ? 'Edit Data Pembina'
            : 'Tambah Pembina Baru'
        }
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / Kode</label>
                <input
                  required
                  value={editing.nip}
                  onChange={(e) => setEditing({ ...editing, nip: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama</label>
                <input
                  required
                  value={editing.nama}
                  onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editing.peran}
                  onChange={(e) => setEditing({ ...editing, peran: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Pembina Ekstrakurikuler">Pembina Ekstrakurikuler</option>
                  <option value="Pelatih Prestasi">Pelatih Prestasi</option>
                  <option value="Koordinator Inovasi">Koordinator Inovasi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">No. WhatsApp</label>
                <input
                  value={editing.noWa}
                  onChange={(e) => setEditing({ ...editing, noWa: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bidang Keahlian
                </label>
                <input
                  value={editing.bidangKeahlian}
                  onChange={(e) => setEditing({ ...editing, bidangKeahlian: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pendidikan Terakhir
                </label>
                <input
                  value={editing.pendidikan}
                  onChange={(e) => setEditing({ ...editing, pendidikan: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.statusAktif}
                onChange={(e) => setEditing({ ...editing, statusAktif: e.target.checked })}
                className="rounded border-slate-300/75 text-emerald-700"
              />
              Status Pembina Aktif
            </label>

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
                {busy ? 'Menyimpan...' : 'Simpan Pembina'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Pembina"
        message={`Hapus data pembina ${deleteTarget?.nama}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeletePembina(deleteTarget.id);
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
