'use client';

const FLAKES = [
  { left: '4%', size: 7, delay: '0s', duration: '7.2s', drift: '14px' },
  { left: '12%', size: 4, delay: '1.6s', duration: '6.4s', drift: '-8px' },
  { left: '21%', size: 6, delay: '0.4s', duration: '8s', drift: '10px' },
  { left: '29%', size: 3, delay: '2.2s', duration: '6.8s', drift: '-12px' },
  { left: '38%', size: 5, delay: '0.9s', duration: '7.6s', drift: '8px' },
  { left: '46%', size: 4, delay: '1.8s', duration: '6.2s', drift: '-6px' },
  { left: '55%', size: 7, delay: '0.2s', duration: '8.4s', drift: '16px' },
  { left: '63%', size: 3, delay: '2.6s', duration: '6.6s', drift: '-10px' },
  { left: '72%', size: 5, delay: '1.1s', duration: '7.8s', drift: '12px' },
  { left: '81%', size: 4, delay: '0.7s', duration: '6.9s', drift: '-8px' },
  { left: '90%', size: 6, delay: '1.9s', duration: '7.4s', drift: '9px' },
  { left: '96%', size: 3, delay: '2.8s', duration: '6.1s', drift: '-14px' },
];

const LIGHTS = [
  { left: '8%', color: '#E23B3B', delay: '0s' },
  { left: '18%', color: '#E2B33C', delay: '0.4s' },
  { left: '27%', color: '#C8F404', delay: '0.8s' },
  { left: '36%', color: '#E23B3B', delay: '0.2s' },
  { left: '48%', color: '#E2B33C', delay: '0.6s' },
  { left: '57%', color: '#C8F404', delay: '1s' },
  { left: '66%', color: '#E23B3B', delay: '0.3s' },
  { left: '76%', color: '#E2B33C', delay: '0.7s' },
  { left: '86%', color: '#C8F404', delay: '0.15s' },
  { left: '94%', color: '#E23B3B', delay: '0.55s' },
];

