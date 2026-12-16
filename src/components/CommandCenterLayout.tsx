import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  CloudUpload,
  Compass,
  Database,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Layers,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { hasFeatureAccess, type InstitutionSettings, type StaffUser } from '../types/artic';
import {
  ArticSubmenuMark,
  WaterWaveHeader,
} from './ui/AmbientVisuals';

export type WorkspaceTab =
  | 'dashboard'
  | 'santri'
  | 'pembina'
  | 'ekstrakurikuler'
  | 'pembinaan'
  | 'programs'
  | 'inovasi'
  | 'jadwal'
  | 'kehadiran'
  | 'perkembangan'
  | 'events'
  | 'prestasi'
  | 'penilaian'
  | 'sertifikat'
  | 'laporanKegiatan'
  | 'accounts'
  | 'settings';

interface SubMenuItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

interface DropdownMenuGroup {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: SubMenuItem[];
}

const DROPDOWN_GROUPS: DropdownMenuGroup[] = [
  {
    key: 'basis-data',
    label: 'Basis Data',
    icon: Database,
    items: [
      { id: 'santri', label: 'Santri', icon: Users },
      { id: 'pembina', label: 'Pembina', icon: UserCheck },
      { id: 'ekstrakurikuler', label: 'Ekstrakurikuler', icon: Sparkles },
      { id: 'pembinaan', label: 'Program Pembinaan', icon: Compass },
    ],
  },
  {
    key: 'pembinaan-inovasi',
    label: 'Pembinaan & Inovasi',
    icon: Layers,
    items: [
      { id: 'inovasi', label: 'Inovasi & Karya', icon: FlaskConical },
      { id: 'jadwal', label: 'Jadwal Mingguan', icon: CalendarClock },
      { id: 'kehadiran', label: 'Presensi & Keaktifan', icon: ClipboardCheck },
      { id: 'perkembangan', label: 'Catatan Coaching', icon: TrendingUp },
    ],
  },
  {
    key: 'prestasi-rapor',
    label: 'Prestasi & Pelaporan',
    icon: Award,
    items: [
      { id: 'events', label: 'Agenda & Pengutusan', icon: BookOpen },
      { id: 'prestasi', label: 'Rekam Prestasi', icon: Award },
      { id: 'penilaian', label: 'Penilaian & Rapor', icon: FileSpreadsheet },
      { id: 'sertifikat', label: 'Sertifikat & Penghargaan', icon: FileBadge2 },
      { id: 'laporanKegiatan', label: 'Laporan Kegiatan', icon: FileText },
    ],
  },
];

