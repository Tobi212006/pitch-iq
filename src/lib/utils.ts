import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPct(val: number, decimals = 1): string {
  return `${(val * 100).toFixed(decimals)}%`;
}

export function formatKickoff(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBC';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBC';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatRelativeCountdown(iso: string): string {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 'TBC';
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Kickoff passed';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `In ${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `In ${hrs}h ${mins % 60}m`;
  const days = Math.floor(hrs / 24);
  return `In ${days}d ${hrs % 24}h`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function safeExternalUrl(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.25;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Ensures pale club primary colors (e.g. Spurs, Fulham, Newcastle, Leeds)
 * always render with vibrant readable energy on crisp white studio cards.
 */
export function getClubEnergyAccent(primaryColor: string, secondaryColor?: string): string {
  const p = primaryColor || '#0A1628';
  const s = secondaryColor || '#0F172A';
  if (hexLuminance(p) > 0.72) {
    if (hexLuminance(s) < 0.72) return s;
    return '#1E293B';
  }
  return p;
}

export function getClubHeroGradient(primaryColor: string, secondaryColor?: string): string {
  const accent = getClubEnergyAccent(primaryColor, secondaryColor);
  const comp = secondaryColor && hexLuminance(secondaryColor) < 0.65 && secondaryColor !== accent
    ? secondaryColor
    : '#0A1628';
  return `linear-gradient(125deg, ${accent} 0%, ${comp} 100%)`;
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

