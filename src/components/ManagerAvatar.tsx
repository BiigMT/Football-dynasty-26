import { useId } from 'react';
import type { ManagerAppearance } from '../types/game';

interface ManagerAvatarProps {
  appearance: ManagerAppearance;
  size?: number;
  className?: string;
}

export function ManagerAvatar({ appearance, size = 72, className = '' }: ManagerAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const { skinTone, hairStyle, hairColor, facialHair, outfit, outfitColor } = appearance;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-label="Manager portrait"
      className={`shrink-0 rounded-[2px] border border-white/15 bg-[#0D121B] ${className}`}
    >
      <defs>
        <radialGradient id={`mbg-${uid}`} cx="50%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090C12" />
        </radialGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#mbg-${uid})`} />
      <polygon points="0,66 80,44 80,50 0,72" fill="#10B981" fillOpacity="0.1" />
      {/* Shoulders / Outfit */}
      <path d="M10 80C10 62 22 54 40 54C58 54 70 62 70 80H10Z" fill={outfitColor} />
      <path d="M10 80C10 62 22 54 40 54L30 80H10Z" fill="rgba(255,255,255,0.06)" />
      <path d="M70 80C70 62 58 54 40 54L50 80H70Z" fill="rgba(0,0,0,0.28)" />
      {outfit === 'suit' && (
        <>
          <polygon points="32,54 48,54 40,72" fill="#F8FAFC" />
          <polygon points="38.2,57 41.8,57 42.4,69 40,74 37.6,69" fill="#D4AF37" />
          <path d="M30 54L38 69M50 54L42 69" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
        </>
      )}
      {outfit === 'blazer' && (
        <>
          <rect x="34" y="53" width="12" height="27" fill="#0B0F17" />
          <path d="M30 54L35 72M50 54L45 72" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
        </>
      )}
      {outfit === 'tracksuit' && (
        <>
          <line x1="40" y1="55" x2="40" y2="80" stroke="#10B981" strokeWidth="2.4" />
          <line x1="18" y1="62" x2="29" y2="56" stroke="#F8FAFC" strokeWidth="2" />
          <line x1="62" y1="62" x2="51" y2="56" stroke="#F8FAFC" strokeWidth="2" />
        </>
      )}
      {outfit === 'overcoat' && <path d="M28 54L40 69L52 54" stroke="#94A3B8" strokeWidth="2.4" fill="none" />}
      {/* Neck */}
      <rect x="33.5" y="45" width="13" height="12" rx="4" fill={skinTone} />
      <rect x="33.5" y="47" width="13" height="5" fill="rgba(0,0,0,0.18)" />
      {/* Head */}
      <rect x="26" y="18" width="28" height="33" rx="12.5" fill={skinTone} />
      {/* Eyes */}
      <ellipse cx="34.5" cy="33" rx="2.3" ry="1.4" fill="#F8FAFC" />
      <ellipse cx="45.5" cy="33" rx="2.3" ry="1.4" fill="#F8FAFC" />
      <circle cx="34.6" cy="33" r="1.2" fill="#0F172A" />
      <circle cx="45.6" cy="33" r="1.2" fill="#0F172A" />
      {/* Brows */}
      <path d="M31.2 29.2H37.8M42.2 29.2H48.8" stroke={hairColor} strokeWidth="1.9" strokeLinecap="round" />
      {/* Nose */}
      <path d="M40 32.5V39M38.3 39.6C39.4 40.3 40.6 40.3 41.7 39.6" stroke="rgba(40,20,10,0.35)" strokeWidth="1.2" strokeLinecap="round" />
      {/* Mouth */}
      <path d="M36 43.2C38.2 44.3 41.8 44.3 44 43.2" stroke="rgba(60,28,16,0.65)" strokeWidth="1.5" strokeLinecap="round" />
      {/* Facial hair */}
      {facialHair === 'stubble' && (
        <path d="M26.8 37C27 45.5 32 51 40 51C48 51 53 45.5 53.2 37V40.5C53 48 48 52 40 52C32 52 27 48 26.8 40.5V37Z" fill={hairColor} opacity="0.36" />
      )}
      {facialHair === 'beard' && (
        <path d="M26 36C26 46.5 32 52.8 40 53C48 52.8 54 46.5 54 36V40.5C54 49 48 54 40 54C32 54 26 49 26 40.5V36Z" fill={hairColor} />
      )}
      {/* Hair */}
      {hairStyle === 'short' && <path d="M24.8 30C24.8 19.5 31 14 40 14C49 14 55.2 19.5 55.2 30C52 24.5 47 22.5 40 22.5C33 22.5 28 24.5 24.8 30Z" fill={hairColor} />}
      {hairStyle === 'fade' && (
        <>
          <path d="M27 25C27 17.5 32 13.5 40 13.5C48 13.5 53 17.5 53 25H27Z" fill={hairColor} />
          <path d="M26 29V24H28V29H26ZM52 24H54V29H52V24Z" fill={hairColor} opacity="0.45" />
        </>
      )}
      {hairStyle === 'slick' && <path d="M24 31C24 18.5 31 13.5 42 13.5C51 13.5 56 18.5 56 30C51 22.5 43 21.5 24 31Z" fill={hairColor} />}
      {hairStyle === 'curly' && (
        <g fill={hairColor}>
          <circle cx="30" cy="19.5" r="6" />
          <circle cx="40" cy="16.5" r="7" />
          <circle cx="50" cy="19.5" r="6" />
          <circle cx="26" cy="25.5" r="4.5" />
          <circle cx="54" cy="25.5" r="4.5" />
        </g>
      )}
      {hairStyle === 'long' && (
        <path d="M23 30C23 17.5 30 13.5 40 13.5C50 13.5 57 17.5 57 30V54H51V25.5H29V54H23V30Z" fill={hairColor} />
      )}
    </svg>
  );
}
