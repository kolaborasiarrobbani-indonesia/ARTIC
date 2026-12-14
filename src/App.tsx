import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  auth,
  onAuthStateChanged,
  signOutFirebase,
  testFirestoreConnection,
  type User,
} from './lib/firebase';
import {
  extractPublicPortalData,
  fetchInitialArticDataset,
  type PublicPortalData,
} from './lib/defaultData';
import {
  deleteEventDoc,
  deleteInovasiDoc,
  deleteJadwalDoc,
  deleteKehadiranDoc,
  deletePembinaDoc,
  deletePenilaianDoc,
  deletePerkembanganDoc,
  deletePrestasiDoc,
  deleteProgramDoc,
  deleteSantriDoc,
  deleteStaffInviteDoc,
  loadPublicPortalData,
  loadStaffDatabase,
  resolveStaffUser,
  saveEventDoc,
  saveInovasiDoc,
  saveJadwalDoc,
  saveKehadiranDoc,
  savePembinaDoc,
  savePenilaianDoc,
  savePerkembanganDoc,
  savePrestasiDoc,
  saveProgramDoc,
  saveRiwayatWaDoc,
  saveSantriDoc,
  saveSettingsDoc,
  saveStaffInviteDoc,
  saveStaffUserDoc,
  seedOfficialStaffInvites,
  syncDatasetToFirestore,
} from './lib/articService';
import {
  DEFAULT_LOGIN_INSTITUTION,
  deleteServerCollectionItem,
  deleteUserLoginAccountApi,
  fetchLoginConfig,
  fetchServerWorkspace,
  fetchUserLoginAccounts,
  loginWithUsernamePassword,
  logoutUserSession,
  saveServerCollectionItem,
  saveServerSettings,
  saveUserLoginAccountApi,
  setCredentialsVisibilityApi,
  syncServerWorkspace,
} from './lib/localAuthClient';
import type {
  ArticDatabase,
  EventItem,
  Inovasi,
  InstitutionSettings,
  Jadwal,
  Kehadiran,
  LoginAgendaItem,
  LoginInstitutionInfo,
  Pembina,
  Penilaian,
  Perkembangan,
  Prestasi,
  Program,
  RiwayatWa,
  Santri,
  StaffInvite,
  StaffUser,
  TempCredentialPreview,
  UserLoginAccount,
  UserRole,
} from './types/artic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer, type ToastItem } from './components/ui/SharedUI';
import { LoginPage } from './components/LoginPage';
import { PublicPortal } from './components/PublicPortal';
import { CommandCenterLayout, type WorkspaceTab } from './components/CommandCenterLayout';
import { DashboardView } from './components/modules/DashboardView';
import { PembinaView, ProgramsView, SantriView } from './components/modules/MasterTalentaViews';
import {
  InovasiView,
  JadwalView,
  KehadiranView,
  PerkembanganView,
} from './components/modules/PembinaanInovasiViews';
import {
  EventsView,
  PenilaianRaporView,
  PrestasiView,
} from './components/modules/PrestasiRaporViews';
import {
  AccountsView,
  SettingsBackupView,
  WhatsappView,
} from './components/modules/KomunikasiSistemViews';

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const copy = [...list];
  copy[idx] = item;
  return copy;
}

