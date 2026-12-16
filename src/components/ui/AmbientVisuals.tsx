import React from 'react';

export const YPPA_LOGO_SRC = '/assets/aistudio/YPPA__1__3e80d26f.png';
export const ARTIC_LOGO_SRC = '/assets/aistudio/Logo_Artic_Full-Photoroom_9c9a0add.png';

/**
 * Background-free ARTIC emblem icon for submenu items (gold dome arch, lowercase 'a', green crescent).
 * Uses currentColor for the 'a' so it adapts cleanly on both white and active navy rows.
 */
export function ArticSubmenuMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Gold pointed dome arch */}
      <path
        d="M20 4C17.2 9.4 10.6 13.6 8.2 21.8C7.7 23.4 7.7 24.8 8.3 25.8C8.6 22.1 12.1 15.6 20 10.4C27.9 15.6 31.4 22.1 31.7 25.8C32.3 24.8 32.3 23.4 31.8 21.8C29.4 13.6 22.8 9.4 20 4Z"
        fill="#F59E0B"
      />
      {/* Lowercase 'a' */}
      <path
        d="M24.2 21.5C24.2 24.6 21.7 27.1 18.6 27.1C15.5 27.1 13 24.6 13 21.5C13 18.4 15.5 15.9 18.6 15.9C21.7 15.9 24.2 18.4 24.2 21.5ZM24.2 21.5C24.2 24.4 25.1 26.7 27.4 27.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Green crescent arc underneath */}
      <path
        d="M8.8 27.4C14.8 33.4 25.2 33.4 31.2 27.4C25.3 36.2 14.7 36.2 8.8 27.4Z"
        fill="#65A30D"
      />
    </svg>
  );
}

/**
 * Navy-blue (biru dongker) full-width header with a white two-logo panel
 * featuring animated water waves inside the white logo background.
 */
