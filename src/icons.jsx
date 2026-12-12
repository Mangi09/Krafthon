import { useId } from 'react';
import { fileKind } from './utils.js';

/* ---------- Lab badges: layered, gradient, product-style ---------- */
const PALETTE = {
  container: ['#38BDF8', '#1D4ED8'],
  cloud: ['#60A5FA', '#4338CA'],
  database: ['#34D399', '#047857'],
  activity: ['#FBBF24', '#EA580C'],
  flask: ['#A78BFA', '#6D28D9'],
  rocket: ['#818CF8', '#4F46E5'],
  server: ['#94A3B8', '#1E293B'],
  shield: ['#2DD4BF', '#0F766E'],
  gauge: ['#FCD34D', '#D97706'],
};

function Glyph({ name, tint }) {
  const W = '#fff';
  switch (name) {
    case 'container': // isometric cube
      return (
        <g>
          <path d="M20 8.5 30.5 14.2 20 19.9 9.5 14.2z" fill={W} fillOpacity=".96" />
          <path d="M9.5 14.2 20 19.9V31.5L9.5 25.8z" fill={W} fillOpacity=".58" />
          <path d="M30.5 14.2 20 19.9V31.5L30.5 25.8z" fill={W} fillOpacity=".32" />
          <path d="M14.7 11.4 25.3 17.1" stroke={tint} strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M20 19.9V31.5" stroke={W} strokeOpacity=".9" strokeWidth="1" />
        </g>
      );
    case 'cloud':
      return (
        <g>
          <path d="M17 17.5a5.4 5.4 0 0 1 10.3-1.3 4.4 4.4 0 0 1 .9 8.6H17.6a3.6 3.6 0 0 1-.6-7.3z" fill={W} fillOpacity=".4" transform="translate(2.5 -3.2) scale(.92)" />
          <path d="M12.2 29.5a5.7 5.7 0 0 1-.5-11.4 8.2 8.2 0 0 1 15.8-1.6 6.5 6.5 0 0 1 .5 13z" fill={W} fillOpacity=".96" />
          <path d="M14 25.5h11" stroke={tint} strokeOpacity=".3" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'database':
      return (
        <g>
          <path d="M11 14v13c0 2.2 4 4 9 4s9-1.8 9-4V14z" fill={W} fillOpacity=".6" />
          <path d="M11 20.5c0 2.2 4 4 9 4s9-1.8 9-4" stroke={tint} strokeOpacity=".45" strokeWidth="1.3" fill="none" />
          <path d="M11 26c0 2.2 4 4 9 4s9-1.8 9-4" stroke={tint} strokeOpacity=".3" strokeWidth="1.3" fill="none" />
          <ellipse cx="20" cy="14" rx="9" ry="4" fill={W} fillOpacity=".97" />
        </g>
      );
    case 'activity': // telemetry
      return (
        <g>
          <rect x="10" y="22" width="4" height="9" rx="1.2" fill={W} fillOpacity=".4" />
          <rect x="18" y="17" width="4" height="14" rx="1.2" fill={W} fillOpacity=".55" />
          <rect x="26" y="24" width="4" height="7" rx="1.2" fill={W} fillOpacity=".4" />
          <path d="M8.5 20.5h5l3-8 5 14 3.5-9h6" stroke={W} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="31" cy="17.5" r="2" fill={W} />
        </g>
      );
    case 'rocket':
      return (
        <g>
          <path d="M20 8c5 3 7.4 8.2 6.8 14.2L24 25h-8l-2.8-2.8C12.6 16.2 15 11 20 8z" fill={W} fillOpacity=".96" />
          <path d="M13.2 21.5 9.5 25.5l5 .5zM26.8 21.5l3.7 4-5 .5z" fill={W} fillOpacity=".55" />
          <circle cx="20" cy="16.5" r="2.7" fill={tint} fillOpacity=".75" />
          <path d="M17.5 27.5h5L20 33z" fill={W} fillOpacity=".5" />
        </g>
      );
    case 'server':
      return (
        <g>
          <rect x="9.5" y="9.5" width="21" height="9" rx="2.6" fill={W} fillOpacity=".96" />
          <rect x="9.5" y="21.5" width="21" height="9" rx="2.6" fill={W} fillOpacity=".6" />
          <circle cx="14.5" cy="14" r="1.4" fill={tint} /><circle cx="14.5" cy="26" r="1.4" fill={tint} fillOpacity=".7" />
          <path d="M20 14h7M20 26h7" stroke={tint} strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'shield':
      return (
        <g>
          <path d="M20 8 30 11.6v7.6c0 6-4.2 10.4-10 12.8-5.8-2.4-10-6.8-10-12.8v-7.6z" fill={W} fillOpacity=".96" />
          <path d="M20 8v24c-5.8-2.4-10-6.8-10-12.8v-7.6z" fill={tint} fillOpacity=".12" />
          <path d="m15.5 19.8 3.2 3.2 5.8-6.2" stroke={tint} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );
    case 'gauge':
      return (
        <g>
          <path d="M9.5 26a10.5 10.5 0 0 1 21 0" stroke={W} strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M9.5 26a10.5 10.5 0 0 1 12-10.4" stroke={W} strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M20 26 26 16.5" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="20" cy="26" r="3" fill={W} />
        </g>
      );
    default: // flask
      return (
        <g>
          <path d="M16 9h8v7.4l6.2 10.8a2.6 2.6 0 0 1-2.3 3.9H12.1a2.6 2.6 0 0 1-2.3-3.9L16 16.4z" fill={W} fillOpacity=".96" />
          <path d="M13.4 23h13.2l3.6 4.2a2.6 2.6 0 0 1-2.3 3.9H12.1a2.6 2.6 0 0 1-2.3-3.9z" fill={tint} fillOpacity=".55" />
          <path d="M14.5 9h11" stroke={W} strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="27" r="1.1" fill={W} fillOpacity=".9" /><circle cx="22.5" cy="25" r=".9" fill={W} fillOpacity=".7" />
        </g>
      );
  }
}

export function LabBadge({ name, className = 'h-8 w-8' }) {
  const id = useId().replace(/:/g, '');
  const [a, b] = PALETTE[name] || PALETTE.flask;
  return (
    <svg viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} />
        </linearGradient>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".32" /><stop offset=".55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#g${id})`} />
      <rect width="40" height="40" rx="11" fill={`url(#h${id})`} />
      <rect x=".5" y=".5" width="39" height="39" rx="10.5" fill="none" stroke="#000" strokeOpacity=".08" />
      <Glyph name={name} tint={b} />
    </svg>
  );
}

/* ---------- File type page icons ---------- */
const FILE_ACCENT = {
  dockerfile: '#0EA5E9',
  yaml: '#6366F1',
  shell: '#10B981',
  json: '#D97706',
  sql: '#7C3AED',
  python: '#3B82F6',
  js: '#CA8A04',
  config: '#64748B',
  text: '#6B7280',
};

export function FileIcon({ name, className = 'h-4 w-4' }) {
  const accent = FILE_ACCENT[fileKind(name).kind] || FILE_ACCENT.text;
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M6.5 2.5h8L19.5 7.5V20a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5z" fill="#fff" stroke="#CBD5E1" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M14.5 2.5v4a1 1 0 0 0 1 1h4z" fill={accent} fillOpacity=".3" stroke={accent} strokeWidth="1" strokeLinejoin="round" />
      <rect x="7.5" y="9.5" width="6" height="1.3" rx=".65" fill="#CBD5E1" />
      <rect x="7.5" y="12" width="9" height="1.3" rx=".65" fill="#E2E8F0" />
      <rect x="5" y="15.2" width="14.5" height="4.6" rx="1" fill={accent} />
      <rect x="7.3" y="16.9" width="6.5" height="1.2" rx=".6" fill="#fff" fillOpacity=".9" />
    </svg>
  );
}

/* ---------- Duotone wrapper for UI icons: 15% tint fill + crisp 1.75 stroke ---------- */
export const duo = (Icon) => function Duo(props) {
  return <Icon strokeWidth={1.75} fill="currentColor" fillOpacity={0.15} {...props} />;
};