function ArticAppShell() {
  const [publicData, setPublicData] = useState<PublicPortalData | null>(null);
  const [isCloudSeeded, setIsCloudSeeded] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [authMode, setAuthMode] = useState<'google' | 'password' | null>(null);
  const authModeRef = useRef<'google' | 'password' | null>(null);
  const [passwordToken, setPasswordToken] = useState<string | null>(null);
  const [unauthorizedReason, setUnauthorizedReason] = useState<string | null>(null);

  const [showTempCredentials, setShowTempCredentials] = useState<boolean>(true);
  const [tempAccounts, setTempAccounts] = useState<TempCredentialPreview[]>([]);
  const [loginInstitution, setLoginInstitution] = useState<LoginInstitutionInfo>(
    DEFAULT_LOGIN_INSTITUTION
  );
  const [loginAgendas, setLoginAgendas] = useState<LoginAgendaItem[]>([]);
  const [userLoginAccounts, setUserLoginAccounts] = useState<UserLoginAccount[]>([]);

  const [viewMode, setViewMode] = useState<'public' | 'login' | 'workspace'>('login');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [database, setDatabase] = useState<ArticDatabase | null>(null);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshLoginConfig = useCallback(async () => {
    const cfg = await fetchLoginConfig();
    setShowTempCredentials(cfg.showTempCredentials);
    setTempAccounts(cfg.accounts);
    setLoginInstitution(cfg.institution);
    setLoginAgendas(cfg.agendas);
  }, []);

  const refreshPublicPortal = useCallback(async () => {
    if (!authModeRef.current) return;
    const res = await loadPublicPortalData();
    setPublicData(res.publicData);
    setIsCloudSeeded(res.isCloudSeeded);
  }, []);

  const refreshStaffWorkspace = useCallback(
    async (
      staff: StaffUser,
      modeOverride?: 'google' | 'password' | null,
      tokenOverride?: string | null
    ) => {
      const effectiveMode = modeOverride ?? authModeRef.current;
      const effectiveToken = tokenOverride !== undefined ? tokenOverride : passwordToken;

      setIsSyncing(true);
      try {
        if (effectiveMode === 'password' && effectiveToken) {
          const res = await fetchServerWorkspace(effectiveToken);
          setDatabase(res.database);
          setStaffUsers([]);
          setStaffInvites([]);
          setIsCloudSeeded(true);
          setShowTempCredentials(res.showTempCredentials);
          setPublicData(extractPublicPortalData(res.database));

          if (staff.role !== 'pembina') {
            try {
              const accountsRes = await fetchUserLoginAccounts(effectiveToken);
              setUserLoginAccounts(accountsRes.users);
            } catch {
              setUserLoginAccounts([]);
            }
          } else {
            setUserLoginAccounts([]);
          }
          return;
        }

        const res = await loadStaffDatabase(
          staff.role !== 'pembina',
          staff.role === 'superadmin'
        );
        setDatabase(res.database);
        setStaffUsers(res.staffUsers);
        setStaffInvites(res.staffInvites);
        setIsCloudSeeded(res.isCloudSeeded);
        setPublicData(extractPublicPortalData(res.database));

        const flagFromCloud = res.database.settings.showTempCredentials !== false;
        setShowTempCredentials(flagFromCloud);

        if (staff.role !== 'pembina') {
          try {
            const accountsRes = await fetchUserLoginAccounts(null);
            setUserLoginAccounts(accountsRes.users);
          } catch {
            setUserLoginAccounts([]);
          }
        } else {
          setUserLoginAccounts([]);
        }
      } catch (error) {
        console.error(error);
        pushToast('error', 'Gagal menyinkronkan data ruang kerja.');
      } finally {
        setIsSyncing(false);
      }
    },
    [passwordToken, pushToast]
  );

  // Initial load + Auth listener
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      await testFirestoreConnection();
      try {
        const cfg = await fetchLoginConfig();
        if (mounted) {
          setShowTempCredentials(cfg.showTempCredentials);
          setTempAccounts(cfg.accounts);
          setLoginInstitution(cfg.institution);
          setLoginAgendas(cfg.agendas);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    }

    void bootstrap();

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!mounted) return;
      setFirebaseUser(user);
      if (!user) {
        // Keep active username/password session intact when Firebase reports no Google user
        if (authModeRef.current === 'password') {
          return;
        }
        authModeRef.current = null;
        setAuthMode(null);
        setPasswordToken(null);
        setStaffUser(null);
        setDatabase(null);
        setPublicData(null);
        setStaffUsers([]);
        setStaffInvites([]);
        setUserLoginAccounts([]);
        setUnauthorizedReason(null);
        setViewMode('login');
        void refreshLoginConfig();
        return;
      }

      try {
        const resolved = await resolveStaffUser(user);
        if (!mounted) return;
        if (resolved) {
          authModeRef.current = 'google';
          setAuthMode('google');
          setPasswordToken(null);
          setStaffUser(resolved);
          setUnauthorizedReason(null);
          setViewMode('workspace');
          await refreshStaffWorkspace(resolved, 'google', null);
        } else if (authModeRef.current !== 'password') {
          authModeRef.current = null;
          setAuthMode(null);
          setStaffUser(null);
          setDatabase(null);
          setPublicData(null);
          setUserLoginAccounts([]);
          setUnauthorizedReason('Akun belum terdaftar pada daftar akses pengurus ARTIC.');
          setViewMode('login');
        }
      } catch (error) {
        console.error(error);
        if (mounted && authModeRef.current !== 'password') {
          setUnauthorizedReason('Gagal memverifikasi hak akses akun.');
          setViewMode('login');
        }
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [refreshLoginConfig, refreshStaffWorkspace]);

  const updateDbAndPublic = useCallback(
    (updater: (prev: ArticDatabase) => ArticDatabase) => {
      setDatabase((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        setPublicData(extractPublicPortalData(next));
        return next;
      });
    },
    []
  );

  const handlePasswordLogin = async (username: string, password: string) => {
    const res = await loginWithUsernamePassword(username, password);
    if (auth.currentUser) {
      await signOutFirebase();
    }
    authModeRef.current = 'password';
    setAuthMode('password');
    setPasswordToken(res.token);
    setStaffUser(res.user);
    setUnauthorizedReason(null);
    setActiveTab('dashboard');
    setViewMode('workspace');
    await refreshStaffWorkspace(res.user, 'password', res.token);
    pushToast('success', `Selamat datang, ${res.user.nama}.`);
  };

  const handleSeedToCloud = async () => {
    if (!staffUser) return;
    setIsSyncing(true);
    try {
      const target = database || (await fetchInitialArticDataset(passwordToken));
      if (authMode === 'password' && passwordToken) {
        await syncServerWorkspace(passwordToken, target);
      } else {
        await syncDatasetToFirestore(target);
      }
      await refreshStaffWorkspace(staffUser);
      pushToast('success', 'Dataset awal Arrobbani berhasil disimpan.');
    } catch {
      pushToast('error', 'Gagal menyimpan dataset.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    if (authMode === 'password' && passwordToken) {
      await logoutUserSession(passwordToken);
    }
    authModeRef.current = null;
    setAuthMode(null);
    setPasswordToken(null);
    setStaffUser(null);
    setDatabase(null);
    setPublicData(null);
    setStaffUsers([]);
    setStaffInvites([]);
    setUserLoginAccounts([]);
    setUnauthorizedReason(null);
    if (firebaseUser) {
      await signOutFirebase();
    }
    setViewMode('login');
    void refreshLoginConfig();
    pushToast('info', 'Anda telah keluar dari sesi pengurus.');
  };

  // ==================== SUPERADMIN CREDENTIAL VISIBILITY & USER ACCOUNTS ====================
  const handleToggleTempCredentials = async (visible: boolean) => {
    try {
      await setCredentialsVisibilityApi(passwordToken, visible);
      if (authMode === 'google' && database) {
        await saveSettingsDoc({ ...database.settings, showTempCredentials: visible });
      }
      setShowTempCredentials(visible);
      updateDbAndPublic((prev) => ({
        ...prev,
        settings: { ...prev.settings, showTempCredentials: visible },
      }));
      setPublicData((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, showTempCredentials: visible } } : prev
      );
      await refreshLoginConfig();
      if (staffUser && staffUser.role !== 'pembina') {
        try {
          const accountsRes = await fetchUserLoginAccounts(passwordToken);
          setUserLoginAccounts(accountsRes.users);
        } catch {
          // Ignore refresh error
        }
      }
      pushToast(
        'success',
        visible
          ? 'Username dan password sementara ditampilkan sementara di Halaman Login.'
          : 'Username dan password sementara disembunyikan dari Halaman Login.'
      );
    } catch (error) {
      console.error(error);
      pushToast(
        'error',
        error instanceof Error ? error.message : 'Gagal mengubah tampilan akun sementara.'
      );
    }
  };

  const handleSaveUserLoginAccount = async (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    password?: string;
  }) => {
    try {
      await saveUserLoginAccountApi(passwordToken, payload);
      const accountsRes = await fetchUserLoginAccounts(passwordToken);
      setUserLoginAccounts(accountsRes.users);
      await refreshLoginConfig();
      pushToast('success', `Akun user "${payload.username}" berhasil disimpan.`);
    } catch (error) {
      console.error(error);
      pushToast(
        'error',
        error instanceof Error ? error.message : 'Gagal menyimpan akun login user.'
      );
      throw error;
    }
  };

  const handleDeleteUserLoginAccount = async (id: string) => {
    try {
      await deleteUserLoginAccountApi(passwordToken, id);
      const accountsRes = await fetchUserLoginAccounts(passwordToken);
      setUserLoginAccounts(accountsRes.users);
      await refreshLoginConfig();
      pushToast('success', 'Akun login user berhasil dihapus.');
    } catch (error) {
      console.error(error);
      pushToast(
        'error',
        error instanceof Error ? error.message : 'Gagal menghapus akun login user.'
      );
      throw error;
    }
  };

  // ==================== CRUD HANDLERS ====================
  const runMutation = async (fn: () => Promise<void>, successMsg: string) => {
    try {
      await fn();
      pushToast('success', successMsg);
    } catch (error) {
      console.error(error);
      pushToast(
        'error',
        error instanceof Error ? error.message : 'Terjadi kendala saat menyimpan perubahan.'
      );
      throw error;
    }
  };

  const canUpdateStats =
    staffUser?.role === 'superadmin' ||
    staffUser?.role === 'pimpinan' ||
    staffUser?.role === 'direktur';

  const isPasswordMode = authMode === 'password' && Boolean(passwordToken);

  const handleSaveSantri = async (santri: Santri) => {
    if (!database) return;
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        const saved = await saveServerCollectionItem(passwordToken, 'santri', santri);
        updateDbAndPublic((prev) => ({ ...prev, santri: upsertById(prev.santri, saved) }));
        return;
      }
      const nextList = upsertById(database.santri, santri);
      const saved = await saveSantriDoc(santri, nextList, canUpdateStats);
      updateDbAndPublic((prev) => ({ ...prev, santri: upsertById(prev.santri, saved) }));
    }, `Data santri ${santri.nama} berhasil disimpan.`);
  };

  const handleDeleteSantri = async (id: string) => {
    if (!database) return;
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'santri', id);
      } else {
        const nextList = database.santri.filter((s) => s.id !== id);
        await deleteSantriDoc(id, nextList);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        santri: prev.santri.filter((s) => s.id !== id),
      }));
    }, 'Data santri berhasil dihapus.');
  };

  const handleSaveProgram = async (program: Program) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'programs', program)
          : await saveProgramDoc(program);
      updateDbAndPublic((prev) => ({ ...prev, programs: upsertById(prev.programs, saved) }));
    }, `Program ${program.nama} berhasil disimpan.`);
  };

  const handleDeleteProgram = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'programs', id);
      } else {
        await deleteProgramDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        programs: prev.programs.filter((p) => p.id !== id),
      }));
    }, 'Program berhasil dihapus.');
  };

  const handleSavePembina = async (pembina: Pembina) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'pembina', pembina)
          : await savePembinaDoc(pembina);
      updateDbAndPublic((prev) => ({ ...prev, pembina: upsertById(prev.pembina, saved) }));
    }, `Data pembina ${pembina.nama} berhasil disimpan.`);
  };

  const handleDeletePembina = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'pembina', id);
      } else {
        await deletePembinaDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        pembina: prev.pembina.filter((p) => p.id !== id),
      }));
    }, 'Data pembina berhasil dihapus.');
  };

  const handleSaveInovasi = async (item: Inovasi) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'inovasi', item)
          : await saveInovasiDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, inovasi: upsertById(prev.inovasi, saved) }));
    }, `Karya inovasi ${item.judul} berhasil disimpan.`);
  };

  const handleDeleteInovasi = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'inovasi', id);
      } else {
        await deleteInovasiDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        inovasi: prev.inovasi.filter((i) => i.id !== id),
      }));
    }, 'Karya inovasi berhasil dihapus.');
  };

  const handleSaveJadwal = async (item: Jadwal) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'jadwal', item)
          : await saveJadwalDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, jadwal: upsertById(prev.jadwal, saved) }));
    }, 'Jadwal pembinaan berhasil disimpan.');
  };

  const handleDeleteJadwal = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'jadwal', id);
      } else {
        await deleteJadwalDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        jadwal: prev.jadwal.filter((j) => j.id !== id),
      }));
    }, 'Jadwal pembinaan berhasil dihapus.');
  };

  const handleSaveKehadiran = async (item: Kehadiran) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'kehadiran', item)
          : await saveKehadiranDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, kehadiran: upsertById(prev.kehadiran, saved) }));
    }, 'Presensi pertemuan berhasil disimpan.');
  };

  const handleDeleteKehadiran = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'kehadiran', id);
      } else {
        await deleteKehadiranDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        kehadiran: prev.kehadiran.filter((k) => k.id !== id),
      }));
    }, 'Catatan presensi berhasil dihapus.');
  };

  const handleSavePerkembangan = async (item: Perkembangan) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'perkembangan', item)
          : await savePerkembanganDoc(item);
      updateDbAndPublic((prev) => ({
        ...prev,
        perkembangan: upsertById(prev.perkembangan, saved),
      }));
    }, 'Catatan coaching santri berhasil disimpan.');
  };

  const handleDeletePerkembangan = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'perkembangan', id);
      } else {
        await deletePerkembanganDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        perkembangan: prev.perkembangan.filter((p) => p.id !== id),
      }));
    }, 'Catatan coaching berhasil dihapus.');
  };

  const handleSaveEvent = async (item: EventItem) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'events', item)
          : await saveEventDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, events: upsertById(prev.events, saved) }));
    }, `Agenda ${item.namaEvent} berhasil disimpan.`);
  };

  const handleDeleteEvent = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'events', id);
      } else {
        await deleteEventDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
    }, 'Agenda berhasil dihapus.');
  };

  const handleSavePrestasi = async (item: Prestasi) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'prestasi', item)
          : await savePrestasiDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, prestasi: upsertById(prev.prestasi, saved) }));
    }, `Prestasi ${item.judulPrestasi} berhasil disimpan.`);
  };

  const handleDeletePrestasi = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'prestasi', id);
      } else {
        await deletePrestasiDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        prestasi: prev.prestasi.filter((p) => p.id !== id),
      }));
    }, 'Catatan prestasi berhasil dihapus.');
  };

  const handleSavePenilaian = async (item: Penilaian) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'penilaian', item)
          : await savePenilaianDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, penilaian: upsertById(prev.penilaian, saved) }));
    }, 'Nilai rapor santri berhasil disimpan.');
  };

  const handleDeletePenilaian = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'penilaian', id);
      } else {
        await deletePenilaianDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        penilaian: prev.penilaian.filter((n) => n.id !== id),
      }));
    }, 'Nilai rapor berhasil dihapus.');
  };

  const handleSaveRiwayatWa = async (item: RiwayatWa) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'riwayatWa', item)
          : await saveRiwayatWaDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, riwayatWa: upsertById(prev.riwayatWa, saved) }));
    }, 'Riwayat pengiriman WhatsApp berhasil dicatat.');
  };

  const handleSaveInvite = async (invite: Omit<StaffInvite, 'id'>) => {
    if (isPasswordMode) {
      pushToast('info', 'Kelola undangan Google melalui sesi masuk Google Superadmin.');
      return;
    }
    await runMutation(async () => {
      const saved = await saveStaffInviteDoc(invite);
      setStaffInvites((prev) => upsertById(prev, saved));
    }, `Undangan akses untuk ${invite.email} berhasil disimpan.`);
  };

  const handleDeleteInvite = async (id: string) => {
    if (isPasswordMode) {
      pushToast('info', 'Kelola undangan Google melalui sesi masuk Google Superadmin.');
      return;
    }
    await runMutation(async () => {
      await deleteStaffInviteDoc(id);
      setStaffInvites((prev) => prev.filter((i) => i.id !== id));
    }, 'Undangan akses berhasil dicabut.');
  };

  const handleUpdateStaffUser = async (user: StaffUser) => {
    if (isPasswordMode) {
      pushToast('info', 'Kelola pengguna Google melalui sesi masuk Google Superadmin.');
      return;
    }
    await runMutation(async () => {
      const saved = await saveStaffUserDoc(user);
      setStaffUsers((prev) =>
        prev.map((u) => (u.uid === saved.uid ? saved : u))
      );
    }, `Status akun ${user.nama} diperbarui.`);
  };

  const handleSyncOfficialInvites = async () => {
    if (!database || isPasswordMode) return;
    await runMutation(async () => {
      const updated = await seedOfficialStaffInvites(
        database.settings,
        database.pembina,
        staffInvites
      );
      setStaffInvites(updated);
    }, 'Akun resmi Superadmin, Pimpinan Pondok, Direktur ARTIC, dan Para Pembina berhasil disinkronkan.');
  };

  const handleSaveSettings = async (settings: InstitutionSettings) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerSettings(passwordToken, settings)
          : await saveSettingsDoc(settings);

      if (
        !isPasswordMode &&
        staffUser?.role === 'superadmin' &&
        typeof settings.showTempCredentials === 'boolean'
      ) {
        try {
          await setCredentialsVisibilityApi(null, settings.showTempCredentials);
        } catch {
          // Ignore server sync issue when saving Firestore settings
        }
      }

      if (staffUser?.role === 'superadmin' && typeof saved.showTempCredentials === 'boolean') {
        setShowTempCredentials(saved.showTempCredentials);
        await refreshLoginConfig();
        try {
          const accountsRes = await fetchUserLoginAccounts(passwordToken);
          setUserLoginAccounts(accountsRes.users);
        } catch {
          // Ignore refresh error
        }
      }

      updateDbAndPublic((prev) => ({ ...prev, settings: saved }));
    }, 'Pengaturan lembaga berhasil diperbarui.');
  };

  const handleImportDatabase = async (dataset: ArticDatabase) => {
    if (!staffUser) return;
    setIsSyncing(true);
    try {
      if (isPasswordMode && passwordToken) {
        await syncServerWorkspace(passwordToken, dataset);
      } else {
        await syncDatasetToFirestore(dataset);
      }
      await refreshStaffWorkspace(staffUser);
      pushToast('success', 'Snapshot JSON berhasil diimpor.');
    } catch {
      pushToast('error', 'Gagal mengimpor JSON.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestoreDefaultDataset = async () => {
    if (!staffUser) return;
    setIsSyncing(true);
    try {
      const initial = await fetchInitialArticDataset(passwordToken);
      if (isPasswordMode && passwordToken) {
        await syncServerWorkspace(passwordToken, initial);
      } else {
        await syncDatasetToFirestore(initial);
      }
      await refreshStaffWorkspace(staffUser);
      pushToast('success', 'Dataset default Arrobbani Ganjil 2026/2027 berhasil disinkronkan.');
    } catch {
      pushToast('error', 'Gagal menyinkronkan dataset default.');
    } finally {
      setIsSyncing(false);
    }
  };

  if (loadingInitial) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#0b2f63] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">
            Memuat ARTIC Command Center Arrobbani Wanasaba...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {viewMode === 'workspace' && staffUser && database ? (
        <CommandCenterLayout
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          staffUser={staffUser}
          settings={database.settings}
          isCloudSeeded={isCloudSeeded}
          isSyncing={isSyncing}
          onSeedToCloud={handleSeedToCloud}
          onRefresh={() => refreshStaffWorkspace(staffUser)}
          onOpenPublicPortal={() => {
            if (!isPasswordMode) void refreshPublicPortal();
            setViewMode('public');
          }}
          onOpenLoginPage={() => {
            if (!isPasswordMode) void refreshPublicPortal();
            void refreshLoginConfig();
            setViewMode('login');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSignOut={handleSignOut}
        >
          {activeTab === 'dashboard' && (
            <DashboardView data={database} onNavigate={setActiveTab} />
          )}
          {activeTab === 'santri' && (
            <SantriView
              data={database}
              role={staffUser.role}
              onSaveSantri={handleSaveSantri}
              onDeleteSantri={handleDeleteSantri}
            />
          )}
          {(activeTab === 'programs' ||
            activeTab === 'ekstrakurikuler' ||
            activeTab === 'pembinaan') && (
            <ProgramsView
              data={database}
              role={staffUser.role}
              initialFilter={
                activeTab === 'ekstrakurikuler'
                  ? 'ekstrakurikuler'
                  : activeTab === 'pembinaan'
                    ? 'pembinaan'
                    : 'all'
              }
              onSaveProgram={handleSaveProgram}
              onDeleteProgram={handleDeleteProgram}
            />
          )}
          {activeTab === 'pembina' && (
            <PembinaView
              data={database}
              role={staffUser.role}
              onSavePembina={handleSavePembina}
              onDeletePembina={handleDeletePembina}
            />
          )}
          {activeTab === 'inovasi' && (
            <InovasiView
              data={database}
              role={staffUser.role}
              onSaveInovasi={handleSaveInovasi}
              onDeleteInovasi={handleDeleteInovasi}
            />
          )}
          {activeTab === 'jadwal' && (
            <JadwalView
              data={database}
              role={staffUser.role}
              onSaveJadwal={handleSaveJadwal}
              onDeleteJadwal={handleDeleteJadwal}
            />
          )}
          {activeTab === 'kehadiran' && (
            <KehadiranView
              data={database}
              role={staffUser.role}
              onSaveKehadiran={handleSaveKehadiran}
              onDeleteKehadiran={handleDeleteKehadiran}
            />
          )}
          {activeTab === 'perkembangan' && (
            <PerkembanganView
              data={database}
              role={staffUser.role}
              onSavePerkembangan={handleSavePerkembangan}
              onDeletePerkembangan={handleDeletePerkembangan}
            />
          )}
          {activeTab === 'events' && (
            <EventsView
              data={database}
              role={staffUser.role}
              onSaveEvent={handleSaveEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}
          {activeTab === 'prestasi' && (
            <PrestasiView
              data={database}
              role={staffUser.role}
              onSavePrestasi={handleSavePrestasi}
              onDeletePrestasi={handleDeletePrestasi}
            />
          )}
          {activeTab === 'penilaian' && (
            <PenilaianRaporView
              data={database}
              role={staffUser.role}
              onSavePenilaian={handleSavePenilaian}
              onDeletePenilaian={handleDeletePenilaian}
            />
          )}
          {activeTab === 'whatsapp' && (
            <WhatsappView data={database} onSaveRiwayatWa={handleSaveRiwayatWa} />
          )}
          {activeTab === 'accounts' &&
            (staffUser.role === 'superadmin' ||
              staffUser.role === 'pimpinan' ||
              staffUser.role === 'direktur') && (
              <AccountsView
                staffUser={staffUser}
                staffUsers={staffUsers}
                staffInvites={staffInvites}
                userLoginAccounts={userLoginAccounts}
                showTempCredentials={showTempCredentials}
                data={database}
                onSaveInvite={handleSaveInvite}
                onDeleteInvite={handleDeleteInvite}
                onUpdateStaffUser={handleUpdateStaffUser}
                onSyncOfficialInvites={handleSyncOfficialInvites}
                onToggleTempCredentials={handleToggleTempCredentials}
                onSaveUserLoginAccount={handleSaveUserLoginAccount}
                onDeleteUserLoginAccount={handleDeleteUserLoginAccount}
              />
            )}
          {activeTab === 'settings' &&
            (staffUser.role === 'superadmin' ||
              staffUser.role === 'pimpinan' ||
              staffUser.role === 'direktur') && (
              <SettingsBackupView
                data={database}
                role={staffUser.role}
                isSyncing={isSyncing}
                onSaveSettings={handleSaveSettings}
                onImportDatabase={handleImportDatabase}
                onRestoreDefaultDataset={handleRestoreDefaultDataset}
              />
            )}
        </CommandCenterLayout>
      ) : viewMode === 'public' && staffUser && publicData ? (
        <PublicPortal
          data={publicData}
          staffUser={staffUser}
          onOpenLogin={() => {
            void refreshLoginConfig();
            setViewMode('login');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onEnterWorkspace={() => {
            setViewMode('workspace');
            if (!database) void refreshStaffWorkspace(staffUser);
          }}
        />
      ) : (
        <LoginPage
          institution={loginInstitution}
          agendas={loginAgendas}
          firebaseUser={firebaseUser}
          staffUser={staffUser}
          unauthorizedReason={unauthorizedReason}
          showTempCredentials={showTempCredentials}
          tempAccounts={tempAccounts}
          onPasswordLogin={handlePasswordLogin}
          onSignOutSession={handleSignOut}
          onEnterWorkspace={() => {
            if (staffUser) {
              setViewMode('workspace');
              if (!database) void refreshStaffWorkspace(staffUser);
            }
          }}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArticAppShell />
    </ErrorBoundary>
  );
}