const SNOW_TILE = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="64" viewBox="0 0 140 64"><path d="M18 12 V22 M13 17 H23 M14.5 13.5 L21.5 20.5 M21.5 13.5 L14.5 20.5" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/><path d="M78 40 V48 M74 44 H82 M75.2 41.2 L80.8 46.8 M80.8 41.2 L75.2 46.8" stroke="#fff" stroke-width="1" stroke-linecap="round"/><circle cx="112" cy="16" r="1.3" fill="#E2B33C"/><circle cx="46" cy="48" r="1.1" fill="#E23B3B"/></svg>`;

const SNOW_URL = `url("data:image/svg+xml,${encodeURIComponent(SNOW_TILE)}")`;

function SantaFace() {
  return (
    <>
      <path d="M20 42c2 12 8 18 16 18s14-6 16-18c-6 5-26 5-32 0z" fill="#fff" />
      <circle cx="36" cy="36" r="12" fill="#F6C7A2" />
      <circle cx="31.5" cy="35" r="1.4" fill="#1A1A1A" />
      <circle cx="40.5" cy="35" r="1.4" fill="#1A1A1A" />
      <circle cx="36" cy="38.5" r="1.3" fill="#E23B3B" />
      <path d="M32 41.5q4 3 8 0" fill="none" stroke="#C62828" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M28 40q8 5 16 0q-8 2-16 0z" fill="#fff" />
      <ellipse cx="36" cy="27" rx="15" ry="4.2" fill="#fff" />
      <path d="M22 27c2-16 16-22 34-8l-6 8c-10-8-22-6-28 0z" fill="#E23B3B" />
      <circle className="santa-pom" cx="52" cy="16" r="5" fill="#fff" />
    </>
  );
}

function GiftBox({ className, style }) {
  return (
    <svg viewBox="0 0 16 16" className={className} style={style} aria-hidden="true">
      <rect x="1.2" y="5" width="13.6" height="10" rx="1.4" fill="#E23B3B" />
      <rect x="6.6" y="5" width="2.8" height="10" fill="#F6E27A" />
      <rect x="1.2" y="8.2" width="13.6" height="2.2" fill="#F6E27A" />
      <path d="M8 5.2C6.2 2.4 3.2 2.2 3.2 4s2.6 1.4 4.8 1.2C10.2 5.4 12.8 4 12.8 4s-2.2-1.6-4.8 1.2z" fill="#F6E27A" />
    </svg>
  );
}

export function SantaOnLogo({ compact = false }) {
  return (
    <span
      aria-hidden="true"
      className={`santa-stage pointer-events-none absolute z-20 ${
        compact ? '-left-6 -top-1.5 h-11 w-10' : '-left-7 -top-2 h-[58px] w-[52px]'
      }`}
    >
      <svg viewBox="0 0 70 84" className="santa-pose santa-pose-sit absolute inset-x-0 bottom-0 h-[48px] w-full overflow-visible">
        <ellipse cx="26" cy="78" rx="11" ry="5" fill="#1A1A1A" />
        <ellipse cx="46" cy="76" rx="10" ry="4.5" fill="#111" />
        <path d="M16 58h16v14c-6 2-14-2-16-8z" fill="#D32F2F" />
        <path d="M34 58h16v12c-4 3-14 2-16-6z" fill="#C62828" />
        <rect x="16" y="56" width="16" height="5" rx="2" fill="#fff" />
        <rect x="34" y="56" width="16" height="5" rx="2" fill="#fff" />
        <rect x="14" y="40" width="40" height="24" rx="11" fill="#E23B3B" />
        <rect x="14" y="50" width="40" height="6" fill="#1A1A1A" />
        <rect x="30" y="48" width="9" height="10" rx="1.5" fill="#E2B33C" />
        <rect x="33.2" y="48" width="2.6" height="10" fill="#F6E27A" />
        <rect x="30" y="51.2" width="9" height="2.6" fill="#F6E27A" />
        <SantaFace />
        <g>
          <rect x="18" y="46" width="10" height="8" rx="1.2" fill="#1F7A4D" />
          <rect x="22" y="46" width="2" height="8" fill="#F6E27A" />
          <rect x="18" y="49" width="10" height="1.8" fill="#F6E27A" />
        </g>
      </svg>
      <svg viewBox="0 0 70 96" className="santa-pose santa-pose-stand absolute inset-0 h-full w-full overflow-visible">
        <rect x="22" y="70" width="11" height="16" rx="4" fill="#D32F2F" />
        <rect x="37" y="70" width="11" height="16" rx="4" fill="#C62828" />
        <rect x="20" y="84" width="15" height="7" rx="2" fill="#1A1A1A" />
        <rect x="35" y="84" width="15" height="7" rx="2" fill="#111" />
        <rect x="14" y="46" width="40" height="28" rx="12" fill="#E23B3B" />
        <rect x="14" y="58" width="40" height="6" fill="#1A1A1A" />
        <rect x="30" y="56" width="9" height="10" rx="1.5" fill="#E2B33C" />
        <rect x="33.2" y="56" width="2.6" height="10" fill="#F6E27A" />
        <rect x="30" y="59.2" width="9" height="2.6" fill="#F6E27A" />
        <SantaFace />
        <g className="santa-throw-arm">
          <path d="M50 52c10-4 16-14 14-26" fill="none" stroke="#E23B3B" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="64" cy="24" r="4.2" fill="#fff" />
        </g>
      </svg>
      <GiftBox
        className="santa-gift santa-gift-a"
        style={compact ? { '--gift-x': '16px', '--gift-y': '-16px' } : { '--gift-x': '46px', '--gift-y': '-10px' }}
      />
      <GiftBox
        className="santa-gift santa-gift-b"
        style={compact ? { '--gift-x': '6px', '--gift-y': '-8px' } : { '--gift-x': '30px', '--gift-y': '4px' }}
      />
      <GiftBox
        className="santa-gift santa-gift-c"
        style={compact ? { '--gift-x': '22px', '--gift-y': '-12px' } : { '--gift-x': '54px', '--gift-y': '-2px' }}
      />
    </span>
  );
}

export default function ChristmasHeaderDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <style>{`
        @keyframes christmas-fall {
          0% { transform: translate3d(0, -10px, 0) rotate(0deg); opacity: 0; }
          12% { opacity: 0.85; }
          100% { transform: translate3d(var(--flake-drift, 10px), 72px, 0) rotate(180deg); opacity: 0; }
        }
        @keyframes christmas-twinkle {
          0%, 100% { opacity: 0.35; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1); }
        }
        .christmas-snow {
          background-image: ${SNOW_URL};
          background-repeat: repeat;
          background-size: 140px 64px;
          opacity: 0.28;
        }
        .christmas-flake {
          animation: christmas-fall var(--flake-duration, 7s) linear infinite;
          animation-delay: var(--christmas-delay, 0s);
        }
        .christmas-light {
          animation: christmas-twinkle 1.8s ease-in-out infinite;
          animation-delay: var(--christmas-delay, 0s);
        }
        @keyframes santa-pom {
          0%, 100% { transform: translate(0, 0); }
          50% { transform: translate(1px, 2px); }
        }
        @keyframes santa-sit-pose {
          0%, 24% { opacity: 1; transform: translateY(0); }
          38%, 64% { opacity: 0; transform: translateY(-8px); }
          78%, 100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes santa-stand-pose {
          0%, 24% { opacity: 0; transform: translateY(8px); }
          38%, 64% { opacity: 1; transform: translateY(0); }
          78%, 100% { opacity: 0; transform: translateY(8px); }
        }
        @keyframes santa-throw {
          0%, 34% { transform: rotate(20deg); }
          48% { transform: rotate(-32deg); }
          64%, 100% { transform: rotate(8deg); }
        }
        @keyframes santa-gift-toss {
          0%, 36% { opacity: 0; transform: translate(18px, 24px) scale(0.45) rotate(0deg); }
          46% { opacity: 1; transform: translate(22px, 14px) scale(0.9) rotate(-12deg); }
          68% { opacity: 1; transform: translate(var(--gift-x), var(--gift-y)) rotate(28deg) scale(1); }
          86%, 100% { opacity: 0; transform: translate(calc(var(--gift-x) + 8px), 26px) rotate(70deg) scale(0.8); }
        }
        .santa-pose-sit { animation: santa-sit-pose 5.6s ease-in-out infinite; }
        .santa-pose-stand { animation: santa-stand-pose 5.6s ease-in-out infinite; }
        .santa-pom {
          transform-box: fill-box;
          transform-origin: center;
          animation: santa-pom 1.2s ease-in-out infinite;
        }
        .santa-throw-arm {
          transform-box: fill-box;
          transform-origin: 0% 100%;
          animation: santa-throw 5.6s ease-in-out infinite;
        }
        .santa-gift {
          position: absolute;
          left: 18px;
          top: 18px;
          width: 15px;
          height: 15px;
          animation: santa-gift-toss 5.6s ease-in infinite;
        }
        .santa-gift-b { animation-delay: 0.18s; }
        .santa-gift-c { animation-delay: 0.34s; }
        .santa-gift-b rect:first-child { fill: #1F7A4D; }
        .santa-gift-c rect:first-child { fill: #C8F404; }
        @media (prefers-reduced-motion: reduce) {
          .christmas-flake,
          .christmas-light,
          .santa-pose-sit,
          .santa-pose-stand,
          .santa-pom,
          .santa-throw-arm,
          .santa-gift { animation: none; }
          .santa-pose-stand,
          .santa-gift { opacity: 0; }
        }
      `}</style>
      <div className="christmas-snow absolute inset-0" />
      {LIGHTS.map((light) => (
        <span
          key={light.left}
          className="christmas-light absolute top-1.5 h-[5px] w-[5px] -translate-x-1/2 rounded-full"
          style={{
            left: light.left,
            backgroundColor: light.color,
            boxShadow: `0 0 6px ${light.color}`,
            '--christmas-delay': light.delay,
          }}
        />
      ))}
      {FLAKES.map((flake) => (
        <span
          key={flake.left}
          className="christmas-flake absolute top-0 text-white"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            '--christmas-delay': flake.delay,
            '--flake-duration': flake.duration,
            '--flake-drift': flake.drift,
          }}
        >
          <svg viewBox="0 0 10 10" className="h-full w-full">
            <path d="M5 0.4 V9.6 M0.4 5 H9.6 M1.7 1.7 L8.3 8.3 M8.3 1.7 L1.7 8.3" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
          </svg>
        </span>
      ))}
    </div>
  );
}
