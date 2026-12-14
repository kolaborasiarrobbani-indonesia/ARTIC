import React, { useMemo, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type {
  ArticDatabase,
  InstitutionSettings,
  RiwayatWa,
  StaffInvite,
  StaffUser,
  UserLoginAccount,
  UserRole,
} from '../../types/artic';
import { normalizeArticDatabase } from '../../lib/defaultData';
import { normalizeInviteId } from '../../lib/articService';
import { buildWhatsappMessage, normalizeWaPhone } from '../../lib/raporGenerator';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';

// ==================== 1. LAPORAN WHATSAPP WALI SANTRI ====================
export function WhatsappView({
  data,
  onSaveRiwayatWa,
}: {
  data: ArticDatabase;
  onSaveRiwayatWa: (item: RiwayatWa) => Promise<void>;
}) {
  const [selectedSantriId, setSelectedSantriId] = useState(data.santri[0]?.id || '');
  const [periode, setPeriode] = useState<'Mingguan' | 'Rapor Semester'>('Mingguan');
  const [customSummary, setCustomSummary] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const selectedSantri = useMemo(
    () => data.santri.find((s) => s.id === selectedSantriId) || data.santri[0],
    [data.santri, selectedSantriId]
  );

  const autoBodySummary = useMemo(() => {
    if (!selectedSantri) return '';
    const programNames = selectedSantri.programIds
      .map((pid) => data.programs.find((p) => p.id === pid)?.nama || pid)
      .join(', ');
    const latestCoaching = data.perkembangan
      .filter((p) => p.santriId === selectedSantri.id)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0];
    const latestRapor = data.penilaian.filter((n) => n.santriId === selectedSantri.id);
    const lines: string[] = [];
    lines.push(`• Program diikuti: ${programNames || 'Belum dipetakan'}`);
    if (periode === 'Rapor Semester' && latestRapor.length > 0) {
      for (const r of latestRapor) {
        const prgName = data.programs.find((p) => p.id === r.programId)?.nama || r.programId;
        lines.push(`• ${prgName}: Nilai ${r.nilaiAkhir} (${r.predikat}) — ${r.deskripsiFinal}`);
      }
    } else if (latestCoaching) {
      lines.push(
        `• Observasi terbaru (${latestCoaching.tanggal}): ${latestCoaching.levelCapaian} — ${latestCoaching.catatan}`
      );
    } else {
      lines.push(`• Keaktifan: Ananda aktif mengikuti kegiatan pembinaan ARTIC secara tertib.`);
    }
    return lines.join('\n');
  }, [selectedSantri, data.programs, data.perkembangan, data.penilaian, periode]);

  const previewText = useMemo(() => {
    if (!selectedSantri) return '';
    return buildWhatsappMessage({
      santri: selectedSantri,
      periode,
      templateHeader:
        periode === 'Mingguan'
          ? data.settings.templateWaMingguan
          : data.settings.templateWaRapor,
      bodySummary: customSummary.trim() || autoBodySummary,
      pesantrenName: data.settings.namaPesantren,
      semester: data.settings.semesterAktif,
      tahunAjaran: data.settings.tahunAjaranAktif,
    });
  }, [selectedSantri, periode, customSummary, autoBodySummary, data.settings]);

  const waDigits = selectedSantri ? normalizeWaPhone(selectedSantri.noWaWali) : '';
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(previewText)}`
    : '';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogSend = async () => {
    if (!selectedSantri) return;
    setBusy(true);
    try {
      await onSaveRiwayatWa({
        id: `wa-${Date.now().toString(36)}`,
        tanggalKirim: new Date().toISOString().slice(0, 10),
        santriId: selectedSantri.id,
        namaWali: selectedSantri.namaWali || `Wali ${selectedSantri.nama}`,
        noWaWali: selectedSantri.noWaWali || '-',
        periodeLaporan: `${periode} ${data.settings.semesterAktif} ${data.settings.tahunAjaranAktif}`,
        ringkasanPesan: previewText.slice(0, 1400),
        statusKirim: waDigits ? 'Terkirim via WhatsApp' : 'Disalin / Dicatat Manual',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Laporan WhatsApp Wali Santri</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Susun ringkasan perkembangan mingguan atau rapor semester otomatis dan catat riwayat komunikasi.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Builder */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Santri</label>
            <select
              value={selectedSantriId}
              onChange={(e) => {
                setSelectedSantriId(e.target.value);
                setCustomSummary('');
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {data.santri.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.kelas})
                </option>
              ))}
            </select>
          </div>

          {selectedSantri && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div>
                <span className="text-slate-500">Wali Santri:</span>{' '}
                <span className="font-semibold text-slate-900">
                  {selectedSantri.namaWali || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Nomor WhatsApp:</span>{' '}
                <span className="font-mono font-semibold text-emerald-800">
                  {selectedSantri.noWaWali || 'Belum terisi'}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Periode Laporan
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Mingguan', 'Rapor Semester'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriode(p)}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                    periode === p
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tambahan / Penyesuaian Ringkasan (opsional)
            </label>
            <textarea
              rows={4}
              value={customSummary}
              onChange={(e) => setCustomSummary(e.target.value)}
              placeholder={autoBodySummary}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Preview & Actions */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Pratinjau Pesan WhatsApp</h3>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Teks
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 leading-relaxed max-h-80 overflow-y-auto">
              {previewText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleLogSend}
              disabled={busy || !selectedSantri}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {busy ? 'Mencatat...' : 'Catat ke Riwayat Pengiriman'}
            </button>

            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void handleLogSend();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Kirim via WhatsApp
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="text-xs text-amber-700 font-medium">
                Nomor WA wali belum tersedia pada data santri.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Riwayat Pengiriman Laporan</h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {data.riwayatWa.length} catatan
          </span>
        </div>
        {data.riwayatWa.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada riwayat pengiriman laporan WhatsApp tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Santri &amp; Wali</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...data.riwayatWa]
                  .sort((a, b) => b.tanggalKirim.localeCompare(a.tanggalKirim))
                  .map((w) => {
                    const s = data.santri.find((x) => x.id === w.santriId);
                    return (
                      <tr key={w.id}>
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {w.tanggalKirim}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900">
                            {s?.nama || w.santriId}
                          </span>
                          <span className="text-slate-500 ml-2">
                            · Wali: {w.namaWali} ({w.noWaWali})
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{w.periodeLaporan}</td>
                        <td className="py-3 px-4">
                          <StatusTag label={w.statusKirim} tone="emerald" />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== 2. AKUN & AKSES RBAC VIEW ====================
function getRoleBadgeMeta(role: UserRole): {
  label: string;
  tone: 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral';
} {
  switch (role) {
    case 'superadmin':
      return { label: 'Superadmin', tone: 'emerald' };
    case 'pimpinan':
      return { label: 'Pimpinan Pondok', tone: 'sky' };
    case 'direktur':
      return { label: 'Direktur ARTIC', tone: 'sky' };
    default:
      return { label: 'Pembina', tone: 'amber' };
  }
}

export function AccountsView({
  staffUser,
  staffUsers,
  staffInvites,
  userLoginAccounts,
  showTempCredentials,
  data,
  onSaveInvite,
  onDeleteInvite,
  onUpdateStaffUser,
  onSyncOfficialInvites,
  onToggleTempCredentials,
  onSaveUserLoginAccount,
  onDeleteUserLoginAccount,
}: {
  staffUser: StaffUser;
  staffUsers: StaffUser[];
  staffInvites: StaffInvite[];
  userLoginAccounts: UserLoginAccount[];
  showTempCredentials: boolean;
  data: ArticDatabase;
  onSaveInvite: (invite: Omit<StaffInvite, 'id'>) => Promise<void>;
  onDeleteInvite: (id: string) => Promise<void>;
  onUpdateStaffUser: (user: StaffUser) => Promise<void>;
  onSyncOfficialInvites?: () => Promise<void>;
  onToggleTempCredentials: (visible: boolean) => Promise<void>;
  onSaveUserLoginAccount: (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    password?: string;
  }) => Promise<void>;
  onDeleteUserLoginAccount: (id: string) => Promise<void>;
}) {
  const [editingInvite, setEditingInvite] = useState<Omit<StaffInvite, 'id'> | null>(null);
  const [editingOriginalId, setEditingOriginalId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffInvite | null>(null);

  const [editingLoginUser, setEditingLoginUser] = useState<{
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    password: string;
  } | null>(null);
  const [deleteLoginTarget, setDeleteLoginTarget] = useState<UserLoginAccount | null>(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  const [busy, setBusy] = useState(false);
  const [syncingOfficial, setSyncingOfficial] = useState(false);

  const isSuperadmin = staffUser.role === 'superadmin';

  const openCreateInvite = () => {
    setEditingOriginalId(null);
    setEditingInvite({
      email: '',
      nama: '',
      role: 'pembina',
      jabatan: 'Pembina Ekstrakurikuler',
      pembinaId: '',
      aktif: true,
    });
  };

  const openCreateLoginUser = () => {
    setEditingLoginUser({
      username: '',
      nama: '',
      role: 'pembina',
      jabatan: 'Pembina Ekstrakurikuler',
      pembinaId: '',
      aktif: true,
      password: '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvite || !editingInvite.email.trim() || !editingInvite.nama.trim()) return;
    setBusy(true);
    try {
      const cleanedEmail = editingInvite.email.trim().toLowerCase();
      const nextId = normalizeInviteId(cleanedEmail);
      await onSaveInvite({ ...editingInvite, email: cleanedEmail });
      if (editingOriginalId && editingOriginalId !== nextId) {
        await onDeleteInvite(editingOriginalId);
      }
      setEditingInvite(null);
      setEditingOriginalId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLoginUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoginUser || !editingLoginUser.username.trim() || !editingLoginUser.nama.trim()) {
      return;
    }
    setBusy(true);
    try {
      await onSaveUserLoginAccount({
        ...(editingLoginUser.id ? { id: editingLoginUser.id } : {}),
        username: editingLoginUser.username.trim().toLowerCase(),
        nama: editingLoginUser.nama.trim(),
        role: editingLoginUser.role,
        jabatan: editingLoginUser.jabatan.trim(),
        pembinaId: editingLoginUser.pembinaId || undefined,
        aktif: editingLoginUser.aktif,
        ...(editingLoginUser.password.trim() ? { password: editingLoginUser.password.trim() } : {}),
      });
      setEditingLoginUser(null);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleVisibility = async () => {
    setTogglingVisibility(true);
    try {
      await onToggleTempCredentials(!showTempCredentials);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const handleSyncOfficial = async () => {
    if (!onSyncOfficialInvites) return;
    setSyncingOfficial(true);
    try {
      await onSyncOfficialInvites();
    } finally {
      setSyncingOfficial(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manajemen Akun &amp; Hak Akses</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola akun Login User (username &amp; password) dan undangan Google untuk Superadmin,
            Pimpinan Pondok, Direktur ARTIC, dan Para Pembina.
          </p>
        </div>
        {isSuperadmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCreateLoginUser}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" />
              Tambah Akun User
            </button>
            {onSyncOfficialInvites && (
              <button
                type="button"
                onClick={handleSyncOfficial}
                disabled={syncingOfficial}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${syncingOfficial ? 'animate-spin' : ''}`} />
                {syncingOfficial ? 'Menyinkronkan...' : 'Sinkronkan Akun Google'}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateInvite}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Undang Email Google
            </button>
          </div>
        )}
      </div>

      {/* Superadmin Visibility Toggle for Temporary Login Credentials */}
      <div
        className={`border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          showTempCredentials
            ? 'bg-sky-50/70 border-sky-200/70'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-start gap-3">
          <KeyRound
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              showTempCredentials ? 'text-[#0b2f63]' : 'text-slate-500'
            }`}
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Tampilan Username &amp; Password Sementara di Halaman Login
              </h3>
              <StatusTag
                label={showTempCredentials ? 'Sedang Ditampilkan' : 'Disembunyikan'}
                tone={showTempCredentials ? 'amber' : 'emerald'}
              />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {showTempCredentials
                ? 'Saat ini daftar username dan password sementara masih diperlihatkan di halaman utama (Login) agar pimpinan, direktur, dan pembina dapat langsung masuk. Sembunyikan kapan saja setelah semua akun aktif.'
                : 'Daftar username dan password sementara saat ini disembunyikan dari halaman utama (Login). Pengguna masuk menggunakan username & password masing-masing atau Akun Google.'}
            </p>
          </div>
        </div>

        {isSuperadmin && (
          <button
            type="button"
            disabled={togglingVisibility}
            onClick={handleToggleVisibility}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              showTempCredentials
                ? 'bg-amber-700 hover:bg-amber-800 text-white'
                : 'bg-[#0b2f63] hover:bg-[#08244d] text-white'
            }`}
          >
            {showTempCredentials ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                {togglingVisibility ? 'Menyimpan...' : 'Sembunyikan di Halaman Login'}
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                {togglingVisibility ? 'Menyimpan...' : 'Tampilkan Lagi Sementara'}
              </>
            )}
          </button>
        )}
      </div>

      {/* Login User Accounts (Username & Password) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Akun Login User (Username &amp; Password)
            </h3>
            <p className="text-xs text-slate-500">
              Akun untuk tombol <strong>Login User</strong> di halaman utama bagi Superadmin,
              Pimpinan Pondok, Direktur ARTIC, dan Para Pembina.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {userLoginAccounts.length} akun
          </span>
        </div>

        {userLoginAccounts.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Data akun Login User akan muncul ketika terhubung dengan server aplikasi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama &amp; Jabatan</th>
                  <th className="py-3 px-4">Username</th>
                  {isSuperadmin && showTempCredentials && (
                    <th className="py-3 px-4">Password Sementara</th>
                  )}
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Status</th>
                  {isSuperadmin && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {userLoginAccounts.map((u) => {
                  const badge = getRoleBadgeMeta(u.role);
                  return (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{u.nama}</div>
                        <div className="text-xs text-slate-500">{u.jabatan}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                        {u.username}
                      </td>
                      {isSuperadmin && showTempCredentials && (
                        <td className="py-3 px-4 font-mono text-xs text-[#0b2f63]">
                          {u.tempPassword || 'Diubah (terenkripsi)'}
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <StatusTag label={badge.label} tone={badge.tone} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag
                          label={u.aktif ? 'Aktif' : 'Nonaktif'}
                          tone={u.aktif ? 'emerald' : 'neutral'}
                        />
                      </td>
                      {isSuperadmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingLoginUser({
                                id: u.id,
                                username: u.username,
                                nama: u.nama,
                                role: u.role,
                                jabatan: u.jabatan,
                                pembinaId: u.pembinaId,
                                aktif: u.aktif,
                                password: '',
                              })
                            }
                            className="text-xs font-medium text-[#0b2f63] hover:underline mr-3"
                          >
                            Ubah / Reset Sandi
                          </button>
                          {u.id !== staffUser.uid && (
                            <button
                              type="button"
                              onClick={() => setDeleteLoginTarget(u)}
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
        )}
      </div>

      {/* Invited Emails */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Daftar Email Terundang</h3>
            <p className="text-xs text-slate-500">
              Pengguna dengan email Google di bawah ini otomatis mendapatkan perannya saat login pertama kali.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {staffInvites.length} akun
          </span>
        </div>

        {staffInvites.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="Belum Ada Undangan Tambahan"
              description="Tambahkan email Google atau sinkronkan akun resmi agar pimpinan, direktur, dan pembina bisa masuk ke Command Center."
              actionLabel={isSuperadmin ? 'Undang Akun Google' : undefined}
              onAction={isSuperadmin ? openCreateInvite : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama &amp; Jabatan</th>
                  <th className="py-3 px-4">Email Google</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Status</th>
                  {isSuperadmin && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {staffInvites.map((inv) => {
                  const badge = getRoleBadgeMeta(inv.role);
                  return (
                    <tr key={inv.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{inv.nama}</div>
                        <div className="text-xs text-slate-500">{inv.jabatan}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{inv.email}</td>
                      <td className="py-3 px-4">
                        <StatusTag label={badge.label} tone={badge.tone} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag
                          label={inv.aktif ? 'Aktif' : 'Nonaktif'}
                          tone={inv.aktif ? 'emerald' : 'neutral'}
                        />
                      </td>
                      {isSuperadmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOriginalId(inv.id);
                              setEditingInvite({
                                email: inv.email,
                                nama: inv.nama,
                                role: inv.role,
                                jabatan: inv.jabatan,
                                pembinaId: inv.pembinaId,
                                aktif: inv.aktif,
                              });
                            }}
                            className="text-xs font-medium text-emerald-800 hover:underline mr-3"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Active Staff Users */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Akun Staf Aktif Terverifikasi</h3>
            <p className="text-xs text-slate-500">
              Pengguna yang sudah login menggunakan akun Google resmi.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {staffUsers.length} akun
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama &amp; Jabatan</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Status</th>
                {isSuperadmin && <th className="py-3 px-4 text-right">Kontrol</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {staffUsers.map((u) => {
                const badge = getRoleBadgeMeta(u.role);
                return (
                  <tr key={u.uid}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{u.nama}</div>
                      <div className="text-xs text-slate-500">{u.jabatan}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{u.email}</td>
                    <td className="py-3 px-4">
                      <StatusTag label={badge.label} tone={badge.tone} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag
                        label={u.aktif ? 'Aktif' : 'Dinonaktifkan'}
                        tone={u.aktif ? 'emerald' : 'rose'}
                      />
                    </td>
                    {isSuperadmin && (
                      <td className="py-3 px-4 text-right">
                        {u.uid !== staffUser.uid && (
                          <button
                            type="button"
                            onClick={() => onUpdateStaffUser({ ...u, aktif: !u.aktif })}
                            className="text-xs font-medium text-slate-700 hover:text-emerald-800 underline"
                          >
                            {u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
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
        open={Boolean(editingInvite)}
        onClose={() => {
          setEditingInvite(null);
          setEditingOriginalId(null);
        }}
        title={editingOriginalId ? 'Ubah Akun & Email Google' : 'Undang Akun Google Baru'}
        maxWidth="max-w-lg"
      >
        {editingInvite && (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Google (Gmail / Google Workspace)
              </label>
              <input
                required
                type="email"
                value={editingInvite.email}
                onChange={(e) => setEditingInvite({ ...editingInvite, email: e.target.value })}
                placeholder="nama@gmail.com"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              {editingOriginalId && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Anda dapat mengganti alamat email di atas dengan Gmail pribadi akun terkait.
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  value={editingInvite.nama}
                  onChange={(e) => setEditingInvite({ ...editingInvite, nama: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editingInvite.role}
                  onChange={(e) =>
                    setEditingInvite({ ...editingInvite, role: e.target.value as UserRole })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="pembina">Pembina / Pelatih</option>
                  <option value="direktur">Direktur ARTIC</option>
                  <option value="pimpinan">Pimpinan Pondok</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
                <input
                  value={editingInvite.jabatan}
                  onChange={(e) => setEditingInvite({ ...editingInvite, jabatan: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tautkan Profil Pembina
                </label>
                <select
                  value={editingInvite.pembinaId || ''}
                  onChange={(e) =>
                    setEditingInvite({ ...editingInvite, pembinaId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Tidak Ditautkan --</option>
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={editingInvite.aktif}
                onChange={(e) => setEditingInvite({ ...editingInvite, aktif: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              Undangan Aktif
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingInvite(null);
                  setEditingOriginalId(null);
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Undangan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Undangan"
        message={`Cabut undangan akses untuk ${deleteTarget?.email}?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await onDeleteInvite(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
        busy={busy}
      />

      {/* Modal Create / Edit Login User Account */}
      <Modal
        open={Boolean(editingLoginUser)}
        onClose={() => setEditingLoginUser(null)}
        title={editingLoginUser?.id ? 'Ubah Akun Login User' : 'Tambah Akun Login User Baru'}
        maxWidth="max-w-lg"
      >
        {editingLoginUser && (
          <form onSubmit={handleSaveLoginUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                <input
                  required
                  value={editingLoginUser.username}
                  onChange={(e) =>
                    setEditingLoginUser({
                      ...editingLoginUser,
                      username: e.target.value.toLowerCase(),
                    })
                  }
                  placeholder="contoh: pembina.tahfidz"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingLoginUser.id ? 'Password Baru (opsional)' : 'Password'}
                </label>
                <input
                  required={!editingLoginUser.id}
                  type="text"
                  value={editingLoginUser.password}
                  onChange={(e) =>
                    setEditingLoginUser({ ...editingLoginUser, password: e.target.value })
                  }
                  placeholder={editingLoginUser.id ? 'Kosongkan jika tetap' : 'Minimal 4 karakter'}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  value={editingLoginUser.nama}
                  onChange={(e) =>
                    setEditingLoginUser({ ...editingLoginUser, nama: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editingLoginUser.role}
                  onChange={(e) =>
                    setEditingLoginUser({
                      ...editingLoginUser,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="pembina">Pembina / Pelatih</option>
                  <option value="direktur">Direktur ARTIC</option>
                  <option value="pimpinan">Pimpinan Pondok</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
                <input
                  value={editingLoginUser.jabatan}
                  onChange={(e) =>
                    setEditingLoginUser({ ...editingLoginUser, jabatan: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tautkan Profil Pembina
                </label>
                <select
                  value={editingLoginUser.pembinaId || ''}
                  onChange={(e) =>
                    setEditingLoginUser({ ...editingLoginUser, pembinaId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Tidak Ditautkan --</option>
                  {data.pembina.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={editingLoginUser.aktif}
                onChange={(e) =>
                  setEditingLoginUser({ ...editingLoginUser, aktif: e.target.checked })
                }
                className="rounded border-slate-300 text-emerald-700"
              />
              Akun Aktif
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingLoginUser(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Akun User'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteLoginTarget)}
        title="Hapus Akun Login User"
        message={`Hapus akun username "${deleteLoginTarget?.username}" (${deleteLoginTarget?.nama})?`}
        onConfirm={async () => {
          if (!deleteLoginTarget) return;
          setBusy(true);
          try {
            await onDeleteUserLoginAccount(deleteLoginTarget.id);
            setDeleteLoginTarget(null);
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteLoginTarget(null)}
        busy={busy}
      />
    </div>
  );
}

// ==================== 3. PENGATURAN & BACKUP JSON VIEW ====================
export function SettingsBackupView({
  data,
  role = 'direktur',
  isSyncing,
  onSaveSettings,
  onImportDatabase,
  onRestoreDefaultDataset,
}: {
  data: ArticDatabase;
  role?: UserRole;
  isSyncing: boolean;
  onSaveSettings: (settings: InstitutionSettings) => Promise<void>;
  onImportDatabase: (dataset: ArticDatabase) => Promise<void>;
  onRestoreDefaultDataset: () => Promise<void>;
}) {
  const [form, setForm] = useState<InstitutionSettings>(data.settings);
  const [pendingImport, setPendingImport] = useState<ArticDatabase | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(data, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `artic-snapshot-${data.settings.semesterAktif.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ArticDatabase>;
      if (!Array.isArray(parsed.santri) || !Array.isArray(parsed.programs)) {
        setImportError('Format JSON tidak valid. Pastikan file merupakan snapshot/database ARTIC.');
        return;
      }
      setPendingImport(normalizeArticDatabase(parsed));
    } catch {
      setImportError('Gagal membaca file JSON. Periksa struktur berkas Anda.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Lembaga &amp; Backup Data</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Identitas Pondok Pesantren Arrobbani Wanasaba, semester aktif, template WhatsApp, serta ekspor/impor JSON.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Identitas &amp; Tahun Ajaran Aktif
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pesantren / Lembaga
              </label>
              <input
                required
                value={form.namaPesantren}
                onChange={(e) => setForm({ ...form, namaPesantren: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
              <input
                value={form.alamatPesantren}
                onChange={(e) => setForm({ ...form, alamatPesantren: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pimpinan Pondok
              </label>
              <input
                value={form.namaPimpinan}
                onChange={(e) => setForm({ ...form, namaPimpinan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Koordinator ARTIC
              </label>
              <input
                value={form.namaKoordinatorArtic}
                onChange={(e) => setForm({ ...form, namaKoordinatorArtic: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Semester Aktif
              </label>
              <select
                value={form.semesterAktif}
                onChange={(e) =>
                  setForm({
                    ...form,
                    semesterAktif: e.target.value === 'Genap' ? 'Genap' : 'Ganjil',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                required
                value={form.tahunAjaranAktif}
                onChange={(e) => setForm({ ...form, tahunAjaranAktif: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Template Pengantar WA Mingguan
            </label>
            <textarea
              rows={2}
              value={form.templateWaMingguan}
              onChange={(e) => setForm({ ...form, templateWaMingguan: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Template Pengantar WA Rapor Semester
            </label>
            <textarea
              rows={2}
              value={form.templateWaRapor}
              onChange={(e) => setForm({ ...form, templateWaRapor: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          {role === 'superadmin' && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <label className="inline-flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showTempCredentials !== false}
                  onChange={(e) =>
                    setForm({ ...form, showTempCredentials: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-300 text-[#0b2f63]"
                />
                <span>
                  <span className="font-semibold block">
                    Tampilkan username &amp; password sementara di Halaman Login
                  </span>
                  <span className="text-slate-500">
                    Hilangkan centang jika Superadmin ingin menyembunyikan informasi akun sementara
                    dari halaman utama.
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>

        {/* Backup & Restore */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
              Ekspor &amp; Impor Snapshot JSON
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Unduh salinan lengkap seluruh data santri, program, pembina, inovasi, presensi,
              prestasi, dan nilai rapor dalam format JSON standar ARTIC atau pulihkan dari snapshot.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                Unduh Backup JSON Lengkap
              </button>

              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                Impor File JSON ke Cloud Firestore
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {importError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                  {importError}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Sinkronisasi Ulang Dataset Default Arrobbani
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Muat ulang dataset resmi Pondok Pesantren Arrobbani Wanasaba Ganjil 2026/2027 (107
              santri, 11 program, 6 pembina, dan riwayat penilaian awal) ke Cloud Firestore.
            </p>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => setConfirmRestore(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Dataset Default'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingImport)}
        title="Konfirmasi Impor JSON ke Cloud"
        confirmLabel="Impor & Timpa ke Cloud"
        message={
          pendingImport
            ? `Impor ${pendingImport.santri.length} santri, ${pendingImport.programs.length} program, ${pendingImport.prestasi.length} prestasi, dan ${pendingImport.penilaian.length} nilai rapor ke Cloud Firestore?`
            : ''
        }
        onConfirm={async () => {
          if (!pendingImport) return;
          await onImportDatabase(pendingImport);
          setPendingImport(null);
        }}
        onCancel={() => setPendingImport(null)}
        busy={isSyncing}
      />

      <ConfirmModal
        open={confirmRestore}
        title="Sinkronkan Dataset Default Arrobbani"
        confirmLabel="Ya, Sinkronkan Sekarang"
        message="Data dokumen dengan ID yang sama di Cloud Firestore akan disinkronkan ulang ke dataset resmi Arrobbani Ganjil 2026/2027."
        onConfirm={async () => {
          await onRestoreDefaultDataset();
          setConfirmRestore(false);
        }}
        onCancel={() => setConfirmRestore(false)}
        busy={isSyncing}
      />
    </div>
  );
}
