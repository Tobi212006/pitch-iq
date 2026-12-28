import { useState } from 'react';
import { cn, safeExternalUrl } from '../lib/utils';

interface ClubCrestProps {
  src?: string;
  name: string;
  shortName: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ClubCrestProps['size']>, string> = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-7 w-7 text-[10px]',
  md: 'h-9 w-9 text-[11px]',
  lg: 'h-12 w-12 text-xs',
  xl: 'h-16 w-16 text-sm',
};

export function ClubCrest({
  src,
  name,
  shortName,
  color = '#334155',
  size = 'md',
  className,
}: ClubCrestProps) {
  const [failed, setFailed] = useState(false);
  const cleanUrl = src ? safeExternalUrl(src) : '';

  if (cleanUrl && !failed) {
    return (
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center rounded-lg bg-slate-50/90 p-0.5 ring-1 ring-slate-200/70',
          SIZE_CLASSES[size],
          className,
        )}
      >
        <img
          src={cleanUrl}
          alt={`${name} crest`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain drop-shadow-sm"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-lg border border-slate-900/15 font-mono font-semibold text-white tracking-tight shadow-sm',
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundColor: color }}
      aria-label={`${name} monogram`}
    >
      {shortName.slice(0, 3).toUpperCase()}
    </div>
  );
}
