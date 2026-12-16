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
  deleteLaporanKegiatanDoc,
  deletePembinaDoc,
  deletePenilaianDoc,
  deletePerkembanganDoc,
  deletePrestasiDoc,
  deleteProgramDoc,
  deleteSantriDoc,
  deleteSertifikatDoc,
  deleteStaffInviteDoc,
  loadPublicPortalData,
  loadStaffDatabase,
  resolveStaffUser,
  saveEventDoc,
  saveInovasiDoc,
  saveJadwalDoc,
  saveKehadiranDoc,
  saveLaporanKegiatanDoc,
  savePembinaDoc,
  savePenilaianDoc,
  savePerkembanganDoc,
  savePrestasiDoc,
  saveProgramDoc,
  saveSantriDoc,
  saveSertifikatDoc,
  saveSettingsDoc,
  saveStaffInviteDoc,
  saveStaffUserDoc,
  seedOfficialStaffInvites,
  subscribeToStaffWorkspace,
  syncDatasetToFirestore,
} from './lib/articService';
import {
  ApiHttpError,
  DEFAULT_LOGIN_INSTITUTION,
  deleteServerCollectionItem,
  deleteUserLoginAccountApi,
  fetchLoginConfig,
  fetchServerWorkspace,
  fetchUserLoginAccounts,
  loginSuperadminShortcut,
  loginWithUsernamePassword,
  logoutUserSession,
  revealUserLoginPasswordApi,
  saveServerCollectionItem,
  saveServerSettings,
  saveUserLoginAccountApi,
  setSessionBearerToken,
  syncServerWorkspace,
} from './lib/localAuthClient';
import {
  hasFeatureAccess,
  resolveAllowedFeatures,
  type ArticDatabase,
  type EventItem,
  type FeatureKey,
  type Inovasi,
  type InstitutionSettings,
  type Jadwal,
  type Kehadiran,
  type LaporanKegiatan,
  type LoginAgendaItem,
  type LoginInstitutionInfo,
  type Pembina,
  type Penilaian,
  type Perkembangan,
  type Prestasi,
  type Program,
  type Santri,
  type SertifikatPenghargaan,
  type StaffInvite,
  type StaffUser,
  type UserLoginAccount,
  type UserRole,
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
} from './components/modules/KomunikasiSistemViews';
import { SertifikatView } from './components/modules/SertifikatViews';
import { LaporanKegiatanView } from './components/modules/LaporanKegiatanViews';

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
  const passwordTokenRef = useRef<string | null>(null);
  const [unauthorizedReason, setUnauthorizedReason] = useState<string | null>(null);

  const updatePasswordToken = useCallback((token: string | null) => {
    passwordTokenRef.current = token;
    setPasswordToken(token);
    setSessionBearerToken(token);
  }, []);

  const [superadminShortcutAvailable, setSuperadminShortcutAvailable] = useState<boolean>(false);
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
    setSuperadminShortcutAvailable(cfg.superadminShortcutAvailable);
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
      tokenOverride?: string | null,
      showToastFeedback = false
    ) => {
      const effectiveMode = modeOverride ?? authModeRef.current;
      const effectiveToken =
        tokenOverride !== undefined ? tokenOverride : passwordTokenRef.current;

      setIsSyncing(true);
      try {
        if (effectiveMode === 'password' && effectiveToken) {
          const res = await fetchServerWorkspace(effectiveToken);
          setDatabase(res.database);
          setStaffUsers([]);
          setStaffInvites([]);
          setIsCloudSeeded(true);
          setPublicData(extractPublicPortalData(res.database));

          if (staff.role !== 'pembina' && hasFeatureAccess(staff, 'accounts')) {
            try {
              const accountsRes = await fetchUserLoginAccounts(effectiveToken);
              setUserLoginAccounts(accountsRes.users);
            } catch {
              setUserLoginAccounts([]);
            }
          } else {
            setUserLoginAccounts([]);
          }

          await refreshLoginConfig().catch(() => {});
          if (showToastFeedback) {
            pushToast('success', 'Data ruang kerja berhasil disinkronkan.');
          }
          return;
        }

        const canViewAccounts = staff.role !== 'pembina' && hasFeatureAccess(staff, 'accounts');
        let res = await loadStaffDatabase(canViewAccounts, staff.role === 'superadmin');

        const canAutoSeed =
          staff.role === 'superadmin' ||
          staff.role === 'pimpinan' ||
          staff.role === 'direktur';
        if (!res.isCloudSeeded && canAutoSeed) {
          await syncDatasetToFirestore(res.database);
          res = await loadStaffDatabase(canViewAccounts, staff.role === 'superadmin');
        }

        setDatabase(res.database);
        setStaffUsers(res.staffUsers);
        setStaffInvites(res.staffInvites);
        setIsCloudSeeded(res.isCloudSeeded);
        setPublicData(extractPublicPortalData(res.database));

        if (canViewAccounts) {
          try {
            const accountsRes = await fetchUserLoginAccounts(null);
            setUserLoginAccounts(accountsRes.users);
          } catch {
            setUserLoginAccounts([]);
          }
        } else {
          setUserLoginAccounts([]);
        }

        if (canAutoSeed && hasFeatureAccess(staff, 'settings')) {
          await syncServerWorkspace(null, res.database).catch(() => {});
        }
        await refreshLoginConfig().catch(() => {});

        if (showToastFeedback) {
          pushToast('success', 'Data ruang kerja berhasil disinkronkan.');
        }
      } catch (error) {
        console.error(error);
        if (
          error instanceof ApiHttpError &&
          error.status === 401 &&
          effectiveMode === 'password'
        ) {
          authModeRef.current = null;
          setAuthMode(null);
          updatePasswordToken(null);
          setStaffUser(null);
          setDatabase(null);
          setPublicData(null);
          setUserLoginAccounts([]);
          setViewMode('login');
          pushToast('error', 'Sesi login berakhir, silakan masuk kembali.');
          return;
        }
        pushToast(
          'error',
          error instanceof Error
            ? `Gagal menyinkronkan data: ${error.message}`
            : 'Gagal menyinkronkan data ruang kerja.'
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [pushToast, refreshLoginConfig, updatePasswordToken]
  );

  // Initial load + Auth listener
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      void testFirestoreConnection();
      try {
        const cfg = await fetchLoginConfig();
        if (mounted) {
          setSuperadminShortcutAvailable(cfg.superadminShortcutAvailable);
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
        updatePasswordToken(null);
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
          updatePasswordToken(null);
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

  // Real-time multi-device / multi-account Cloud Firestore sync for Google-authenticated staff
  useEffect(() => {
    if (authMode !== 'google' || !firebaseUser || !staffUser || !isCloudSeeded) {
      return;
    }

    const canViewAccounts =
      staffUser.role !== 'pembina' && hasFeatureAccess(staffUser, 'accounts');
    const unsubscribe = subscribeToStaffWorkspace({
      currentUid: staffUser.uid,
      canViewAccounts,
      onDatabasePatch: (patch) => {
        updateDbAndPublic((prev) => ({
          ...prev,
          ...patch,
        }));
      },
      onSelfUserUpdate: (updatedSelf) => {
        if (!updatedSelf.aktif) {
          void signOutFirebase();
          setStaffUser(null);
          setViewMode('login');
          return;
        }
        setStaffUser(updatedSelf);
      },
      onStaffUsers: (users) => {
        setStaffUsers(users);
      },
      onStaffInvites: (invites) => {
        setStaffInvites(invites);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [authMode, firebaseUser, staffUser, isCloudSeeded, updateDbAndPublic]);

  // Keep activeTab & PublicPortal aligned with user's allowedFeatures
  useEffect(() => {
    if (!staffUser) return;
    if (viewMode === 'public' && !hasFeatureAccess(staffUser, 'publicPortal')) {
      setViewMode('workspace');
      return;
    }
    if (!hasFeatureAccess(staffUser, activeTab)) {
      const allowed = resolveAllowedFeatures(staffUser);
      const tabOrder: WorkspaceTab[] = [
        'dashboard',
        'santri',
        'pembina',
        'ekstrakurikuler',
        'pembinaan',
        'inovasi',
        'jadwal',
        'kehadiran',
        'perkembangan',
        'events',
        'prestasi',
        'penilaian',
        'sertifikat',
        'laporanKegiatan',
        'settings',
        'accounts',
      ];
      const fallbackTab = tabOrder.find((t) => allowed.includes(t as FeatureKey));
      if (fallbackTab && fallbackTab !== activeTab) {
        setActiveTab(fallbackTab);
      }
    }
  }, [staffUser, activeTab, viewMode]);

  // Mirror Cloud Firestore state to Express runtime state so LoginPage agendas & server cache stay fresh
  const lastMirroredJsonRef = useRef<string>('');
  useEffect(() => {
    if (
      authMode !== 'google' ||
      !firebaseUser ||
      !staffUser ||
      staffUser.role === 'pembina' ||
      !hasFeatureAccess(staffUser, 'settings') ||
      !isCloudSeeded ||
      !database
    ) {
      return;
    }

    const serialized = JSON.stringify(database);
    if (serialized === lastMirroredJsonRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      void syncServerWorkspace(null, database)
        .then(() => {
          lastMirroredJsonRef.current = serialized;
          return refreshLoginConfig();
        })
        .catch(() => {
          // Non-fatal mirror sync failure
        });
    }, 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [authMode, firebaseUser, staffUser, isCloudSeeded, database, refreshLoginConfig]);

  const handlePasswordLogin = async (username: string, password: string) => {
    const res = await loginWithUsernamePassword(username, password);
    authModeRef.current = 'password';
    setAuthMode('password');
    updatePasswordToken(res.token);
    setStaffUser(res.user);
    setUnauthorizedReason(null);
    setActiveTab('dashboard');
    setViewMode('workspace');
    if (auth.currentUser) {
      try {
        await signOutFirebase();
      } catch {
        // Ignore Firebase sign-out cleanup error when switching to password session
      }
    }
    await refreshStaffWorkspace(res.user, 'password', res.token);
    pushToast('success', `Selamat datang, ${res.user.nama}.`);
  };

  const handleSuperadminShortcut = async () => {
    const res = await loginSuperadminShortcut();
    authModeRef.current = 'password';
    setAuthMode('password');
    updatePasswordToken(res.token);
    setStaffUser(res.user);
    setUnauthorizedReason(null);
    setActiveTab('dashboard');
    setViewMode('workspace');
    if (auth.currentUser) {
      try {
        await signOutFirebase();
      } catch {
        // Ignore Firebase sign-out cleanup error when switching to superadmin shortcut session
      }
    }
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
    updatePasswordToken(null);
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

  // ==================== SUPERADMIN USER LOGIN ACCOUNTS ====================

  const handleSaveUserLoginAccount = async (payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    allowedFeatures?: FeatureKey[];
    password?: string;
  }) => {
    try {
      const savedUser = await saveUserLoginAccountApi(passwordToken, payload);
      const accountsRes = await fetchUserLoginAccounts(passwordToken);
      setUserLoginAccounts(accountsRes.users);
      if (staffUser && savedUser.id === staffUser.uid) {
        setStaffUser({
          ...staffUser,
          nama: savedUser.nama,
          role: savedUser.role,
          jabatan: savedUser.jabatan,
          pembinaId: savedUser.pembinaId,
          allowedFeatures: savedUser.allowedFeatures,
        });
      }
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

  const handleRevealUserLoginPassword = async (id: string) => {
    try {
      return await revealUserLoginPasswordApi(passwordToken, id);
    } catch (error) {
      console.error(error);
      pushToast(
        'error',
        error instanceof Error ? error.message : 'Gagal menampilkan password akun.'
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

  const canUpdateStats =
    staffUser?.role === 'superadmin' ||
    staffUser?.role === 'pimpinan' ||
    staffUser?.role === 'direktur';

  const isPasswordMode = authMode === 'password' && Boolean(passwordToken);

  // ==================== CRUD HANDLERS ====================
  const runMutation = async (fn: () => Promise<void>, successMsg: string) => {
    try {
      if (!isPasswordMode && !isCloudSeeded && database && canUpdateStats) {
        await syncDatasetToFirestore(database);
        setIsCloudSeeded(true);
      }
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

  const handleSaveSertifikat = async (item: SertifikatPenghargaan) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'sertifikat', item)
          : await saveSertifikatDoc(item);
      updateDbAndPublic((prev) => ({ ...prev, sertifikat: upsertById(prev.sertifikat, saved) }));
    }, `Arsip ${item.jenis.toLowerCase()} "${item.judul}" berhasil disimpan.`);
  };

  const handleDeleteSertifikat = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'sertifikat', id);
      } else {
        await deleteSertifikatDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        sertifikat: prev.sertifikat.filter((s) => s.id !== id),
      }));
    }, 'Arsip sertifikat/penghargaan berhasil dihapus.');
  };

  const handleSaveLaporanKegiatan = async (item: LaporanKegiatan) => {
    await runMutation(async () => {
      const saved =
        isPasswordMode && passwordToken
          ? await saveServerCollectionItem(passwordToken, 'laporanKegiatan', item)
          : await saveLaporanKegiatanDoc(item);
      updateDbAndPublic((prev) => ({
        ...prev,
        laporanKegiatan: upsertById(prev.laporanKegiatan || [], saved),
      }));
    }, `Laporan kegiatan "${item.judul}" berhasil disimpan.`);
  };

  const handleDeleteLaporanKegiatan = async (id: string) => {
    await runMutation(async () => {
      if (isPasswordMode && passwordToken) {
        await deleteServerCollectionItem(passwordToken, 'laporanKegiatan', id);
      } else {
        await deleteLaporanKegiatanDoc(id);
      }
      updateDbAndPublic((prev) => ({
        ...prev,
        laporanKegiatan: (prev.laporanKegiatan || []).filter((l) => l.id !== id),
      }));
    }, 'Laporan kegiatan berhasil dihapus.');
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

      updateDbAndPublic((prev) => ({ ...prev, settings: saved }));
      await refreshLoginConfig();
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
          onSelectTab={(tab) => {
            if (hasFeatureAccess(staffUser, tab)) {
              setActiveTab(tab);
            } else {
              pushToast('info', 'Fitur ini dinonaktifkan untuk akun Anda.');
            }
          }}
          staffUser={staffUser}
          settings={database.settings}
          isCloudSeeded={isCloudSeeded}
          isSyncing={isSyncing}
          onSeedToCloud={handleSeedToCloud}
          onRefresh={() => refreshStaffWorkspace(staffUser, undefined, undefined, true)}
          onOpenPublicPortal={() => {
            if (!hasFeatureAccess(staffUser, 'publicPortal')) {
              pushToast('info', 'Akses Portal Publik tidak diaktifkan untuk akun Anda.');
              return;
            }
            if (!isPasswordMode && !publicData) void refreshPublicPortal();
            setViewMode('public');
          }}
          onOpenLoginPage={() => {
            if (!isPasswordMode && !publicData) void refreshPublicPortal();
            void refreshLoginConfig();
            setViewMode('login');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSignOut={handleSignOut}
        >
          {activeTab === 'dashboard' && hasFeatureAccess(staffUser, 'dashboard') && (
            <DashboardView
              data={database}
              onNavigate={(tab) => {
                if (hasFeatureAccess(staffUser, tab)) {
                  setActiveTab(tab);
                } else {
                  pushToast('info', 'Menu ini belum diaktifkan untuk akun Anda.');
                }
              }}
            />
          )}
          {activeTab === 'santri' && hasFeatureAccess(staffUser, 'santri') && (
            <SantriView
              data={database}
              role={staffUser.role}
              onSaveSantri={handleSaveSantri}
              onDeleteSantri={handleDeleteSantri}
            />
          )}
          {(activeTab === 'programs' ||
            activeTab === 'ekstrakurikuler' ||
            activeTab === 'pembinaan') &&
            hasFeatureAccess(staffUser, activeTab) && (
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
          {activeTab === 'pembina' && hasFeatureAccess(staffUser, 'pembina') && (
            <PembinaView
              data={database}
              role={staffUser.role}
              onSavePembina={handleSavePembina}
              onDeletePembina={handleDeletePembina}
            />
          )}
          {activeTab === 'inovasi' && hasFeatureAccess(staffUser, 'inovasi') && (
            <InovasiView
              data={database}
              role={staffUser.role}
              onSaveInovasi={handleSaveInovasi}
              onDeleteInovasi={handleDeleteInovasi}
            />
          )}
          {activeTab === 'jadwal' && hasFeatureAccess(staffUser, 'jadwal') && (
            <JadwalView
              data={database}
              role={staffUser.role}
              onSaveJadwal={handleSaveJadwal}
              onDeleteJadwal={handleDeleteJadwal}
            />
          )}
          {activeTab === 'kehadiran' && hasFeatureAccess(staffUser, 'kehadiran') && (
            <KehadiranView
              data={database}
              role={staffUser.role}
              onSaveKehadiran={handleSaveKehadiran}
              onDeleteKehadiran={handleDeleteKehadiran}
            />
          )}
          {activeTab === 'perkembangan' && hasFeatureAccess(staffUser, 'perkembangan') && (
            <PerkembanganView
              data={database}
              role={staffUser.role}
              onSavePerkembangan={handleSavePerkembangan}
              onDeletePerkembangan={handleDeletePerkembangan}
            />
          )}
          {activeTab === 'events' && hasFeatureAccess(staffUser, 'events') && (
            <EventsView
              data={database}
              role={staffUser.role}
              onSaveEvent={handleSaveEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}
          {activeTab === 'prestasi' && hasFeatureAccess(staffUser, 'prestasi') && (
            <PrestasiView
              data={database}
              role={staffUser.role}
              onSavePrestasi={handleSavePrestasi}
              onDeletePrestasi={handleDeletePrestasi}
            />
          )}
          {activeTab === 'penilaian' && hasFeatureAccess(staffUser, 'penilaian') && (
            <PenilaianRaporView
              data={database}
              role={staffUser.role}
              onSavePenilaian={handleSavePenilaian}
              onDeletePenilaian={handleDeletePenilaian}
            />
          )}
          {activeTab === 'sertifikat' && hasFeatureAccess(staffUser, 'sertifikat') && (
            <SertifikatView
              data={database}
              role={staffUser.role}
              onSaveSertifikat={handleSaveSertifikat}
              onDeleteSertifikat={handleDeleteSertifikat}
            />
          )}
          {activeTab === 'laporanKegiatan' && hasFeatureAccess(staffUser, 'laporanKegiatan') && (
            <LaporanKegiatanView
              data={database}
              staffUser={staffUser}
              onSaveLaporan={handleSaveLaporanKegiatan}
              onDeleteLaporan={handleDeleteLaporanKegiatan}
            />
          )}
          {activeTab === 'accounts' &&
            hasFeatureAccess(staffUser, 'accounts') &&
            (staffUser.role === 'superadmin' ||
              staffUser.role === 'pimpinan' ||
              staffUser.role === 'direktur') && (
              <AccountsView
                staffUser={staffUser}
                staffUsers={staffUsers}
                staffInvites={staffInvites}
                userLoginAccounts={userLoginAccounts}
                data={database}
                onSaveInvite={handleSaveInvite}
                onDeleteInvite={handleDeleteInvite}
                onUpdateStaffUser={handleUpdateStaffUser}
                onSyncOfficialInvites={handleSyncOfficialInvites}
                onSaveUserLoginAccount={handleSaveUserLoginAccount}
                onRevealUserPassword={handleRevealUserLoginPassword}
                onDeleteUserLoginAccount={handleDeleteUserLoginAccount}
              />
            )}
          {activeTab === 'settings' &&
            hasFeatureAccess(staffUser, 'settings') &&
            (staffUser.role === 'superadmin' ||
              staffUser.role === 'pimpinan' ||
              staffUser.role === 'direktur') && (
              <SettingsBackupView
                data={database}
                isSyncing={isSyncing}
                onSaveSettings={handleSaveSettings}
                onImportDatabase={handleImportDatabase}
                onRestoreDefaultDataset={handleRestoreDefaultDataset}
              />
            )}
        </CommandCenterLayout>
      ) : viewMode === 'public' &&
        staffUser &&
        hasFeatureAccess(staffUser, 'publicPortal') &&
        publicData ? (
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
          superadminShortcutAvailable={superadminShortcutAvailable}
          onPasswordLogin={handlePasswordLogin}
          onSuperadminShortcut={handleSuperadminShortcut}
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
