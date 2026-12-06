import React from 'react';

type IconProps = { size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const IconGrid: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...base(size)}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const IconFilm: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...base(size)}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M10 9.5l5 2.5-5 2.5v-5z" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M4 6h16M4 12h16M4 18h16" />
    <circle cx="9" cy="6" r="2" fill="var(--bg)" />
    <circle cx="15" cy="12" r="2" fill="var(--bg)" />
    <circle cx="11" cy="18" r="2" fill="var(--bg)" />
  </svg>
);

export const IconTrend: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M3 17l6-6 4 4 7-8" />
    <path d="M15 7h5v5" />
  </svg>
);

export const IconChat: React.FC<IconProps> = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-5 4v-4.5V6.5z" />
  </svg>
);

export const IconDownload: React.FC<IconProps> = ({ size = 15 }) => (
  <svg {...base(size)}>
    <path d="M12 4v11m0 0l-4-4m4 4l4-4M4 19h16" />
  </svg>
);

export const IconSun: React.FC<IconProps> = ({ size = 15 }) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" />
  </svg>
);

export const IconMoon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg {...base(size)}>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </svg>
);

export const IconSend: React.FC<IconProps> = ({ size = 15 }) => (
  <svg {...base(size)}>
    <path d="M21 3L10 14M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
  </svg>
);

export const IconPlus: React.FC<IconProps> = ({ size = 15 }) => (
  <svg {...base(size)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconExternalLink: React.FC<IconProps> = ({ size = 14 }) => (
  <svg {...base(size)}>
    <path d="M15 4h5v5" />
    <path d="M10 14L20 4" />
    <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
  </svg>
);

export const IconChevronDown: React.FC<IconProps> = ({ size = 14 }) => (
  <svg {...base(size)}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
