import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  Compass,
  Database,
  FlaskConical,
  Home,
  Layers,
  LogIn,
  MapPin,
  Menu,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { PublicPortalData } from '../lib/defaultData';
import type { StaffUser } from '../types/artic';
import {
  ArticSubmenuMark,
  WaterWaveHeader,
  YPPA_LOGO_SRC,
} from './ui/AmbientVisuals';
import { StatusTag } from './ui/SharedUI';
import { MediaGalleryStrip } from './ui/MediaManager';

type PublicSectionKey =
  | 'ringkasan'
  | 'santri-ringkas'
  | 'pembina'
  | 'ekstrakurikuler'
  | 'pembinaan'
  | 'inovasi'
  | 'prestasi'
  | 'agenda'
  | 'pengaturan-lembaga';

export function PublicPortal({
  data,
  staffUser,
  onOpenLogin,
  onEnterWorkspace,
}: {
  data: PublicPortalData;
  staffUser: StaffUser | null;
  onOpenLogin: () => void;
  onEnterWorkspace: () => void;
}) {
  const [programFilter, setProgramFilter] = useState<'all' | 'pembinaan' | 'ekstrakurikuler'>('all');
  const [prestasiFilter, setPrestasiFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNav, setActiveNav] = useState<PublicSectionKey>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'basis-data': true,
    'inovasi-prestasi': true,
    pengaturan: true,
  });

  const pembinaMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of data.pembinaPublic) map[p.id] = p.nama;
    return map;
  }, [data.pembinaPublic]);

  const programMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const pr of data.programs) map[pr.id] = pr.nama;
    return map;
  }, [data.programs]);

  const jadwalByProgram = useMemo(() => {
    const map: Record<string, string> = {};
    for (const j of data.jadwal) {
      map[j.programId] = `${j.hari}, ${j.jamMulai}–${j.jamSelesai} · ${j.lokasi}`;
    }
    return map;
  }, [data.jadwal]);

  const filteredPrograms = useMemo(() => {
    return data.programs.filter((p) => {
      if (programFilter !== 'all' && p.jenis !== programFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.nama.toLowerCase().includes(q) ||
          p.bidang.toLowerCase().includes(q) ||
          p.kode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.programs, programFilter, searchQuery]);

  const tingkatOptions = useMemo(() => {
    const set = new Set(data.prestasi.map((p) => p.tingkat));
    return ['Semua', ...Array.from(set)];
  }, [data.prestasi]);

  const filteredPrestasi = useMemo(() => {
    return data.prestasi
      .filter((p) => (prestasiFilter === 'Semua' ? true : p.tingkat === prestasiFilter))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [data.prestasi, prestasiFilter]);

  const activeEvents = useMemo(() => {
    return [...data.events].sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
  }, [data.events]);

  const featuredEvent = activeEvents[0];
  const featuredInovasi = data.inovasi[0];

  const handlePrimaryCta = () => {
    if (staffUser) {
      onEnterWorkspace();
    } else {
      onOpenLogin();
    }
  };

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const navigateSection = (key: PublicSectionKey) => {
    setActiveNav(key);
    setMobileMenuOpen(false);
    let targetId: string = key;
    if (key === 'ekstrakurikuler') {
      setProgramFilter('ekstrakurikuler');
      targetId = 'program';
    } else if (key === 'pembinaan') {
      setProgramFilter('pembinaan');
      targetId = 'program';
    } else if (key === 'santri-ringkas') {
      targetId = 'santri-ringkas';
    }
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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

      {/* Simple, Clean Website Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <button
          type="button"
          onClick={() => navigateSection('ringkasan')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left ${
            activeNav === 'ringkasan'
              ? 'bg-[#0b2f63] text-white'
              : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
          }`}
        >
          <Home
            className={`w-4 h-4 shrink-0 ${
              activeNav === 'ringkasan' ? 'text-sky-200' : 'text-slate-500'
            }`}
          />
          <span className="truncate">Beranda Utama</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenLogin();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-slate-100/70 hover:text-[#0b2f63] transition-colors text-left"
        >
          <LogIn className="w-4 h-4 shrink-0 text-slate-500" />
          <span className="truncate">Halaman Utama · Login</span>
        </button>

        {/* Dropdown: Basis Data */}
        <div className="pt-2 mt-2 border-t border-slate-200/75">
          <button
            type="button"
            onClick={() => toggleGroup('basis-data')}
            aria-expanded={Boolean(openGroups['basis-data'])}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold text-slate-800 hover:bg-slate-100/70 transition-colors text-left"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Database className="w-4 h-4 shrink-0 text-slate-500" />
              <span className="truncate">Basis Data</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openGroups['basis-data'] ? 'rotate-180 text-slate-700' : ''
              }`}
            />
          </button>
          {openGroups['basis-data'] && (
            <div className="ml-4 pl-2.5 border-l border-slate-200/75 space-y-0.5 mt-1">
              {(
                [
                  ['santri-ringkas', 'Santri'],
                  ['pembina', 'Pembina'],
                  ['ekstrakurikuler', 'Ekstrakurikuler'],
                  ['pembinaan', 'Program Pembinaan'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => navigateSection(key)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                    activeNav === key
                      ? 'bg-[#0b2f63] text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dropdown: Inovasi & Prestasi */}
        <div className="pt-2 mt-2 border-t border-slate-200/75">
          <button
            type="button"
            onClick={() => toggleGroup('inovasi-prestasi')}
            aria-expanded={Boolean(openGroups['inovasi-prestasi'])}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold text-slate-800 hover:bg-slate-100/70 transition-colors text-left"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Layers className="w-4 h-4 shrink-0 text-slate-500" />
              <span className="truncate">Inovasi &amp; Prestasi</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openGroups['inovasi-prestasi'] ? 'rotate-180 text-slate-700' : ''
              }`}
            />
          </button>
          {openGroups['inovasi-prestasi'] && (
            <div className="ml-4 pl-2.5 border-l border-slate-200/75 space-y-0.5 mt-1">
              {(
                [
                  ['inovasi', 'Inovasi & Karya'],
                  ['prestasi', 'Rekam Prestasi'],
                  ['agenda', 'Agenda & Pengutusan'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => navigateSection(key)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                    activeNav === key
                      ? 'bg-[#0b2f63] text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dropdown: Pengaturan */}
        <div className="pt-2 mt-2 border-t border-slate-200/75">
          <button
            type="button"
            onClick={() => toggleGroup('pengaturan')}
            aria-expanded={Boolean(openGroups.pengaturan)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold text-slate-800 hover:bg-slate-100/70 transition-colors text-left"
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
              <button
                type="button"
                onClick={() => navigateSection('pengaturan-lembaga')}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left ${
                  activeNav === 'pengaturan-lembaga'
                    ? 'bg-[#0b2f63] text-white font-medium'
                    : 'text-slate-700 hover:bg-slate-100/70 hover:text-slate-900'
                }`}
              >
                <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                <span className="truncate">Profil Lembaga</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLogin();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] text-slate-700 hover:bg-slate-100/70 hover:text-[#0b2f63] transition-colors text-left"
              >
                <ArticSubmenuMark className="w-4 h-4 shrink-0" />
                <span className="truncate">Halaman Utama (Login)</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      <div className="px-4 py-3.5 border-t border-slate-200/75 bg-slate-50/40 space-y-2.5 shrink-0">
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Semester {data.settings.semesterAktif} · TA {data.settings.tahunAjaranAktif}
        </p>
        <button
          type="button"
          onClick={handlePrimaryCta}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg transition-colors"
        >
          <LogIn className="w-3.5 h-3.5" />
          {staffUser ? 'Buka Workspace' : 'Masuk Command Center'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col text-slate-900">
      {/* Full-Width Navy Header with White Water-Wave Two-Logo Box */}
      <div className="sticky top-0 z-30">
        <WaterWaveHeader
          leftSlot={
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          }
          pesantrenName={data.settings.namaPesantren}
          periodeLabel={`Semester ${data.settings.semesterAktif} ${data.settings.tahunAjaranAktif}`}
          rightAction={
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-sky-50 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              {staffUser ? 'Buka Workspace' : 'Masuk Pengurus'}
            </button>
          }
        />
      </div>

      <div className="flex-1 flex">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-[272px] shrink-0 bg-white border-r border-slate-200/75 sticky top-[78px] h-[calc(100vh-78px)] z-20">
          {SidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-slate-900/45 flex"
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

        {/* Main White Content Area */}
        <main className="flex-1 min-w-0 bg-white">
          {/* Hero Utama Section with YPPA Main Logo */}
          <section id="ringkasan" className="px-5 sm:px-8 pt-8 pb-6 border-b border-slate-200/75">
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Hero Card */}
                <div className="lg:col-span-7 bg-slate-50/70 border border-slate-200/75 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-4 mb-5">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-slate-200/75 p-1.5 shrink-0 flex items-center justify-center shadow-sm">
                        <img
                          src={YPPA_LOGO_SRC}
                          alt="Logo Yayasan Ponpes Arrobbani Wanasaba"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-emerald-800">
                          {data.settings.namaPesantren}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Semester {data.settings.semesterAktif} · Tahun Ajaran{' '}
                          {data.settings.tahunAjaranAktif}
                        </p>
                      </div>
                    </div>

                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-[1.14] [text-wrap:balance] mb-4">
                      Manajemen Talenta, Pembinaan Prestasi &amp; Inovasi Santri
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      Pusat kendali Arrobbani Talent &amp; Innovation Center (ARTIC) untuk memetakan
                      bakat santri SMP dan SMK, mengawal pembinaan olimpiade sains, Al-Qur&apos;an,
                      ekstrakurikuler, serta mendokumentasikan karya inovasi dan rekam prestasi.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handlePrimaryCta}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{staffUser ? 'Masuk ke Workspace' : 'Akses Command Center'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection('pembinaan')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Jelajahi Basis Data
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-200/75 flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-slate-600">
                      <div>
                        <span className="text-slate-400">Pimpinan Pondok: </span>
                        <span className="font-semibold text-slate-800">
                          {data.settings.namaPimpinan}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Koordinator ARTIC: </span>
                        <span className="font-semibold text-slate-800">
                          {data.settings.namaKoordinatorArtic}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Sorotan Operasional Card */}
                <div className="lg:col-span-5 bg-white border border-slate-200/75 rounded-2xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-200/75 pb-3">
                      <span className="text-sm font-semibold text-slate-900">
                        Sorotan Operasional Terkini
                      </span>
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        TA {data.settings.tahunAjaranAktif}
                      </span>
                    </div>

                    {featuredEvent && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {featuredEvent.jenis} · Tingkat {featuredEvent.tingkat}
                          </span>
                          <StatusTag
                            label={featuredEvent.status}
                            tone={featuredEvent.status === 'Berlangsung' ? 'emerald' : 'amber'}
                          />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 leading-snug">
                          {featuredEvent.namaEvent}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {featuredEvent.tanggalMulai} s.d. {featuredEvent.tanggalSelesai} ·{' '}
                          {featuredEvent.lokasi}
                        </p>
                      </div>
                    )}

                    {featuredInovasi && (
                      <div className="pt-4 border-t border-slate-200/75 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            Karya Inovasi · {featuredInovasi.kodeKarya}
                          </span>
                          <StatusTag label={featuredInovasi.tahap} tone="sky" />
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                          {featuredInovasi.judul}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {featuredInovasi.dampakKarya}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/75 flex items-center justify-between text-xs text-slate-500">
                    <span>Wanasaba, Lombok Timur, NTB</span>
                    <button
                      type="button"
                      onClick={() => navigateSection('agenda')}
                      className="font-semibold text-[#0b2f63] hover:underline underline-offset-4"
                    >
                      Lihat Semua Agenda
                    </button>
                  </div>
                </div>
              </div>

              {/* 4-Column KPI Strip */}
              <div
                id="santri-ringkas"
                className="bg-slate-50/70 border border-slate-200/75 rounded-2xl p-6 grid grid-cols-2 lg:grid-cols-4 gap-6"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <Users className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Basis Data Santri</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {data.metadata.totalSantri}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {data.metadata.totalPutra ?? 0} Putra · {data.metadata.totalPutri ?? 0} Putri
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <Compass className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Program &amp; Ekskul</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {data.programs.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {data.programs.filter((p) => p.jenis === 'pembinaan').length} Pembinaan ·{' '}
                    {data.programs.filter((p) => p.jenis === 'ekstrakurikuler').length}{' '}
                    Ekstrakurikuler
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <Award className="w-3.5 h-3.5 text-amber-700" />
                    <span>Prestasi Terverifikasi</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {data.prestasi.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Tingkat Desa hingga Nasional</p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <FlaskConical className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Inovasi &amp; Pembina</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {data.inovasi.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {data.pembinaPublic.length} Pembina &amp; Pelatih Aktif
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Program Pembinaan & Ekstrakurikuler Section */}
          <section id="program" className="px-5 sm:px-8 py-10 border-b border-slate-200/75">
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {programFilter === 'ekstrakurikuler'
                      ? 'Basis Data Ekstrakurikuler'
                      : programFilter === 'pembinaan'
                        ? 'Basis Data Program Pembinaan'
                        : 'Program Pembinaan & Ekstrakurikuler'}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Jalur pengembangan kompetensi akademik, Al-Qur&apos;an, seni Islam, dan teknologi
                    santri.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari program atau bidang..."
                      className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300/75 rounded-lg focus:outline-none focus:border-[#0b2f63]"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/75">
                    {(
                      [
                        ['all', 'Semua'],
                        ['pembinaan', 'Program Pembinaan'],
                        ['ekstrakurikuler', 'Ekstrakurikuler'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setProgramFilter(key)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          programFilter === key
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPrograms.map((prg) => (
                  <article
                    key={prg.id}
                    className="bg-white border border-slate-200/75 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300/75 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                        <span className="font-mono font-semibold text-emerald-800">{prg.kode}</span>
                        <span>
                          {prg.jenis === 'pembinaan' ? 'Program Pembinaan' : 'Ekstrakurikuler'} ·{' '}
                          {prg.bidang}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 mb-1.5">{prg.nama}</h3>
                      {prg.deskripsi && (
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {prg.deskripsi}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100/75 space-y-1 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Pembina</span>
                        <span className="font-medium text-slate-800 truncate max-w-[190px]">
                          {pembinaMap[prg.pembinaId] || 'Tim Pembina ARTIC'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Kuota</span>
                        <span className="font-mono tabular-nums text-slate-800">
                          {prg.kuota} santri
                        </span>
                      </div>
                      {jadwalByProgram[prg.id] && (
                        <div className="text-[11px] text-slate-500 pt-1">
                          {jadwalByProgram[prg.id]}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* Innovation Showcase Section */}
          <section id="inovasi" className="px-5 sm:px-8 py-10 bg-slate-50/50 border-b border-slate-200/75">
            <div className="max-w-6xl mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Portofolio Inovasi &amp; Karya Santri
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Dokumentasi riset terapan, prototipe IoT, dan media dakwah kreatif karya santri
                  Arrobbani.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {data.inovasi.map((inv) => {
                  const authors = (inv.santriIds || [])
                    .map((sid) => data.santriNameLookup[sid] || sid)
                    .join(', ');
                  return (
                    <article
                      key={inv.id}
                      className="bg-white border border-slate-200/75 rounded-2xl p-6 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-xs font-mono text-slate-500">
                            {inv.kodeKarya} · {inv.tahun}
                          </span>
                          <StatusTag
                            label={inv.tahap}
                            tone={
                              inv.tahap === 'Kompetisi'
                                ? 'emerald'
                                : inv.tahap === 'Implementasi'
                                  ? 'sky'
                                  : 'amber'
                            }
                          />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 leading-snug mb-2">
                          {inv.judul}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed mb-3">
                          {inv.deskripsi}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-200/75 space-y-1.5 text-xs">
                        {inv.dampakKarya && (
                          <p className="text-emerald-900 font-medium leading-relaxed">
                            Dampak: {inv.dampakKarya}
                          </p>
                        )}
                        <p className="text-slate-500">
                          Tim: <span className="text-slate-700 font-medium">{authors || '-'}</span>
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Prestasi Table Section */}
          <section id="prestasi" className="px-5 sm:px-8 py-10 border-b border-slate-200/75">
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Rekam Jejak Prestasi Santri
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Daftar capaian kejuaraan resmi dan piagam penghargaan santri Arrobbani Wanasaba.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/75">
                  {tingkatOptions.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setPrestasiFilter(lvl)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        prestasiFilter === lvl
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200/75 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/75 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Tanggal</th>
                        <th className="py-3 px-4">Santri</th>
                        <th className="py-3 px-4">Kejuaraan &amp; Kategori</th>
                        <th className="py-3 px-4">Peringkat</th>
                        <th className="py-3 px-4">Tingkat</th>
                        <th className="py-3 px-4">Penyelenggara</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/75 text-sm">
                      {filteredPrestasi.map((prs) => (
                        <tr key={prs.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {prs.tanggal}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {data.santriNameLookup[prs.santriId] || prs.santriId}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{prs.judulPrestasi}</div>
                            <div className="text-xs text-slate-500">
                              {prs.kategori} · No: {prs.noSertifikat || '-'}
                            </div>
                            <MediaGalleryStrip
                              fotoJuaraUrl={prs.fotoJuaraUrl}
                              fotoJuaraTitle={`Foto Juara · ${data.santriNameLookup[prs.santriId] || prs.judulPrestasi}`}
                              attachments={prs.mediaDokumentasi}
                              compact
                            />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusTag label={prs.peringkat} tone="emerald" />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                            {prs.tingkat}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{prs.penyelenggara}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* Agenda & Pembina Section */}
          <section id="agenda" className="px-5 sm:px-8 py-10 bg-slate-50/50 border-b border-slate-200/75">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Agenda &amp; Pengutusan Delegasi
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Jadwal kegiatan internal, karantina pembinaan, dan pengutusan lomba resmi.
                  </p>
                </div>

                <div className="divide-y divide-slate-200/75 bg-white border border-slate-200/75 rounded-2xl overflow-hidden">
                  {activeEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{ev.jenis}</span>
                          <span aria-hidden="true">·</span>
                          <span>Tingkat {ev.tingkat}</span>
                          <span aria-hidden="true">·</span>
                          <span>{programMap[ev.programId] || 'Lintas Program'}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">{ev.namaEvent}</h3>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {ev.tanggalMulai}
                            {ev.tanggalSelesai && ev.tanggalSelesai !== ev.tanggalMulai
                              ? ` – ${ev.tanggalSelesai}`
                              : ''}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {ev.lokasi}
                          </span>
                        </div>
                        {ev.targetHasil && (
                          <p className="text-xs text-slate-500 pt-1">Target: {ev.targetHasil}</p>
                        )}
                        <MediaGalleryStrip attachments={ev.mediaDokumentasi} compact />
                      </div>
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
                    </div>
                  ))}
                </div>
              </div>

              <div id="pembina" className="lg:col-span-5 space-y-5">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Basis Data Pembina &amp; Pelatih
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Tenaga pendidik resmi bidang prestasi dan ekstrakurikuler ARTIC.
                  </p>
                </div>

                <div className="divide-y divide-slate-200/75 bg-white border border-slate-200/75 rounded-2xl overflow-hidden">
                  {data.pembinaPublic.map((p) => (
                    <div key={p.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{p.nama}</h3>
                        <span className="text-xs text-emerald-800 font-medium whitespace-nowrap">
                          {p.peran}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{p.bidangKeahlian}</p>
                      {p.pendidikan && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{p.pendidikan}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Pengaturan & Profil Lembaga Card */}
          <section id="pengaturan-lembaga" className="px-5 sm:px-8 py-10 bg-white">
            <div className="max-w-6xl mx-auto bg-slate-50 border border-slate-200/75 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-white border border-slate-200/75 p-1.5 shrink-0 flex items-center justify-center">
                  <img
                    src={YPPA_LOGO_SRC}
                    alt="Logo YPPA"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1 text-xs text-slate-600">
                  <h3 className="text-base font-bold text-slate-900">
                    {data.settings.namaPesantren}
                  </h3>
                  <p>{data.settings.alamatPesantren}</p>
                  <p className="text-slate-700 pt-1">
                    Pimpinan: <span className="font-semibold">{data.settings.namaPimpinan}</span> ·
                    Koordinator ARTIC:{' '}
                    <span className="font-semibold">{data.settings.namaKoordinatorArtic}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePrimaryCta}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Settings className="w-4 h-4" />
                {staffUser ? 'Buka Pengaturan & Basis Data' : 'Login Pengurus untuk Mengelola'}
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