export function WaterWaveHeader({
  leftSlot,
  pesantrenName,
  periodeLabel,
  rightAction,
}: {
  leftSlot?: React.ReactNode;
  pesantrenName: string;
  periodeLabel: string;
  rightAction?: React.ReactNode;
}) {
  const stars = [
    { top: '14%', left: '8%', size: 2, duration: '3.2s', delay: '0s' },
    { top: '72%', left: '14%', size: 1.5, duration: '4.1s', delay: '0.7s' },
    { top: '28%', left: '24%', size: 2, duration: '2.9s', delay: '1.2s' },
    { top: '82%', left: '31%', size: 1.5, duration: '3.8s', delay: '0.3s' },
    { top: '18%', left: '38%', size: 2.5, duration: '3.4s', delay: '1.8s' },
    { top: '62%', left: '43%', size: 1.5, duration: '4.4s', delay: '0.9s' },
    { top: '24%', left: '51%', size: 2, duration: '3.1s', delay: '0.4s' },
    { top: '78%', left: '56%', size: 2, duration: '3.9s', delay: '1.5s' },
    { top: '16%', left: '63%', size: 1.5, duration: '2.8s', delay: '0.2s' },
    { top: '48%', left: '67%', size: 2.5, duration: '4.2s', delay: '1.1s' },
    { top: '84%', left: '72%', size: 1.5, duration: '3.5s', delay: '2.1s' },
    { top: '22%', left: '76%', size: 2, duration: '3.0s', delay: '0.6s' },
    { top: '66%', left: '81%', size: 2, duration: '4.0s', delay: '1.4s' },
    { top: '12%', left: '86%', size: 2.5, duration: '3.3s', delay: '0.9s' },
    { top: '52%', left: '91%', size: 1.5, duration: '2.9s', delay: '1.9s' },
    { top: '79%', left: '95%', size: 2, duration: '3.7s', delay: '0.5s' },
  ];

  return (
    <header className="relative overflow-hidden bg-gradient-to-r from-[#051533] via-[#0a2d61] to-[#0b5aa0] border-b-[3px] border-sky-200/75 text-white shadow-sm no-print">
      {/* Animated Galaxy Nebula Glow Layer on Navy Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_76%_35%,rgba(56,189,248,0.28),transparent_44%),radial-gradient(ellipse_at_54%_80%,rgba(99,102,241,0.24),transparent_48%),radial-gradient(ellipse_at_24%_22%,rgba(14,165,233,0.18),transparent_42%)] animate-galaxy-nebula pointer-events-none"
      />

      {/* Slowly Drifting Cosmic Starfield Band */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[200%] flex animate-galaxy-pan opacity-65 pointer-events-none"
      >
        <svg className="w-1/2 h-full" viewBox="0 0 800 110" preserveAspectRatio="none">
          <circle cx="45" cy="24" r="1.1" fill="#e0f2fe" opacity="0.7" />
          <circle cx="110" cy="78" r="0.9" fill="#bae6fd" opacity="0.6" />
          <circle cx="178" cy="42" r="1.4" fill="#ffffff" opacity="0.85" />
          <circle cx="242" cy="18" r="1" fill="#c7d2fe" opacity="0.7" />
          <circle cx="315" cy="88" r="1.2" fill="#e0f2fe" opacity="0.75" />
          <circle cx="388" cy="30" r="0.9" fill="#ffffff" opacity="0.65" />
          <circle cx="455" cy="68" r="1.4" fill="#bae6fd" opacity="0.85" />
          <circle cx="525" cy="15" r="1.1" fill="#ffffff" opacity="0.7" />
          <circle cx="598" cy="54" r="1" fill="#c7d2fe" opacity="0.6" />
          <circle cx="662" cy="84" r="1.3" fill="#e0f2fe" opacity="0.8" />
          <circle cx="725" cy="26" r="1.1" fill="#ffffff" opacity="0.75" />
          <circle cx="775" cy="64" r="0.9" fill="#bae6fd" opacity="0.65" />
        </svg>
        <svg className="w-1/2 h-full" viewBox="0 0 800 110" preserveAspectRatio="none">
          <circle cx="45" cy="24" r="1.1" fill="#e0f2fe" opacity="0.7" />
          <circle cx="110" cy="78" r="0.9" fill="#bae6fd" opacity="0.6" />
          <circle cx="178" cy="42" r="1.4" fill="#ffffff" opacity="0.85" />
          <circle cx="242" cy="18" r="1" fill="#c7d2fe" opacity="0.7" />
          <circle cx="315" cy="88" r="1.2" fill="#e0f2fe" opacity="0.75" />
          <circle cx="388" cy="30" r="0.9" fill="#ffffff" opacity="0.65" />
          <circle cx="455" cy="68" r="1.4" fill="#bae6fd" opacity="0.85" />
          <circle cx="525" cy="15" r="1.1" fill="#ffffff" opacity="0.7" />
          <circle cx="598" cy="54" r="1" fill="#c7d2fe" opacity="0.6" />
          <circle cx="662" cy="84" r="1.3" fill="#e0f2fe" opacity="0.8" />
          <circle cx="725" cy="26" r="1.1" fill="#ffffff" opacity="0.75" />
          <circle cx="775" cy="64" r="0.9" fill="#bae6fd" opacity="0.65" />
        </svg>
      </div>

      {/* Twinkling Pinpoint Stars */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        {stars.map((s, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-white shadow-[0_0_6px_rgba(186,230,253,0.95)] animate-star-twinkle"
            style={
              {
                top: s.top,
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                '--twinkle-duration': s.duration,
                '--twinkle-delay': s.delay,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Delicate Shooting Star Streaks */}
        <span
          className="absolute top-3 right-[24%] w-20 h-px bg-gradient-to-l from-transparent via-sky-200 to-white rounded-full animate-shooting-star"
          style={{ animationDelay: '1.5s' }}
        />
        <span
          className="absolute top-6 right-[10%] w-16 h-px bg-gradient-to-l from-transparent via-indigo-200 to-white rounded-full animate-shooting-star"
          style={{ animationDelay: '6s' }}
        />
      </div>

      <div className="relative z-10 px-4 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Left: Mobile Trigger + White Logo Box (Animated Water Waves) + Institution Title */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            {leftSlot}

            {/* White Background Logo Panel with Water Wave Animation */}
            <div className="relative overflow-hidden bg-white rounded-xl border border-white/75 shadow-md px-3.5 py-2.5 flex items-center justify-center gap-3 shrink-0">
              {/* Animated Water Waves inside the White Logo Box */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-11 overflow-hidden pointer-events-none"
              >
                <svg
                  className="absolute bottom-0 left-0 w-[200%] h-11 animate-wave-slow"
                  viewBox="0 0 1200 120"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0,45 C150,85 300,10 450,45 C600,80 750,15 900,45 C1050,78 1140,28 1200,45 L1200,120 L0,120 Z"
                    fill="rgba(14, 165, 233, 0.13)"
                  />
                </svg>
                <svg
                  className="absolute bottom-0 left-0 w-[200%] h-9 animate-wave-medium"
                  viewBox="0 0 1200 120"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0,56 C180,18 360,96 540,56 C720,16 900,92 1080,54 C1140,42 1175,48 1200,56 L1200,120 L0,120 Z"
                    fill="rgba(56, 189, 248, 0.18)"
                  />
                </svg>
                <svg
                  className="absolute bottom-0 left-0 w-[200%] h-6 animate-wave-fast"
                  viewBox="0 0 1200 120"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M0,62 C140,34 280,90 420,60 C560,30 700,92 840,60 C980,28 1100,82 1200,60 L1200,120 L0,120 Z"
                    fill="rgba(186, 230, 253, 0.35)"
                  />
                </svg>
              </div>

              {/* Two Provided Logos Only: YPPA + ARTIC */}
              <div className="relative z-10 flex items-center gap-3.5">
                <div className="h-12 w-12 flex items-center justify-center shrink-0">
                  <img
                    src={YPPA_LOGO_SRC}
                    alt="Logo Yayasan Ponpes Arrobbani Wanasaba"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="w-px h-10 bg-slate-300/75 shrink-0" aria-hidden="true" />
                <div className="h-12 flex flex-col items-center justify-center">
                  <div className="h-9 overflow-hidden flex items-center justify-center">
                    <img
                      src={ARTIC_LOGO_SRC}
                      alt="Logo ARTIC — Arrobbani Talent & Innovation Center"
                      referrerPolicy="no-referrer"
                      className="h-[132px] w-auto max-w-none object-contain"
                    />
                  </div>
                  <span className="text-[8.5px] font-bold tracking-[0.2em] text-slate-700 leading-none mt-1">
                    COMMAND CENTER
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Center Title Block on Navy Blue Background */}
          <div className="min-w-0">
            <p className="text-xs font-medium text-sky-100/95 truncate">
              ARTIC <span className="mx-1.5 text-sky-300/70">|</span> Arrobbani Talent &amp;
              Innovation Center
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-tight truncate">
              Manajemen Talenta dan Inovasi
            </h1>
            <p className="text-xs text-sky-100/90 truncate">{pesantrenName}</p>
          </div>
        </div>

        {/* Right: Active Period Badge & Action */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-xl bg-[#071a3b]/80 border border-sky-200/75 text-xs font-medium text-white whitespace-nowrap shadow-inner">
            Periode Aktif · <span className="font-semibold">{periodeLabel}</span>
          </div>
          {rightAction}
        </div>
      </div>
    </header>
  );
}

/**
 * Animated ARTIC Logo showcase for the Login page:
 * Combines subtle vertical float, rotating dual orbital halo rings,
 * ambient radial glow, and a delicate shimmer sweep across the emblem.
 */
export function AnimatedArticLogo() {
  return (
    <div className="relative flex flex-col items-center justify-center py-4 select-none">
      {/* Subtle Ambient Emerald/Gold/Sky Halo */}
      <div
        aria-hidden="true"
        className="absolute w-52 h-28 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.14)_0%,rgba(245,158,11,0.10)_45%,rgba(14,165,233,0.08)_75%,transparent_100%)] blur-xl animate-galaxy-nebula pointer-events-none"
      />

      {/* Rotating Outer Orbital Dashed Ring */}
      <div
        aria-hidden="true"
        className="absolute w-44 h-44 rounded-full border border-dashed border-emerald-500/25 animate-artic-orbit pointer-events-none"
      >
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
      </div>

      {/* Counter-Rotating Inner Orbital Ring */}
      <div
        aria-hidden="true"
        className="absolute w-36 h-36 rounded-full border border-sky-500/20 animate-artic-orbit-reverse pointer-events-none"
      >
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
      </div>

      {/* Floating Official ARTIC Logo Card with Shimmer */}
      <div className="relative z-10 animate-artic-float bg-white/95 backdrop-blur-sm border border-slate-200/75 rounded-2xl px-6 py-4 shadow-sm overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-amber-100/55 to-transparent animate-artic-shimmer pointer-events-none"
        />
        <div className="relative z-10 h-14 overflow-hidden flex items-center justify-center">
          <img
            src={ARTIC_LOGO_SRC}
            alt="Logo ARTIC — Arrobbani Talent & Innovation Center"
            referrerPolicy="no-referrer"
            className="h-[172px] w-auto max-w-none object-contain"
          />
        </div>
      </div>

      <p className="relative z-10 mt-3 text-[11px] font-semibold tracking-[0.18em] text-[#0b2f63]/80 uppercase">
        Command Center · Talenta &amp; Inovasi
      </p>
    </div>
  );
}

