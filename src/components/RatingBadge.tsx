interface RatingBadgeProps {
  value: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function ratingToneClass(value: number): string {
  if (value >= 85) return 'text-[#E5C158] border-[#D4AF37]/60 bg-[#D4AF37]/12';
  if (value >= 78) return 'text-[#14D392] border-[#10B981]/55 bg-[#10B981]/12';
  if (value >= 70) return 'text-slate-100 border-white/25 bg-white/[0.06]';
  return 'text-slate-400 border-white/12 bg-white/[0.03]';
}

export function ratingTextClass(value: number): string {
  if (value >= 85) return 'text-[#E5C158]';
  if (value >= 78) return 'text-[#14D392]';
  if (value >= 70) return 'text-slate-100';
  return 'text-slate-400';
}

export function RatingBadge({ value, size = 'sm', className = '' }: RatingBadgeProps) {
  const dims =
    size === 'xs'
      ? 'min-w-[26px] h-[20px] px-1 text-xs'
      : size === 'sm'
        ? 'min-w-[30px] h-[24px] px-1.5 text-sm'
        : size === 'md'
          ? 'min-w-[38px] h-[30px] px-2 text-xl'
          : 'min-w-[54px] h-[44px] px-2.5 text-4xl';

  return (
    <span
      className={`inline-flex items-center justify-center font-display font-extrabold italic leading-none tabular-nums border rounded-[2px] shrink-0 ${dims} ${ratingToneClass(value)} ${className}`}
    >
      {value}
    </span>
  );
}
