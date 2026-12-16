import React, { useMemo, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Download,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  APP_FEATURE_CATALOG,
  getDefaultFeaturesForRole,
  resolveAllowedFeatures,
  type ArticDatabase,
  type FeatureKey,
  type InstitutionSettings,
  type StaffInvite,
  type StaffUser,
  type UserLoginAccount,
  type UserRole,
} from '../../types/artic';
import { normalizeArticDatabase } from '../../lib/defaultData';
import { normalizeInviteId } from '../../lib/articService';
import { ConfirmModal, EmptyState, Modal, StatusTag } from '../ui/SharedUI';

// ==================== 1. AKUN & AKSES RBAC VIEW ====================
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

function formatFeatureSummary(role: UserRole, allowedFeatures?: FeatureKey[]): {
  label: string;
  title: string;
  isAll: boolean;
} {
  const resolved = resolveAllowedFeatures({ role, allowedFeatures });
  const total = APP_FEATURE_CATALOG.length;
  const labelMap = new Map(APP_FEATURE_CATALOG.map((f) => [f.key, f.label]));
  const title = resolved.map((k) => labelMap.get(k) || k).join(', ');
  const isAll = resolved.length >= total;
  return {
    label: isAll ? `Semua (${total})` : `${resolved.length}/${total} Fitur`,
    title,
    isAll,
  };
}

