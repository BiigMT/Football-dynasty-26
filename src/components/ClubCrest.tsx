import { useId } from 'react';
import type { CrestPattern } from '../types/game';

interface ClubCrestProps {
  primary: string;
  secondary: string;
  accent?: string;
  pattern?: CrestPattern;
  shortName: string;
  size?: number;
  className?: string;
}

export function ClubCrest({
  primary,
  secondary,
  accent = '#D4AF37',
  pattern = 'solid',
  shortName,
  size = 32,
  className = '',
}: ClubCrestProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `crest-${uid}`;
  const glossId = `gloss-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 44"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M20 2L36 7.5V21C36 31.2 29.1 38.4 20 42C10.9 38.4 4 31.2 4 21V7.5L20 2Z" />
        </clipPath>
        <linearGradient id={glossId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="44" fill={primary} />
        {pattern === 'stripes' && (
          <>
            <rect x="7.5" y="0" width="5.5" height="44" fill={secondary} />
            <rect x="17.25" y="0" width="5.5" height="44" fill={secondary} />
            <rect x="27" y="0" width="5.5" height="44" fill={secondary} />
          </>
        )}
        {pattern === 'halves' && <rect x="20" y="0" width="20" height="44" fill={secondary} />}
        {pattern === 'sash' && <polygon points="2,38 30,0 39,0 11,44" fill={secondary} />}
        {pattern === 'chevron' && <polygon points="0,15 20,28 40,15 40,24 20,37 0,24" fill={secondary} />}
        {pattern === 'cross' && (
          <>
            <rect x="16" y="0" width="8" height="44" fill={secondary} />
            <rect x="0" y="17" width="40" height="7" fill={secondary} />
          </>
        )}
        <rect x="0" y="0" width="40" height="44" fill={`url(#${glossId})`} />
        <rect x="4" y="15.5" width="32" height="11.5" fill="rgba(7,9,13,0.82)" />
        <line x1="4" y1="15.5" x2="36" y2="15.5" stroke={accent} strokeOpacity="0.55" strokeWidth="0.8" />
        <line x1="4" y1="27" x2="36" y2="27" stroke={accent} strokeOpacity="0.55" strokeWidth="0.8" />
      </g>
      <path
        d="M20 2L36 7.5V21C36 31.2 29.1 38.4 20 42C10.9 38.4 4 31.2 4 21V7.5L20 2Z"
        stroke={accent}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M20 4.4L33.6 9.1V20.8C33.6 29.6 27.6 36 20 39.2C12.4 36 6.4 29.6 6.4 20.8V9.1L20 4.4Z"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      <text
        x="20"
        y="24"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="8.8"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.6"
      >
        {shortName.slice(0, 3)}
      </text>
    </svg>
  );
}
