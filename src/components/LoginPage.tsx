import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  LoginAgendaItem,
  LoginInstitutionInfo,
  StaffUser,
  TempCredentialPreview,
  UserRole,
} from '../types/artic';
import { signInWithGooglePopup, signOutFirebase, type User } from '../lib/firebase';
import { AnimatedArticLogo, WaterWaveHeader } from './ui/AmbientVisuals';
import { StatusTag } from './ui/SharedUI';

function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'superadmin':
      return 'Superadmin';
    case 'pimpinan':
      return 'Pimpinan Pondok';
    case 'direktur':
      return 'Direktur ARTIC';
    default:
      return 'Pembina';
  }
}

export function LoginPage({
  institution,
  agendas,
  firebaseUser,
  staffUser,
  unauthorizedReason,
  showTempCredentials,
  tempAccounts,
  onPasswordLogin,
  onSignOutSession,
  onEnterWorkspace,
}: {
  institution: LoginInstitutionInfo;
  agendas: LoginAgendaItem[];
  firebaseUser: User | null;
  staffUser: StaffUser | null;
  unauthorizedReason: string | null;
  showTempCredentials: boolean;
  tempAccounts: TempCredentialPreview[];
  onPasswordLogin: (username: string, password: string) => Promise<void>;
  onSignOutSession: () => Promise<void>;
  onEnterWorkspace: () => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const ongoingEvents = useMemo(() => {
    return agendas
      .filter((ev) => ev.status === 'Berlangsung')
      .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai));
  }, [agendas]);

  const upcomingEvents = useMemo(() => {
    return agendas
      .filter((ev) => ev.status === 'Persiapan' || ev.status === 'Terjadwal')
      .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai));
  }, [agendas]);

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!username.trim() || !password) {
      setErr('Username dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      await onPasswordLogin(username.trim(), password);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal masuk dengan username dan password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErr(null);
    setLoading(true);
    try {
      await signInWithGooglePopup();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErr(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      if (firebaseUser) {
        await signOutFirebase();
      } else {
        await onSignOutSession();
      }
    } finally {
      setLoading(false);
    }
  };

  const canShowTempDirectory =
    showTempCredentials && institution.showTempCredentials !== false && tempAccounts.length > 0;

  return (
    <div className="min-h-screen bg-white flex flex-col text-slate-900">
      {/* Navy Blue Galaxy Header with White Water-Wave Two-Logo Box */}
      <div className="sticky top-0 z-30">
        <WaterWaveHeader
          pesantrenName={institution.namaPesantren}
          periodeLabel={`Semester ${institution.semesterAktif} ${institution.tahunAjaranAktif}`}
          rightAction={
            staffUser ? (
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Masuk Workspace</span>
              </button>
            ) : undefined
          }
        />
      </div>

      <main className="flex-1 bg-white px-5 sm:px-8 py-8 lg:py-10">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Animated ARTIC Logo & Login Card */}
          <section className="lg:col-span-5 bg-white border border-slate-200/50 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <AnimatedArticLogo />

            <div className="text-center space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Masuk Command Center ARTIC
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Portal autentikasi resmi Superadmin, Pimpinan Pondok, Direktur ARTIC, dan Para
                Pembina {institution.namaPesantren}.
              </p>
            </div>

            {unauthorizedReason && firebaseUser && (
              <div className="p-4 bg-amber-50 border border-amber-200/70 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-semibold text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Akun Belum Terdaftar di Daftar Akses ARTIC</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Email <span className="font-mono font-medium">{firebaseUser.email}</span> berhasil
                  terautentikasi, tetapi belum mendapatkan penugasan peran (Superadmin, Pimpinan
                  Pondok, Direktur ARTIC, atau Pembina). Anda dapat masuk menggunakan{' '}
                  <span className="font-semibold">Login User</span> di bawah atau meminta
                  Superadmin menambahkan email Anda di menu{' '}
                  <span className="font-semibold">Akun &amp; Hak Akses</span>.
                </p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 underline underline-offset-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar &amp; Gunakan Akun Lain
                </button>
              </div>
            )}

            {err && (
              <div className="p-3 bg-rose-50 border border-rose-200/70 rounded-xl text-xs text-rose-800">
                {err}
              </div>
            )}

            {staffUser ? (
              <div className="space-y-3">
                <div className="p-4 bg-emerald-50/70 border border-emerald-200/60 rounded-xl space-y-1">
                  <div className="flex items-center gap-2 text-emerald-900 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Sesi Pengurus Aktif</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{staffUser.nama}</p>
                  <p className="text-xs text-slate-600 truncate">
                    {staffUser.jabatan || formatRoleLabel(staffUser.role)} · {staffUser.email}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg transition-colors"
                >
                  <span>Lanjutkan ke Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/70 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar / Ganti Akun
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Form Login User (Username & Password) */}
                <form
                  onSubmit={handleUserSubmit}
                  className="p-4 bg-slate-50/70 border border-slate-200/50 rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <UserCheck className="w-3.5 h-3.5 text-[#0b2f63]" />
                      Login User
                    </span>
                    <span className="text-[11px] text-slate-500">Username &amp; Password</span>
                  </div>

                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Username
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username..."
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300/70 rounded-lg focus:outline-none focus:border-[#0b2f63]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password..."
                        className="w-full pl-3 pr-9 py-2 text-sm font-mono bg-white border border-slate-300/70 rounded-lg focus:outline-none focus:border-[#0b2f63]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg shadow-sm transition-colors disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Memproses...' : 'Login User'}
                  </button>
                </form>

                {/* Temporary Credentials Preview (Visible until Superadmin disables it) */}
                {canShowTempDirectory && (
                  <div className="p-4 bg-sky-50/60 border border-sky-200/50 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b2f63]">
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        Akun Sementara (Preview)
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {tempAccounts.length} akun
                      </span>
                    </div>

                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-200/50 bg-white border border-slate-200/50 rounded-lg">
                      {tempAccounts.map((acc) => (
                        <div
                          key={acc.username}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {formatRoleLabel(acc.role)} ·{' '}
                              <span className="font-normal text-slate-600">{acc.nama}</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-600 truncate mt-0.5">
                              User: <span className="font-semibold text-slate-900">{acc.username}</span>{' '}
                              · Pass: <span className="font-semibold text-[#0b2f63]">{acc.password}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setUsername(acc.username);
                              setPassword(acc.password);
                              setErr(null);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-[#0b2f63] bg-sky-50 hover:bg-sky-100 border border-sky-200/60 rounded-md whitespace-nowrap shrink-0 transition-colors"
                          >
                            Pakai
                          </button>
                        </div>
                      ))}
                    </div>

                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Ditampilkan sementara untuk kemudahan akses sampai Superadmin menonaktifkannya
                      di menu <span className="font-medium text-slate-700">Akun &amp; Hak Akses</span>.
                    </p>
                  </div>
                )}

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-slate-200/50" />
                  <span className="px-3 text-[11px] text-slate-400">atau</span>
                  <div className="flex-1 border-t border-slate-200/50" />
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300/70 rounded-lg transition-colors disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4 text-[#0b2f63]" />
                    Masuk dengan Akun Google
                  </button>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200/50 space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700">
                <div className="px-2.5 py-1.5 bg-slate-50/80 border border-slate-200/50 rounded-lg font-medium">
                  Superadmin
                </div>
                <div className="px-2.5 py-1.5 bg-slate-50/80 border border-slate-200/50 rounded-lg font-medium">
                  Pimpinan Pondok
                </div>
                <div className="px-2.5 py-1.5 bg-slate-50/80 border border-slate-200/50 rounded-lg font-medium">
                  Direktur ARTIC
                </div>
                <div className="px-2.5 py-1.5 bg-slate-50/80 border border-slate-200/50 rounded-lg font-medium">
                  Para Pembina
                </div>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Autentikasi dilindungi kontrol akses berbasis peran agar data pribadi santri dan
                  nomor WhatsApp wali tetap terjaga.
                </span>
              </div>
            </div>
          </section>

          {/* Right Column: Agenda Sedang Berlangsung & Agenda Akan Datang */}
          <div className="lg:col-span-7 space-y-6">
            {/* Agenda Sedang Berlangsung */}
            <section className="bg-white border border-slate-200/50 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/50">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Agenda Sedang Berlangsung
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-800 tabular-nums">
                  {ongoingEvents.length} Agenda
                </span>
              </div>

              {ongoingEvents.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Belum ada agenda pembinaan atau lomba yang sedang berlangsung saat ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/50">
                  {ongoingEvents.map((ev) => (
                    <article key={ev.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-500">
                          {ev.jenis} · Tingkat {ev.tingkat} · {ev.programNama}
                        </span>
                        <StatusTag label={ev.status} tone="emerald" />
                      </div>
                      <h4 className="text-base font-semibold text-slate-900 leading-snug">
                        {ev.namaEvent}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {ev.tanggalMulai}
                          {ev.tanggalSelesai && ev.tanggalSelesai !== ev.tanggalMulai
                            ? ` – ${ev.tanggalSelesai}`
                            : ''}
                        </span>
                        {ev.lokasi && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {ev.lokasi}
                          </span>
                        )}
                      </div>
                      {ev.targetHasil && (
                        <p className="text-xs text-emerald-900/90 leading-relaxed">
                          Target: {ev.targetHasil}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Agenda Akan Datang */}
            <section className="bg-slate-50/60 border border-slate-200/50 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/50">
                <div className="flex items-center gap-2.5">
                  <CalendarClock className="w-4 h-4 text-[#0b2f63] shrink-0" />
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Agenda Akan Datang
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                  {upcomingEvents.length} Agenda
                </span>
              </div>

              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Belum ada jadwal agenda mendatang yang dipublikasikan.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/50">
                  {upcomingEvents.map((ev) => (
                    <article key={ev.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-500">
                          {ev.jenis} · Tingkat {ev.tingkat} · {ev.programNama}
                        </span>
                        <StatusTag
                          label={ev.status}
                          tone={ev.status === 'Persiapan' ? 'amber' : 'sky'}
                        />
                      </div>
                      <h4 className="text-base font-semibold text-slate-900 leading-snug">
                        {ev.namaEvent}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {ev.tanggalMulai}
                          {ev.tanggalSelesai && ev.tanggalSelesai !== ev.tanggalMulai
                            ? ` – ${ev.tanggalSelesai}`
                            : ''}
                        </span>
                        {ev.lokasi && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {ev.lokasi}
                          </span>
                        )}
                      </div>
                      {ev.targetHasil && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Target: {ev.targetHasil}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
