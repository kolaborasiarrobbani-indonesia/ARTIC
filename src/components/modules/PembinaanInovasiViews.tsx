import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCheck, FlaskConical, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  ArticDatabase,
  Inovasi,
  Jadwal,
  Kehadiran,
  KehadiranRecord,
  Perkembangan,
  UserRole,
} from '../../types/artic';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';
import { MediaGalleryStrip, MediaUploadField } from '../ui/MediaManager';
import { PresensiKeaktifanSection } from './PresensiKeaktifanSection';

// ==================== 1. INOVASI & KARYA VIEW ====================
export function InovasiView({
  data,
  role,
  onSaveInovasi,
  onDeleteInovasi,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveInovasi: (item: Inovasi) => Promise<void>;
  onDeleteInovasi: (id: string) => Promise<void>;
}) {
  const [tahapFilter, setTahapFilter] = useState<'Semua' | Inovasi['tahap']>('Semua');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Inovasi | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Inovasi | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p.nama])), [data.programs]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s.nama])), [data.santri]);

  const filtered = useMemo(() => {
    return data.inovasi.filter((item) => {
      if (tahapFilter !== 'Semua' && item.tahap !== tahapFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.judul.toLowerCase().includes(q) ||
          item.kodeKarya.toLowerCase().includes(q) ||
          item.kategori.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.inovasi, tahapFilter, search]);

  const openCreate = () => {
    setEditing({
      id: `inv-${Date.now().toString(36)}`,
      kodeKarya: `INV-ART-${String(data.inovasi.length + 1).padStart(2, '0')}`,
      judul: '',
      kategori: 'Teknologi Tepat Guna / IoT',
      deskripsi: '',
      programId: data.programs[0]?.id || '',
      pembinaId: data.pembina[0]?.id || '',
      santriIds: [],
      tahap: 'Ideasi',
      tahun: String(new Date().getFullYear()),
      dampakKarya: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.judul.trim()) return;
    setBusy(true);
    try {
      await onSaveInovasi(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const tahapTone = (t: Inovasi['tahap']) =>
    t === 'Kompetisi' ? 'emerald' : t === 'Implementasi' ? 'sky' : t === 'Prototipe' ? 'amber' : 'neutral';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Portofolio Inovasi &amp; Karya Santri</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {filtered.length} karya riset dan inovasi tercatat
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Karya Inovasi
        </button>
      </div>

      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, kode karya, atau kategori..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300/75 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'Ideasi', 'Prototipe', 'Implementasi', 'Kompetisi'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTahapFilter(t)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                tahapFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Karya Inovasi"
          description="Dokumentasikan proyek riset terapan, prototipe IoT, atau media kreatif santri di sini."
          actionLabel="Tambah Karya Inovasi"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono font-semibold text-emerald-800">
                    {item.kodeKarya} · {item.tahun}
                  </span>
                  <StatusTag label={item.tahap} tone={tahapTone(item.tahap)} />
                </div>
                <h3 className="text-base font-semibold text-slate-900 leading-snug mb-1.5">
                  {item.judul}
                </h3>
                <p className="text-xs text-slate-500 mb-2">
                  {item.kategori} · {programMap.get(item.programId) || '-'}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {item.deskripsi}
                </p>
                {item.dampakKarya && (
                  <p className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-100/75 rounded-lg p-2.5 mt-3">
                    Dampak: {item.dampakKarya}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100/75 space-y-2">
                <div className="text-xs text-slate-500">
                  <span className="font-medium text-slate-700">Tim Santri:</span>{' '}
                  {item.santriIds.length > 0
                    ? item.santriIds.map((sid) => santriMap.get(sid) || sid).join(', ')
                    : '-'}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 truncate">
                    Pembina: {pembinaMap.get(item.pembinaId) || '-'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing({ ...item, santriIds: [...item.santriIds] })}
                      className="p-1.5 text-slate-500 hover:text-emerald-800 hover:bg-slate-100 rounded-lg"
                      title="Edit Inovasi"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                        title="Hapus Inovasi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={
          editing && data.inovasi.some((i) => i.id === editing.id)
            ? 'Edit Karya Inovasi'
            : 'Tambah Karya Inovasi Baru'
        }
        maxWidth="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Karya</label>
                <input
                  required
                  value={editing.kodeKarya}
                  onChange={(e) => setEditing({ ...editing, kodeKarya: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Karya / Inovasi
                </label>
                <input
                  required
                  value={editing.judul}
                  onChange={(e) => setEditing({ ...editing, judul: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                <input
                  required
                  value={editing.kategori}
                  onChange={(e) => setEditing({ ...editing, kategori: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tahap</label>
                <select
                  value={editing.tahap}
                  onChange={(e) =>
                    setEditing({ ...editing, tahap: e.target.value as Inovasi['tahap'] })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Ideasi">Ideasi</option>
                  <option value="Prototipe">Prototipe</option>
                  <option value="Implementasi">Implementasi</option>
                  <option value="Kompetisi">Kompetisi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun</label>
                <input
                  required
                  value={editing.tahun}
                  onChange={(e) => setEditing({ ...editing, tahun: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program Terkait
                </label>
                <select
                  value={editing.programId}
                  onChange={(e) => setEditing({ ...editing, programId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Program --</option>
                  {data.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kode} · {p.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pembina</label>
                <select
                  value={editing.pembinaId}
                  onChange={(e) => setEditing({ ...editing, pembinaId: e.target.value })}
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
                Deskripsi Karya
              </label>
              <textarea
                rows={3}
                value={editing.deskripsi}
                onChange={(e) => setEditing({ ...editing, deskripsi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dampak &amp; Manfaat Karya
              </label>
              <input
                value={editing.dampakKarya}
                onChange={(e) => setEditing({ ...editing, dampakKarya: e.target.value })}
                placeholder="Contoh: Menghemat penggunaan air wudhu pondok hingga 35%"
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Anggota Tim Santri ({editing.santriIds.length} dipilih)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-3 border border-slate-200/75 rounded-lg bg-slate-50">
                {data.santri.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editing.santriIds.includes(s.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...editing.santriIds, s.id]
                          : editing.santriIds.filter((id) => id !== s.id);
                        setEditing({ ...editing, santriIds: next });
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
                {busy ? 'Menyimpan...' : 'Simpan Karya'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Karya Inovasi"
        message={`Hapus karya "${deleteTarget?.judul}" dari portofolio inovasi?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteInovasi(deleteTarget.id);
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

// ==================== 2. JADWAL MINGGUAN VIEW ====================
const HARI_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'];

export function JadwalView({
  data,
  role,
  onSaveJadwal,
  onDeleteJadwal,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveJadwal: (item: Jadwal) => Promise<void>;
  onDeleteJadwal: (id: string) => Promise<void>;
}) {
  const [hariFilter, setHariFilter] = useState('Semua');
  const [editing, setEditing] = useState<Jadwal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Jadwal | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);

  const sortedJadwal = useMemo(() => {
    return data.jadwal
      .filter((j) => (hariFilter === 'Semua' ? true : j.hari === hariFilter))
      .sort((a, b) => {
        const ha = HARI_ORDER.indexOf(a.hari);
        const hb = HARI_ORDER.indexOf(b.hari);
        if (ha !== hb) return (ha === -1 ? 99 : ha) - (hb === -1 ? 99 : hb);
        return a.jamMulai.localeCompare(b.jamMulai);
      });
  }, [data.jadwal, hariFilter]);

  const openCreate = () => {
    const firstProg = data.programs[0];
    setEditing({
      id: `jdw-${Date.now().toString(36)}`,
      programId: firstProg?.id || '',
      pembinaId: firstProg?.pembinaId || data.pembina[0]?.id || '',
      hari: 'Senin',
      jamMulai: '15:30',
      jamSelesai: '17:00',
      lokasi: 'Aula Utama Pondok',
      fokusMateri: '',
      frekuensi: 'Mingguan',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.programId) return;
    setBusy(true);
    try {
      await onSaveJadwal(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Jadwal Pembinaan Mingguan</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Penjadwalan rutin ekstrakurikuler, kelas olimpiade, dan karantina lomba santri.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Jadwal
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {['Semua', ...HARI_ORDER].map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => setHariFilter(h)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              hariFilter === h ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {h}
          </button>
        ))}
      </div>

      {sortedJadwal.length === 0 ? (
        <EmptyState
          title="Belum Ada Jadwal Terdaftar"
          description="Tambahkan jadwal latihan mingguan untuk masing-masing program pembinaan atau ekstrakurikuler."
          actionLabel="Tambah Jadwal"
          onAction={openCreate}
        />
      ) : (
        <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Hari &amp; Jam</th>
                  <th className="py-3 px-4">Program</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4">Pembina</th>
                  <th className="py-3 px-4">Fokus Materi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {sortedJadwal.map((j) => {
                  const prog = programMap.get(j.programId);
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{j.hari}</div>
                        <div className="text-xs font-mono tabular-nums text-slate-500">
                          {j.jamMulai} – {j.jamSelesai} · {j.frekuensi}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{prog?.nama || j.programId}</div>
                        {prog && (
                          <div className="text-xs text-slate-500">
                            {prog.kode} · {prog.bidang}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{j.lokasi}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {pembinaMap.get(j.pembinaId) || '-'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {j.fokusMateri || '-'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditing({ ...j })}
                          className="p-1.5 text-slate-500 hover:text-emerald-800 rounded-lg"
                          title="Edit Jadwal"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(j)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                            title="Hapus Jadwal"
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
          editing && data.jadwal.some((j) => j.id === editing.id)
            ? 'Edit Jadwal Pembinaan'
            : 'Tambah Jadwal Baru'
        }
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <select
                  required
                  value={editing.programId}
                  onChange={(e) => {
                    const prg = programMap.get(e.target.value);
                    setEditing({
                      ...editing,
                      programId: e.target.value,
                      pembinaId: prg?.pembinaId || editing.pembinaId,
                    });
                  }}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hari</label>
                <select
                  value={editing.hari}
                  onChange={(e) => setEditing({ ...editing, hari: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  {HARI_ORDER.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Frekuensi</label>
                <input
                  value={editing.frekuensi}
                  onChange={(e) => setEditing({ ...editing, frekuensi: e.target.value })}
                  placeholder="Mingguan / 2x Pekanan"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jam Mulai
                </label>
                <input
                  required
                  type="time"
                  value={editing.jamMulai}
                  onChange={(e) => setEditing({ ...editing, jamMulai: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jam Selesai
                </label>
                <input
                  required
                  type="time"
                  value={editing.jamSelesai}
                  onChange={(e) => setEditing({ ...editing, jamSelesai: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi</label>
                <input
                  required
                  value={editing.lokasi}
                  onChange={(e) => setEditing({ ...editing, lokasi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pembina</label>
                <select
                  value={editing.pembinaId}
                  onChange={(e) => setEditing({ ...editing, pembinaId: e.target.value })}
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
                Fokus Materi
              </label>
              <textarea
                rows={2}
                value={editing.fokusMateri}
                onChange={(e) => setEditing({ ...editing, fokusMateri: e.target.value })}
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
                {busy ? 'Menyimpan...' : 'Simpan Jadwal'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal"
        message={`Hapus jadwal ${programMap.get(deleteTarget?.programId || '')?.nama || ''} pada hari ${deleteTarget?.hari}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteJadwal(deleteTarget.id);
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

// ==================== 3. PRESENSI & KEAKTIFAN PESERTA DIDIK VIEW ====================
export function KehadiranView({
  data,
  role,
  onSaveKehadiran,
  onDeleteKehadiran,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSaveKehadiran: (item: Kehadiran) => Promise<void>;
  onDeleteKehadiran: (id: string) => Promise<void>;
}) {
  const [activeView, setActiveView] = useState<'keaktifan' | 'sesi'>('keaktifan');
  const [jenisFilter, setJenisFilter] = useState<'semua' | 'ekstrakurikuler' | 'pembinaan'>('semua');
  const [programFilter, setProgramFilter] = useState('Semua');
  const [editing, setEditing] = useState<Kehadiran | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Kehadiran | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);

  const buildRecordsForProgram = (programId: string, existing?: KehadiranRecord[]): KehadiranRecord[] => {
    const enrolled = data.santri.filter((s) => s.programIds.includes(programId));
    const existingMap = new Map((existing || []).map((r) => [r.santriId, r]));
    return enrolled.map((s) => existingMap.get(s.id) || { santriId: s.id, status: 'Hadir' });
  };

  const openCreate = (defaultProgramId?: string) => {
    const defaultProg =
      (defaultProgramId ? programMap.get(defaultProgramId) : undefined) || data.programs[0];
    const pid = defaultProg?.id || '';
    setEditing({
      id: `khr-${Date.now().toString(36)}`,
      tanggal: new Date().toISOString().slice(0, 10),
      programId: pid,
      pembinaId: defaultProg?.pembinaId || data.pembina[0]?.id || '',
      materiPertemuan: '',
      records: pid ? buildRecordsForProgram(pid) : [],
      mediaDokumentasi: [],
    });
  };

  const availableSessionPrograms = useMemo(
    () =>
      data.programs.filter((p) =>
        jenisFilter === 'semua' ? true : p.jenis === jenisFilter
      ),
    [data.programs, jenisFilter]
  );

  const filtered = useMemo(() => {
    return [...data.kehadiran]
      .filter((k) => {
        const prog = programMap.get(k.programId);
        if (jenisFilter !== 'semua' && prog?.jenis !== jenisFilter) return false;
        if (programFilter !== 'Semua' && k.programId !== programFilter) return false;
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.kehadiran, jenisFilter, programFilter, programMap]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.programId) return;
    setBusy(true);
    try {
      const cleanedRecords = editing.records.map((rec) => {
        const note = rec.keterangan?.trim();
        return note
          ? { santriId: rec.santriId, status: rec.status, keterangan: note }
          : { santriId: rec.santriId, status: rec.status };
      });
      await onSaveKehadiran({ ...editing, records: cleanedRecords });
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
            Presensi &amp; Tingkat Keaktifan Peserta Didik
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pantau catatan presensi dan tingkat keaktifan santri per ekstrakurikuler atau program pembinaan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Presensi Sesi
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/80 border border-slate-200/75 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveView('keaktifan')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeView === 'keaktifan'
              ? 'bg-white text-emerald-900 shadow-xs border border-slate-200/75'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Catatan Keaktifan Santri
        </button>
        <button
          type="button"
          onClick={() => setActiveView('sesi')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeView === 'sesi'
              ? 'bg-white text-emerald-900 shadow-xs border border-slate-200/75'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Jurnal &amp; Input Sesi ({data.kehadiran.length})
        </button>
      </div>

      {activeView === 'keaktifan' ? (
        <PresensiKeaktifanSection data={data} onOpenNewSession={openCreate} />
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100/80 border border-slate-200/75 rounded-lg">
                {(
                  [
                    { id: 'semua', label: 'Semua Jenis' },
                    { id: 'pembinaan', label: 'Program Pembinaan' },
                    { id: 'ekstrakurikuler', label: 'Ekstrakurikuler' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setJenisFilter(item.id);
                      if (programFilter !== 'Semua') {
                        const stillMatches = data.programs.some(
                          (p) => p.id === programFilter && (item.id === 'semua' || p.jenis === item.id)
                        );
                        if (!stillMatches) setProgramFilter('Semua');
                      }
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      jenisFilter === item.id
                        ? 'bg-white text-emerald-900 shadow-xs border border-slate-200/75'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <select
                value={programFilter}
                onChange={(e) => setProgramFilter(e.target.value)}
                className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white max-w-sm"
              >
                <option value="Semua">Semua Program ({availableSessionPrograms.length})</option>
                {availableSessionPrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.kode} · {p.nama} ({p.jenis === 'ekstrakurikuler' ? 'Ekskul' : 'Pembinaan'})
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Total {filtered.length} sesi ditampilkan
            </span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum Ada Catatan Presensi"
              description="Mulai catat kehadiran santri pada pertemuan pembinaan atau ekstrakurikuler."
              actionLabel="Catat Presensi Sesi"
              onAction={() => openCreate(programFilter !== 'Semua' ? programFilter : undefined)}
            />
          ) : (
            <div className="space-y-4">
              {filtered.map((k) => {
                const prog = programMap.get(k.programId);
                const hadir = k.records.filter((r) => r.status === 'Hadir').length;
                const izin = k.records.filter((r) => r.status === 'Izin').length;
                const sakit = k.records.filter((r) => r.status === 'Sakit').length;
                const alpha = k.records.filter((r) => r.status === 'Alpha').length;
                const catatanCount = k.records.filter((r) => Boolean(r.keterangan?.trim())).length;
                return (
                  <div
                    key={k.id}
                    className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-emerald-800">{k.tanggal}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">
                          {prog?.nama || k.programId}
                        </span>
                        {prog && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {prog.jenis === 'ekstrakurikuler'
                                ? 'Ekstrakurikuler'
                                : 'Program Pembinaan'}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>Pembina: {pembinaMap.get(k.pembinaId) || '-'}</span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {k.materiPertemuan || 'Pertemuan Rutin'}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums pt-1">
                        <span className="text-emerald-800 font-semibold">{hadir} Hadir</span>
                        <span className="text-amber-700">{izin} Izin</span>
                        <span className="text-sky-700">{sakit} Sakit</span>
                        <span className="text-rose-700">{alpha} Alpha</span>
                        <span className="text-slate-400">({k.records.length} peserta)</span>
                        {catatanCount > 0 && (
                          <span className="text-slate-600 font-sans">
                            · {catatanCount} catatan santri
                          </span>
                        )}
                      </div>
                      <MediaGalleryStrip attachments={k.mediaDokumentasi} compact />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...k,
                            records: buildRecordsForProgram(k.programId, k.records),
                            mediaDokumentasi: [...(k.mediaDokumentasi || [])],
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200/75 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Kelola Presensi
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(k)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Catatan Presensi Pertemuan"
        maxWidth="max-w-3xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <select
                  required
                  value={editing.programId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const prg = programMap.get(pid);
                    setEditing({
                      ...editing,
                      programId: pid,
                      pembinaId: prg?.pembinaId || editing.pembinaId,
                      records: buildRecordsForProgram(pid),
                    });
                  }}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pembina</label>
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
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Materi / Agenda Pertemuan
              </label>
              <input
                required
                value={editing.materiPertemuan}
                onChange={(e) => setEditing({ ...editing, materiPertemuan: e.target.value })}
                placeholder="Contoh: Pembahasan soal OSN tingkat kabupaten"
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>

            <div className="border border-slate-200/75 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/75 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Daftar Santri Terdaftar ({editing.records.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      records: editing.records.map((r) => ({ ...r, status: 'Hadir' })),
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Tandai Hadir Semua
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100/75">
                {editing.records.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">
                    Belum ada santri yang dipetakan ke program ini.
                  </p>
                ) : (
                  editing.records.map((rec, idx) => {
                    const s = santriMap.get(rec.santriId);
                    return (
                      <div
                        key={rec.santriId}
                        className="px-4 py-2.5 flex flex-col gap-2 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="font-medium text-slate-900">
                              {s?.nama || rec.santriId}
                            </span>
                            {s && <span className="text-slate-400 ml-2">{s.kelas}</span>}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {(['Hadir', 'Izin', 'Sakit', 'Alpha'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  const next = [...editing.records];
                                  next[idx] = { ...rec, status: st };
                                  setEditing({ ...editing, records: next });
                                }}
                                className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                                  rec.status === st
                                    ? st === 'Hadir'
                                      ? 'bg-emerald-800 text-white border-emerald-800'
                                      : st === 'Alpha'
                                        ? 'bg-rose-700 text-white border-rose-700'
                                        : st === 'Sakit'
                                          ? 'bg-sky-700 text-white border-sky-700'
                                          : 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-white text-slate-600 border-slate-200/75 hover:bg-slate-50'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="text"
                          maxLength={200}
                          value={rec.keterangan || ''}
                          onChange={(e) => {
                            const next = [...editing.records];
                            next[idx] = { ...rec, keterangan: e.target.value };
                            setEditing({ ...editing, records: next });
                          }}
                          placeholder="Catatan keaktifan / keterangan alasan (opsional)"
                          className="w-full px-2.5 py-1.5 text-[11px] text-slate-700 bg-slate-50/70 border border-slate-200/75 rounded-md focus:bg-white focus:outline-none focus:border-emerald-700/60"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <MediaUploadField
              label="Foto Kegiatan, Video & Dokumen Pertemuan"
              helperText="Unggah foto dokumentasi latihan, video sesi pembinaan, atau modul/dokumen materi pertemuan."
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
                {busy ? 'Menyimpan...' : 'Simpan Presensi'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Presensi"
        message={`Hapus catatan presensi tanggal ${deleteTarget?.tanggal} (${deleteTarget?.materiPertemuan})?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteKehadiran(deleteTarget.id);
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

// ==================== 4. CATATAN COACHING & PERKEMBANGAN VIEW ====================
export function PerkembanganView({
  data,
  role,
  onSavePerkembangan,
  onDeletePerkembangan,
}: {
  data: ArticDatabase;
  role: UserRole;
  onSavePerkembangan: (item: Perkembangan) => Promise<void>;
  onDeletePerkembangan: (id: string) => Promise<void>;
}) {
  const [programFilter, setProgramFilter] = useState('Semua');
  const [editing, setEditing] = useState<Perkembangan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Perkembangan | null>(null);
  const [busy, setBusy] = useState(false);

  const canDelete = role === 'superadmin' || role === 'pimpinan' || role === 'direktur';
  const santriMap = useMemo(() => new Map(data.santri.map((s) => [s.id, s])), [data.santri]);
  const programMap = useMemo(() => new Map(data.programs.map((p) => [p.id, p])), [data.programs]);
  const pembinaMap = useMemo(() => new Map(data.pembina.map((p) => [p.id, p.nama])), [data.pembina]);

  const filtered = useMemo(() => {
    return [...data.perkembangan]
      .filter((p) => (programFilter === 'Semua' ? true : p.programId === programFilter))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.perkembangan, programFilter]);

  const openCreate = () => {
    setEditing({
      id: `pkb-${Date.now().toString(36)}`,
      tanggal: new Date().toISOString().slice(0, 10),
      santriId: data.santri[0]?.id || '',
      programId: data.programs[0]?.id || '',
      pembinaId: data.pembina[0]?.id || '',
      aspekDiamati: '',
      levelCapaian: 'Berkembang Sesuai Target',
      catatan: '',
      tindakLanjut: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.santriId || !editing.aspekDiamati.trim()) return;
    setBusy(true);
    try {
      await onSavePerkembangan(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Catatan Coaching &amp; Perkembangan</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Observasi kualitatif perkembangan kompetensi, sikap latihan, dan rencana tindak lanjut santri.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Catatan Coaching
        </button>
      </div>

      <div className="bg-white border border-slate-200/75 rounded-xl p-4 flex items-center justify-between gap-4">
        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300/75 rounded-lg bg-white max-w-sm"
        >
          <option value="Semua">Semua Program</option>
          {data.programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.kode} · {p.nama}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          {filtered.length} catatan tercatat
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Catatan Coaching"
          description="Catat perkembangan spesifik santri untuk bahan evaluasi dan komunikasi dengan wali santri."
          actionLabel="Tambah Catatan Coaching"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const s = santriMap.get(item.santriId);
            const prg = programMap.get(item.programId);
            const tone =
              item.levelCapaian.toLowerCase().includes('sangat') ||
              item.levelCapaian.toLowerCase().includes('istimewa')
                ? 'emerald'
                : item.levelCapaian.toLowerCase().includes('perlu')
                  ? 'amber'
                  : 'sky';
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200/75 rounded-xl p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="text-xs font-mono text-slate-400">{item.tanggal}</span>
                      <h3 className="text-base font-semibold text-slate-900">
                        {s?.nama || item.santriId}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {prg?.nama || item.programId} · {item.aspekDiamati}
                      </p>
                    </div>
                    <StatusTag label={item.levelCapaian} tone={tone} />
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed mt-2">{item.catatan}</p>
                  {item.tindakLanjut && (
                    <p className="text-xs text-slate-600 mt-2 pt-2 border-t border-slate-100/75">
                      <span className="font-semibold text-slate-700">Tindak Lanjut:</span>{' '}
                      {item.tindakLanjut}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100/75 text-xs text-slate-500">
                  <span>Pembina: {pembinaMap.get(item.pembinaId) || '-'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing({ ...item })}
                      className="p-1.5 text-slate-500 hover:text-emerald-800 rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
          editing && data.perkembangan.some((p) => p.id === editing.id)
            ? 'Edit Catatan Coaching'
            : 'Tambah Catatan Coaching'
        }
        maxWidth="max-w-xl"
      >
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pembina</label>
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
                  Aspek Diamati
                </label>
                <input
                  required
                  value={editing.aspekDiamati}
                  onChange={(e) => setEditing({ ...editing, aspekDiamati: e.target.value })}
                  placeholder="Contoh: Ketelitian analisis soal"
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Level Capaian
                </label>
                <select
                  value={editing.levelCapaian}
                  onChange={(e) => setEditing({ ...editing, levelCapaian: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
                >
                  <option value="Sangat Berkembang">Sangat Berkembang</option>
                  <option value="Berkembang Sesuai Target">Berkembang Sesuai Target</option>
                  <option value="Cukup Konsisten">Cukup Konsisten</option>
                  <option value="Perlu Pendampingan">Perlu Pendampingan</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Observasi
              </label>
              <textarea
                rows={3}
                required
                value={editing.catatan}
                onChange={(e) => setEditing({ ...editing, catatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rencana Tindak Lanjut
              </label>
              <input
                value={editing.tindakLanjut}
                onChange={(e) => setEditing({ ...editing, tindakLanjut: e.target.value })}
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
                {busy ? 'Menyimpan...' : 'Simpan Catatan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Coaching"
        message={`Hapus catatan perkembangan untuk ${santriMap.get(deleteTarget?.santriId || '')?.nama || 'santri ini'}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeletePerkembangan(deleteTarget.id);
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