export function CommandCenterLayout({
  activeTab,
  onSelectTab,
  staffUser,
  settings,
  isCloudSeeded,
  isSyncing,
  onSeedToCloud,
  onRefresh,
  onOpenPublicPortal,
  onOpenLoginPage,
  onSignOut,
  children,
}: {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  staffUser: StaffUser;
  settings: InstitutionSettings;
  isCloudSeeded: boolean;
  isSyncing: boolean;
  onSeedToCloud: () => void;
  onRefresh: () => void;
  onOpenPublicPortal: () => void;
  onOpenLoginPage?: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'basis-data': true,
    'pembinaan-inovasi': false,
    'prestasi-rapor': false,
    pengaturan: true,
  });

  const canManageSystem =
    staffUser.role === 'superadmin' ||
    staffUser.role === 'pimpinan' ||
    staffUser.role === 'direktur';
  const canOpenSettings = canManageSystem && hasFeatureAccess(staffUser, 'settings');
  const canOpenAccounts = canManageSystem && hasFeatureAccess(staffUser, 'accounts');
  const canOpenPublicPortal = hasFeatureAccess(staffUser, 'publicPortal');

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allTabLabels: Record<WorkspaceTab, string> = {
    dashboard: 'Dashboard Eksekutif',
    santri: 'Basis Data · Santri',
    pembina: 'Basis Data · Pembina',
    ekstrakurikuler: 'Basis Data · Ekstrakurikuler',
    pembinaan: 'Basis Data · Program Pembinaan',
    programs: 'Program & Indikator',
    inovasi: 'Inovasi & Karya',
    jadwal: 'Jadwal Mingguan',
    kehadiran: 'Presensi & Keaktifan Santri',
    perkembangan: 'Catatan Coaching',
    events: 'Agenda & Pengutusan',
    prestasi: 'Rekam Prestasi',
    penilaian: 'Penilaian & Rapor',
    sertifikat: 'Sertifikat, Piagam & Penghargaan',
    laporanKegiatan: 'Laporan Kegiatan',
    accounts: 'Pengaturan · Akun & Akses',
    settings: 'Pengaturan · Lembaga & Backup',
  };

  const currentTabLabel = allTabLabels[activeTab] || 'Dashboard Eksekutif';

  const roleDisplay =
    staffUser.role === 'superadmin'
      ? 'Superadmin'
      : staffUser.role === 'pimpinan'
        ? 'Pimpinan Pondok'
        : staffUser.role === 'direktur'
          ? 'Direktur ARTIC'
          : 'Pembina / Pelatih';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white text-slate-800">
      {/* Mobile Drawer Close Header */}
      <div className="lg:hidden px-4 py-3 border-b border-slate-200/75 shrink-0 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">Menu Navigasi</span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Simple, Clean Website Dropdown Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {hasFeatureAccess(staffUser, 'dashboard') && (
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left ${
              activeTab === 'dashboard'
                ? 'bg-[#0b2f63] text-white'
                : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
            }`}
          >
            <BarChart3
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'dashboard' ? 'text-sky-200' : 'text-slate-500'
              }`}
            />
            <span className="truncate">Dashboard Utama</span>
          </button>
        )}

        {DROPDOWN_GROUPS.map((grp) => {
          const visibleItems = grp.items.filter((item) =>
            hasFeatureAccess(staffUser, item.id)
          );
          if (visibleItems.length === 0) return null;
          const GroupIcon = grp.icon;
          const isOpen = Boolean(openGroups[grp.key]);
          const hasActiveChild = visibleItems.some((item) => item.id === activeTab);
          return (
            <div key={grp.key} className="pt-2 mt-2 border-t border-slate-200/75">
              <button
                type="button"
                onClick={() => toggleGroup(grp.key)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-semibold rounded-lg transition-colors text-left ${
                  hasActiveChild ? 'text-[#0b2f63]' : 'text-slate-800'
                } hover:bg-slate-100/70`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <GroupIcon className="w-4 h-4 shrink-0 text-slate-500" />
                  <span className="truncate">{grp.label}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-slate-700' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="ml-4 pl-2.5 border-l border-slate-200/75 space-y-0.5 mt-1">
                  {visibleItems.map((item) => {
                    const active =
                      activeTab === item.id ||
                      (activeTab === 'programs' && item.id === 'pembinaan');
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                          active
                            ? 'bg-[#0b2f63] text-white font-medium'
                            : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                        }`}
                      >
                        <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Dropdown Pengaturan */}
        <div className="pt-2 mt-2 border-t border-slate-200/75">
          <button
            type="button"
            onClick={() => toggleGroup('pengaturan')}
            aria-expanded={Boolean(openGroups.pengaturan)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-semibold rounded-lg transition-colors text-left ${
              activeTab === 'settings' || activeTab === 'accounts'
                ? 'text-[#0b2f63]'
                : 'text-slate-800'
            } hover:bg-slate-100/70`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Settings className="w-4 h-4 shrink-0 text-slate-500" />
              <span className="truncate">Pengaturan</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openGroups.pengaturan ? 'rotate-180 text-slate-700' : ''
              }`}
            />
          </button>

          {openGroups.pengaturan && (
            <div className="ml-4 pl-2.5 border-l border-slate-200/75 space-y-0.5 mt-1">
              {canOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('settings');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                    activeTab === 'settings'
                      ? 'bg-[#0b2f63] text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">Identitas &amp; Backup</span>
                </button>
              )}
              {canOpenAccounts && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('accounts');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                    activeTab === 'accounts'
                      ? 'bg-[#0b2f63] text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">Akun &amp; Hak Akses</span>
                </button>
              )}
              {canOpenPublicPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPublicPortal();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] text-slate-700 hover:bg-slate-100/70 hover:text-slate-900 transition-colors text-left"
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">Lihat Portal Publik</span>
                </button>
              )}
              {onOpenLoginPage && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenLoginPage();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] text-slate-700 hover:bg-slate-100/70 hover:text-[#0b2f63] transition-colors text-left"
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">Halaman Utama (Login)</span>
                </button>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Account Footer */}
      <div className="px-4 py-3.5 border-t border-slate-200/75 bg-slate-50/40 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">{staffUser.nama}</p>
          <p className="text-[11px] text-slate-500 truncate">
            {roleDisplay} · {staffUser.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-white border border-rose-200/75 hover:bg-rose-50 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Sesi
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col text-slate-900">
      {/* Full-Width Navy Header with Animated Water-Wave White Two-Logo Box */}
      <div className="sticky top-0 z-30 no-print">
        <WaterWaveHeader
          leftSlot={
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden p-2 text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          }
          pesantrenName={settings.namaPesantren}
          periodeLabel={`Semester ${settings.semesterAktif} ${settings.tahunAjaranAktif}`}
          rightAction={
            <button
              type="button"
              onClick={onRefresh}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sinkronkan</span>
            </button>
          }
        />
      </div>

      <div className="flex-1 flex">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-[272px] shrink-0 bg-white border-r border-slate-200/75 sticky top-[78px] h-[calc(100vh-78px)] z-20 no-print">
          {SidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-slate-900/45 flex no-print"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              className="w-[280px] bg-white h-full border-r border-slate-200/75 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {SidebarContent}
            </aside>
          </div>
        )}

        {/* Main White Content Viewport */}
        <div className="flex-1 min-w-0 flex flex-col bg-white">
          {/* Contextual Breadcrumb Strip */}
          <div className="border-b border-slate-200/75 bg-slate-50/60 px-6 py-2.5 flex items-center justify-between text-xs text-slate-500 no-print">
            <div className="flex items-center gap-2 min-w-0">
              <span>ARTIC Command Center</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{currentTabLabel}</span>
            </div>
            <span className="font-mono tabular-nums hidden sm:inline">
              {settings.semesterAktif} · {settings.tahunAjaranAktif}
            </span>
          </div>

          {/* Cloud Seed Onboarding Banner */}
          {!isCloudSeeded && canManageSystem && (
            <div className="bg-amber-50 border-b border-amber-200/75 px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="text-xs text-amber-950">
                <span className="font-semibold">Database Cloud Firestore masih kosong.</span> Saat ini
                menampilkan pratinjau dataset Arrobbani Ganjil 2026/2027. Simpan dataset ini ke
                Firestore agar seluruh pembina dapat berkolaborasi secara online.
              </div>
              <button
                type="button"
                onClick={onSeedToCloud}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {isSyncing ? 'Menyimpan ke Cloud...' : 'Simpan Dataset Awal ke Cloud'}
              </button>
            </div>
          )}

          <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto bg-white print-container">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
