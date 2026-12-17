import { useId } from 'react';
import type { CrestPattern } from '../types/game';

interface PlayerPortraitProps {
  id: string;
  name: string;
  skinTone: string;
  hairColor: string;
  jerseyPrimary?: string;
  jerseySecondary?: string;
  jerseyAccent?: string;
  pattern?: CrestPattern;
  isGK?: boolean;
  size?: number;
  className?: string;
  framed?: boolean;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function PlayerPortrait({
  id,
  name,
  skinTone,
  hairColor,
  jerseyPrimary = '#1E293B',
  jerseySecondary = '#F8FAFC',
  jerseyAccent = '#10B981',
  pattern = 'solid',
  isGK = false,
  size = 44,
  className = '',
  framed = true,
}: PlayerPortraitProps) {
  const uid = useId().replace(/:/g, '');
  const h = hashString(`${id}:${name}`);
  const hairVariant = h % 6; // 0 short, 1 fade, 2 curly, 3 swept, 4 topknot, 5 buzz
  const beardVariant = (h >>> 4) % 4; // 0 none, 1 none, 2 stubble, 3 beard
  const jawVariant = (h >>> 7) % 3; // 0 athletic, 1 square, 2 lean
  const browTilt = ((h >>> 10) % 3) - 1; // -1..1

  const kitMain = isGK ? '#65A30D' : jerseyPrimary;
  const kitSub = isGK ? '#14532D' : jerseySecondary;
  const kitAcc = isGK ? '#D9F99D' : jerseyAccent;

  const skinShadow = shadeHex(skinTone, 0.78);
  const skinDeep = shadeHex(skinTone, 0.6);
  const skinHi = shadeHex(skinTone, 1.08);
  const hairHi = shadeHex(hairColor, 1.32);

  const headPath =
    jawVariant === 1
      ? 'M29 31C29 22 36 17 48 17C60 17 67 22 67 31V47C67 55 60 62 48 63C36 62 29 55 29 47V31Z'
      : jawVariant === 2
        ? 'M31 32C31 22 37 17 48 17C59 17 65 22 65 32V46C65 55 57 63 48 64C39 63 31 55 31 46V32Z'
        : 'M30 32C30 22 36.5 17 48 17C59.5 17 66 22 66 32V46C66 55 58.5 62.5 48 63.5C37.5 62.5 30 55 30 46V32Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      role="img"
      aria-label={name}
      className={`shrink-0 ${framed ? 'border border-white/12 bg-[#0D121B]' : ''} ${className}`}
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="32%" r="68%">
          <stop offset="0%" stopColor={kitMain} stopOpacity="0.28" />
          <stop offset="55%" stopColor="#121824" />
          <stop offset="100%" stopColor="#090C12" />
        </radialGradient>
        <linearGradient id={`skin-${uid}`} x1="28" y1="20" x2="68" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={skinHi} />
          <stop offset="58%" stopColor={skinTone} />
          <stop offset="100%" stopColor={skinShadow} />
        </linearGradient>
        <clipPath id={`kit-${uid}`}>
          <path d="M10 96C11 76 23 68 37 66L48 75L59 66C73 68 85 76 86 96H10Z" />
        </clipPath>
        <clipPath id={`frame-${uid}`}>
          <rect width="96" height="96" />
        </clipPath>
      </defs>

      <g clipPath={`url(#frame-${uid})`}>
        {framed && (
          <>
            <rect width="96" height="96" fill={`url(#bg-${uid})`} />
            <polygon points="0,78 96,52 96,60 0,86" fill={kitAcc} fillOpacity="0.08" />
          </>
        )}

        {/* Shoulders / Club Kit */}
        <g clipPath={`url(#kit-${uid})`}>
          <rect x="8" y="64" width="80" height="34" fill={kitMain} />
          {pattern === 'stripes' && !isGK && (
            <>
              <rect x="20" y="64" width="9" height="34" fill={kitSub} />
              <rect x="38" y="64" width="9" height="34" fill={kitSub} />
              <rect x="56" y="64" width="9" height="34" fill={kitSub} />
              <rect x="74" y="64" width="9" height="34" fill={kitSub} />
            </>
          )}
          {pattern === 'halves' && !isGK && <rect x="48" y="64" width="40" height="34" fill={kitSub} />}
          {pattern === 'sash' && !isGK && <polygon points="18,96 58,64 70,64 30,96" fill={kitSub} />}
          {pattern === 'chevron' && !isGK && <polygon points="10,74 48,88 86,74 86,82 48,96 10,82" fill={kitSub} />}
          {pattern === 'cross' && !isGK && (
            <>
              <rect x="43" y="64" width="10" height="34" fill={kitSub} />
              <rect x="10" y="80" width="76" height="7" fill={kitSub} />
            </>
          )}
          {/* Shoulder seam shading */}
          <path d="M10 96C11 76 23 68 37 66L30 96H10Z" fill="rgba(255,255,255,0.08)" />
          <path d="M86 96C85 76 73 68 59 66L66 96H86Z" fill="rgba(0,0,0,0.28)" />
          {/* Tiny club crest badge on left chest */}
          <path d="M61 78L66 79.5V84C66 86.2 63.8 87.5 61 88.2C58.2 87.5 56 86.2 56 84V79.5L61 78Z" fill={kitAcc} opacity="0.9" />
          {/* Shoulder rim highlight */}
          <path d="M14 82C19 72 27 68 36 66.5" stroke={kitAcc} strokeOpacity="0.45" strokeWidth="1.5" />
        </g>

        {/* Collar trim */}
        <path d="M35.5 66.2L48 77.2L60.5 66.2" stroke={kitAcc} strokeWidth="3.2" strokeLinejoin="round" />

        {/* Neck + cast shadow */}
        <path d="M39 55H57V68.5L48 76L39 68.5V55Z" fill={skinTone} />
        <path d="M39 56H57V62C53 65 43 65 39 62V56Z" fill={skinDeep} opacity="0.55" />

        {/* Ears */}
        <ellipse cx="29.2" cy="42.5" rx="3" ry="5.5" fill={skinTone} />
        <ellipse cx="66.8" cy="42.5" rx="3" ry="5.5" fill={skinShadow} />

        {/* Head */}
        <path d={headPath} fill={`url(#skin-${uid})`} />

        {/* Cheekbone studio rim */}
        <path d="M31.5 34V46C31.5 52 36 58 42 60.5" stroke={skinHi} strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />

        {/* Facial Hair */}
        {beardVariant === 2 && (
          <path
            d="M30.5 45C31.5 54 38 62.5 48 63.5C58 62.5 64.5 54 65.5 45V48.5C64.5 56.5 58 64 48 64.5C38 64 31.5 56.5 30.5 48.5V45Z"
            fill={hairColor}
            opacity="0.34"
          />
        )}
        {beardVariant === 3 && (
          <>
            <path
              d="M29.8 43C30.6 54 37.5 63.5 48 64.8C58.5 63.5 65.4 54 66.2 43V47.5C65.2 57.5 58.2 65.5 48 66.2C37.8 65.5 30.8 57.5 29.8 47.5V43Z"
              fill={hairColor}
              opacity="0.92"
            />
            <path d="M40.5 51.5C43 49.5 53 49.5 55.5 51.5" stroke={hairColor} strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}

        {/* Brows */}
        <path
          d={`M35 ${35 + browTilt}L43.5 ${34.2 - browTilt * 0.5}`}
          stroke={hairColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d={`M52.5 ${34.2 - browTilt * 0.5}L61 ${35 + browTilt}`}
          stroke={hairColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Eyes */}
        <ellipse cx="39.5" cy="39.5" rx="3" ry="1.8" fill="#F8FAFC" />
        <ellipse cx="56.5" cy="39.5" rx="3" ry="1.8" fill="#F8FAFC" />
        <circle cx="39.6" cy="39.5" r="1.45" fill="#0F172A" />
        <circle cx="56.6" cy="39.5" r="1.45" fill="#0F172A" />
        <circle cx="40.1" cy="39" r="0.45" fill="#FFFFFF" />
        <circle cx="57.1" cy="39" r="0.45" fill="#FFFFFF" />

        {/* Nose */}
        <path d="M48 38.5V47.5M45.5 48.2C47 49.2 49 49.2 50.5 48.2" stroke={skinDeep} strokeWidth="1.4" strokeLinecap="round" />

        {/* Mouth (focused athletic expression) */}
        <path d="M42.8 54C46 55.2 50 55.2 53.2 54" stroke={skinDeep} strokeWidth="1.7" strokeLinecap="round" />

        {/* Hairstyles */}
        {hairVariant === 0 && (
          <path d="M28.5 36C28 22 36 14 48 14C60 14 68 22 67.5 36C64.5 29 58 26 48 26C38 26 31.5 29 28.5 36Z" fill={hairColor} />
        )}
        {hairVariant === 1 && (
          <>
            <path d="M31 28C31 18.5 38 14 48 14C58 14 65 18.5 65 28L62 24.5H34L31 28Z" fill={hairColor} />
            <path d="M29.5 34V27H32.5V34H29.5ZM63.5 27H66.5V34H63.5V27Z" fill={hairColor} opacity="0.45" />
          </>
        )}
        {hairVariant === 2 && (
          <g fill={hairColor}>
            <circle cx="34" cy="21" r="7.5" />
            <circle cx="43" cy="16.5" r="8.2" />
            <circle cx="53" cy="16.5" r="8.2" />
            <circle cx="62" cy="21" r="7.5" />
            <circle cx="29.5" cy="29" r="5.5" />
            <circle cx="66.5" cy="29" r="5.5" />
          </g>
        )}
        {hairVariant === 3 && (
          <>
            <path d="M27.5 37C27 21 35 13 49 13C61 13 69 20 68.5 36C63 26.5 52 24 27.5 37Z" fill={hairColor} />
            <path d="M36 20C44 17 55 17.5 62 22" stroke={hairHi} strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
          </>
        )}
        {hairVariant === 4 && (
          <>
            <circle cx="48" cy="11.5" r="5.5" fill={hairColor} />
            <path d="M29.5 32C30 20 37.5 15 48 15C58.5 15 66 20 66.5 32C62.5 25.5 56 23.5 48 23.5C40 23.5 33.5 25.5 29.5 32Z" fill={hairColor} />
          </>
        )}
        {hairVariant === 5 && (
          <path d="M30 30C30.5 20.5 37.5 16 48 16C58.5 16 65.5 20.5 66 30C62 24.5 55.5 23 48 23C40.5 23 34 24.5 30 30Z" fill={hairColor} opacity="0.58" />
        )}
      </g>
    </svg>
  );
}