function FeatureSelectorPanel({
  role,
  selected,
  onChange,
}: {
  role: UserRole;
  selected: FeatureKey[];
  onChange: (next: FeatureKey[]) => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, typeof APP_FEATURE_CATALOG>();
    for (const feat of APP_FEATURE_CATALOG) {
      const list = map.get(feat.group) || [];
      list.push(feat);
      map.set(feat.group, list);
    }
    return Array.from(map.entries());
  }, []);

  const isLocked = (key: FeatureKey) =>
    role === 'superadmin' && (key === 'dashboard' || key === 'accounts');

  const toggleFeature = (key: FeatureKey) => {
    if (isLocked(key)) return;
    const exists = selected.includes(key);
    const next = exists ? selected.filter((k) => k !== key) : [...selected, key];
    onChange(resolveAllowedFeatures({ role, allowedFeatures: next }));
  };

  return (
    <div className="border border-slate-200/75 rounded-xl p-3.5 bg-slate-50/70 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-800">
            Pengaturan Fitur yang Bisa Digunakan ({selected.length}/{APP_FEATURE_CATALOG.length})
          </p>
          <p className="text-[11px] text-slate-500">
            Centang menu/fitur yang diizinkan untuk akun ini.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange(APP_FEATURE_CATALOG.map((f) => f.key))}
            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-100 rounded-md"
          >
            Pilih Semua
          </button>
          <button
            type="button"
            onClick={() => onChange(getDefaultFeaturesForRole(role))}
            className="px-2.5 py-1 text-[11px] font-medium text-[#0b2f63] bg-white border border-slate-300/75 hover:bg-sky-50 rounded-md"
          >
            Standar Peran
          </button>
        </div>
      </div>

      <div className="max-h-60 overflow-y-auto pr-1 space-y-3">
        {groups.map(([groupName, items]) => (
          <div key={groupName} className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {groupName}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {items.map((feat) => {
                const checked = selected.includes(feat.key);
                const locked = isLocked(feat.key);
                return (
                  <label
                    key={feat.key}
                    title={feat.description}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      checked
                        ? 'bg-white border-emerald-600/40 text-slate-900'
                        : 'bg-white/60 border-slate-200/75 text-slate-500'
                    } ${locked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer hover:border-slate-300/75'}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggleFeature(feat.key)}
                      className="rounded border-slate-300/75 text-emerald-700 shrink-0"
                    />
                    <span className="truncate font-medium">{feat.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AccountsView({
  staffUser,
  staffUsers,
  staffInvites,
  userLoginAccounts,
  data,
  onSaveInvite,
  onDeleteInvite,
  onUpdateStaffUser,
  onSyncOfficialInvites,
  onSaveUserLoginAccount,
  onRevealUserPassword,
  onDeleteUserLoginAccount,
}: {
  staffUser: StaffUser;
  staffUsers: StaffUser[];
  staffInvites: StaffInvite[];
  userLoginAccounts: UserLoginAccount[];
  data: ArticDatabase;
  onSaveInvite: (invite: Omit<StaffInvite, 'id'>) => Promise<void>;
  onDeleteInvite: (id: string) => Promise<void>;
  onUpdateStaffUser: (user: StaffUser) => Promise<void>;
  onSyncOfficialInvites?: () => Promise<void>;
  onSaveUserLoginAccount: (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    allowedFeatures?: FeatureKey[];
    password?: string;
  }) => Promise<void>;
  onRevealUserPassword: (
    id: string
  ) => Promise<{ available: boolean; password: string | null }>;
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
    allowedFeatures: FeatureKey[];
    canRevealPassword?: boolean;
    password: string;
  } | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [deleteLoginTarget, setDeleteLoginTarget] = useState<UserLoginAccount | null>(null);

  const [editingStaffFeatures, setEditingStaffFeatures] = useState<{
    user: StaffUser;
    allowedFeatures: FeatureKey[];
  } | null>(null);

  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, string>>({});
  const [unavailablePasswordIds, setUnavailablePasswordIds] = useState<Record<string, boolean>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [copiedPasswordId, setCopiedPasswordId] = useState<string | null>(null);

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
      allowedFeatures: getDefaultFeaturesForRole('pembina'),
    });
  };

  const openCreateLoginUser = () => {
    setShowModalPassword(false);
    setEditingLoginUser({
      username: '',
      nama: '',
      role: 'pembina',
      jabatan: 'Pembina Ekstrakurikuler',
      pembinaId: '',
      aktif: true,
      allowedFeatures: getDefaultFeaturesForRole('pembina'),
      password: '',
    });
  };

  const handleToggleRevealPassword = async (accountId: string) => {
    if (revealedPasswords[accountId] !== undefined) {
      setRevealedPasswords((prev) => {
        const next = { ...prev };
        delete next[accountId];
        return next;
      });
      return;
    }

    setRevealingId(accountId);
    try {
      const res = await onRevealUserPassword(accountId);
      if (res.available && res.password !== null) {
        setRevealedPasswords((prev) => ({ ...prev, [accountId]: res.password! }));
        setUnavailablePasswordIds((prev) => {
          const next = { ...prev };
          delete next[accountId];
          return next;
        });
      } else {
        setUnavailablePasswordIds((prev) => ({ ...prev, [accountId]: true }));
      }
    } finally {
      setRevealingId(null);
    }
  };

  const handleCopyPassword = async (accountId: string, passwordText: string) => {
    await navigator.clipboard.writeText(passwordText);
    setCopiedPasswordId(accountId);
    setTimeout(() => setCopiedPasswordId(null), 1800);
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
      const typedPassword = editingLoginUser.password.trim();
      await onSaveUserLoginAccount({
        ...(editingLoginUser.id ? { id: editingLoginUser.id } : {}),
        username: editingLoginUser.username.trim().toLowerCase(),
        nama: editingLoginUser.nama.trim(),
        role: editingLoginUser.role,
        jabatan: editingLoginUser.jabatan.trim(),
        pembinaId: editingLoginUser.pembinaId || undefined,
        aktif: editingLoginUser.aktif,
        allowedFeatures: editingLoginUser.allowedFeatures,
        ...(typedPassword ? { password: typedPassword } : {}),
      });
      if (editingLoginUser.id && typedPassword) {
        setRevealedPasswords((prev) => ({
          ...prev,
          [editingLoginUser.id!]: typedPassword,
        }));
        setUnavailablePasswordIds((prev) => {
          const next = { ...prev };
          delete next[editingLoginUser.id!];
          return next;
        });
      }
      setEditingLoginUser(null);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStaffFeatures = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaffFeatures) return;
    setBusy(true);
    try {
      await onUpdateStaffUser({
        ...editingStaffFeatures.user,
        allowedFeatures: editingStaffFeatures.allowedFeatures,
      });
      setEditingStaffFeatures(null);
    } finally {
      setBusy(false);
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
            Kelola akun Login User (username, password, &amp; lihat password), undangan Google, serta
            fitur yang diizinkan untuk setiap pengguna.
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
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

      <div className="p-3.5 bg-sky-50/70 border border-sky-200/75 rounded-xl text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
        <Shield className="w-4 h-4 text-[#0b2f63] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-900">Sinkronisasi Multi-Komputer:</span>{' '}
          Gunakan <span className="font-semibold">Masuk dengan Akun Google</span> (melalui{' '}
          <span className="font-semibold">Daftar Email Terundang</span>) agar seluruh akun pengurus
          di komputer yang berbeda otomatis menampilkan dan menyinkronkan data Cloud Firestore
          yang sama secara real-time. Akun <span className="font-semibold">Login User</span>{' '}
          (username &amp; password) dikelola pada server aktif.
        </div>
      </div>

      {/* Login User Accounts (Username & Password) */}
      <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Akun Login User (Username &amp; Password)
            </h3>
            <p className="text-xs text-slate-500">
              Superadmin membuat dan mengatur username, password, peran, serta daftar fitur yang
              dapat diakses oleh Pimpinan Pondok, Direktur ARTIC, dan Para Pembina.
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
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama &amp; Jabatan</th>
                  <th className="py-3 px-4">Username</th>
                  {isSuperadmin && <th className="py-3 px-4">Password</th>}
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Fitur Diizinkan</th>
                  <th className="py-3 px-4">Status</th>
                  {isSuperadmin && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {userLoginAccounts.map((u) => {
                  const badge = getRoleBadgeMeta(u.role);
                  const featureMeta = formatFeatureSummary(u.role, u.allowedFeatures);
                  const revealedPw = revealedPasswords[u.id];
                  const isUnavailable = unavailablePasswordIds[u.id];
                  const isRevealing = revealingId === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{u.nama}</div>
                        <div className="text-xs text-slate-500">{u.jabatan}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">
                        {u.username}
                      </td>
                      {isSuperadmin && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {revealedPw !== undefined ? (
                              <>
                                <code className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200/75 font-mono text-xs font-semibold text-slate-900">
                                  {revealedPw}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => handleCopyPassword(u.id, revealedPw)}
                                  className="p-1 text-slate-500 hover:text-emerald-800 hover:bg-slate-100 rounded"
                                  title="Salin password"
                                >
                                  {copiedPasswordId === u.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </>
                            ) : isUnavailable ? (
                              <span className="text-[11px] text-amber-700 italic">
                                Reset sandi untuk melihat
                              </span>
                            ) : (
                              <span className="font-mono text-xs tracking-widest text-slate-400">
                                ••••••••
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={isRevealing}
                              onClick={() => void handleToggleRevealPassword(u.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-md transition-colors disabled:opacity-50"
                              title={revealedPw !== undefined ? 'Sembunyikan password' : 'Lihat password'}
                            >
                              {revealedPw !== undefined ? (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  Tutup
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" />
                                  {isRevealing ? '...' : 'Lihat'}
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <StatusTag label={badge.label} tone={badge.tone} />
                      </td>
                      <td className="py-3 px-4" title={featureMeta.title}>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            featureMeta.isAll
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200/75'
                              : 'bg-sky-50 text-[#0b2f63] border-sky-200/75'
                          }`}
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          {featureMeta.label}
                        </span>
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
                            onClick={() => {
                              setShowModalPassword(false);
                              setEditingLoginUser({
                                id: u.id,
                                username: u.username,
                                nama: u.nama,
                                role: u.role,
                                jabatan: u.jabatan,
                                pembinaId: u.pembinaId,
                                aktif: u.aktif,
                                allowedFeatures: resolveAllowedFeatures({
                                  role: u.role,
                                  allowedFeatures: u.allowedFeatures,
                                }),
                                canRevealPassword: u.canRevealPassword,
                                password: '',
                              });
                            }}
                            className="text-xs font-medium text-[#0b2f63] hover:underline mr-3"
                          >
                            Ubah / Atur Fitur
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
      <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Daftar Email Terundang</h3>
            <p className="text-xs text-slate-500">
              Pengguna dengan email Google di bawah ini otomatis mendapatkan peran dan hak fiturnya
              saat login pertama kali.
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
                <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama &amp; Jabatan</th>
                  <th className="py-3 px-4">Email Google</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Fitur Diizinkan</th>
                  <th className="py-3 px-4">Status</th>
                  {isSuperadmin && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 text-sm">
                {staffInvites.map((inv) => {
                  const badge = getRoleBadgeMeta(inv.role);
                  const featureMeta = formatFeatureSummary(inv.role, inv.allowedFeatures);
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
                      <td className="py-3 px-4" title={featureMeta.title}>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            featureMeta.isAll
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200/75'
                              : 'bg-sky-50 text-[#0b2f63] border-sky-200/75'
                          }`}
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          {featureMeta.label}
                        </span>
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
                                allowedFeatures: resolveAllowedFeatures({
                                  role: inv.role,
                                  allowedFeatures: inv.allowedFeatures,
                                }),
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
      <div className="bg-white border border-slate-200/75 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/75 flex items-center justify-between">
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
              <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama &amp; Jabatan</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Fitur Diizinkan</th>
                <th className="py-3 px-4">Status</th>
                {isSuperadmin && <th className="py-3 px-4 text-right">Kontrol</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/75 text-sm">
              {staffUsers.map((u) => {
                const badge = getRoleBadgeMeta(u.role);
                const featureMeta = formatFeatureSummary(u.role, u.allowedFeatures);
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
                    <td className="py-3 px-4" title={featureMeta.title}>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          featureMeta.isAll
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200/75'
                            : 'bg-sky-50 text-[#0b2f63] border-sky-200/75'
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        {featureMeta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag
                        label={u.aktif ? 'Aktif' : 'Dinonaktifkan'}
                        tone={u.aktif ? 'emerald' : 'rose'}
                      />
                    </td>
                    {isSuperadmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingStaffFeatures({
                              user: u,
                              allowedFeatures: resolveAllowedFeatures({
                                role: u.role,
                                allowedFeatures: u.allowedFeatures,
                              }),
                            })
                          }
                          className="text-xs font-medium text-[#0b2f63] hover:underline mr-3"
                        >
                          Atur Fitur
                        </button>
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

      {/* Modal Invite Google */}
      <Modal
        open={Boolean(editingInvite)}
        onClose={() => {
          setEditingInvite(null);
          setEditingOriginalId(null);
        }}
        title={editingOriginalId ? 'Ubah Akun & Email Google' : 'Undang Akun Google Baru'}
        maxWidth="max-w-2xl"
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
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editingInvite.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setEditingInvite({
                      ...editingInvite,
                      role: nextRole,
                      allowedFeatures: !editingOriginalId
                        ? getDefaultFeaturesForRole(nextRole)
                        : resolveAllowedFeatures({
                            role: nextRole,
                            allowedFeatures: editingInvite.allowedFeatures,
                          }),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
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

            <FeatureSelectorPanel
              role={editingInvite.role}
              selected={resolveAllowedFeatures({
                role: editingInvite.role,
                allowedFeatures: editingInvite.allowedFeatures,
              })}
              onChange={(next) => setEditingInvite({ ...editingInvite, allowedFeatures: next })}
            />

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={editingInvite.aktif}
                onChange={(e) => setEditingInvite({ ...editingInvite, aktif: e.target.checked })}
                className="rounded border-slate-300/75 text-emerald-700"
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
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 rounded-lg"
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
        title={
          editingLoginUser?.id ? 'Ubah Akun & Fitur Login User' : 'Tambah Akun Login User Baru'
        }
        maxWidth="max-w-2xl"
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
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {editingLoginUser.id ? 'Password Baru (opsional)' : 'Password'}
                  </label>
                  {editingLoginUser.id && editingLoginUser.canRevealPassword && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onRevealUserPassword(editingLoginUser.id!);
                        if (res.available && res.password !== null) {
                          setRevealedPasswords((prev) => ({
                            ...prev,
                            [editingLoginUser.id!]: res.password!,
                          }));
                          setShowModalPassword(true);
                          setEditingLoginUser((prev) =>
                            prev ? { ...prev, password: res.password! } : prev
                          );
                        }
                      }}
                      className="text-[11px] font-medium text-[#0b2f63] hover:underline"
                    >
                      Tampilkan Sandi Aktif
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    required={!editingLoginUser.id}
                    type={showModalPassword ? 'text' : 'password'}
                    value={editingLoginUser.password}
                    onChange={(e) =>
                      setEditingLoginUser({ ...editingLoginUser, password: e.target.value })
                    }
                    placeholder={editingLoginUser.id ? 'Kosongkan jika tetap' : 'Minimal 4 karakter'}
                    className="w-full pl-3 pr-10 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={
                      showModalPassword ? 'Sembunyikan password' : 'Tampilkan password'
                    }
                  >
                    {showModalPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editingLoginUser.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setEditingLoginUser({
                      ...editingLoginUser,
                      role: nextRole,
                      allowedFeatures: !editingLoginUser.id
                        ? getDefaultFeaturesForRole(nextRole)
                        : resolveAllowedFeatures({
                            role: nextRole,
                            allowedFeatures: editingLoginUser.allowedFeatures,
                          }),
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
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

            <FeatureSelectorPanel
              role={editingLoginUser.role}
              selected={editingLoginUser.allowedFeatures}
              onChange={(next) =>
                setEditingLoginUser({ ...editingLoginUser, allowedFeatures: next })
              }
            />

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={editingLoginUser.aktif}
                onChange={(e) =>
                  setEditingLoginUser({ ...editingLoginUser, aktif: e.target.checked })
                }
                className="rounded border-slate-300/75 text-emerald-700"
              />
              Akun Aktif
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingLoginUser(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 rounded-lg"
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

      {/* Modal Edit Staff User Features (Google Authenticated) */}
      <Modal
        open={Boolean(editingStaffFeatures)}
        onClose={() => setEditingStaffFeatures(null)}
        title={`Atur Fitur Akun · ${editingStaffFeatures?.user.nama || ''}`}
        subtitle={editingStaffFeatures?.user.email}
        maxWidth="max-w-2xl"
      >
        {editingStaffFeatures && (
          <form onSubmit={handleSaveStaffFeatures} className="space-y-4">
            <FeatureSelectorPanel
              role={editingStaffFeatures.user.role}
              selected={editingStaffFeatures.allowedFeatures}
              onChange={(next) =>
                setEditingStaffFeatures({ ...editingStaffFeatures, allowedFeatures: next })
              }
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaffFeatures(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300/75 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Hak Fitur'}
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

// ==================== 2. PENGATURAN & BACKUP JSON VIEW ====================
export function SettingsBackupView({
  data,
  isSyncing,
  onSaveSettings,
  onImportDatabase,
  onRestoreDefaultDataset,
}: {
  data: ArticDatabase;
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
          Identitas Pondok Pesantren Arrobbani Wanasaba, semester aktif, serta ekspor/impor JSON.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 bg-white border border-slate-200/75 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100/75 pb-3">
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
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
              <input
                value={form.alamatPesantren}
                onChange={(e) => setForm({ ...form, alamatPesantren: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pimpinan Pondok
              </label>
              <input
                value={form.namaPimpinan}
                onChange={(e) => setForm({ ...form, namaPimpinan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Koordinator ARTIC
              </label>
              <input
                value={form.namaKoordinatorArtic}
                onChange={(e) => setForm({ ...form, namaKoordinatorArtic: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg"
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
                className="w-full px-3 py-2 text-sm border border-slate-300/75 rounded-lg bg-white"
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
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300/75 rounded-lg"
              />
            </div>
          </div>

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
          <div className="bg-white border border-slate-200/75 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100/75 pb-3">
              Ekspor &amp; Impor Snapshot JSON
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Unduh salinan lengkap seluruh data santri, program, pembina, inovasi, presensi,
              prestasi, sertifikat/piagam, laporan kegiatan, dan nilai rapor dalam format JSON
              standar ARTIC atau pulihkan dari snapshot.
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

              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors">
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
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200/75 rounded-lg p-3">
                  {importError}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200/75 rounded-xl p-6 space-y-3">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200/75 hover:bg-amber-100 rounded-lg transition-colors disabled:opacity-60"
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
            ? `Impor ${pendingImport.santri.length} santri, ${pendingImport.programs.length} program, ${pendingImport.prestasi.length} prestasi, ${pendingImport.sertifikat.length} sertifikat/penghargaan, ${(pendingImport.laporanKegiatan || []).length} laporan kegiatan, dan ${pendingImport.penilaian.length} nilai rapor ke Cloud Firestore?`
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
