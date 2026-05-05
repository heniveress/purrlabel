import { Colors } from '@/constants/theme';
import { ActivityLevel, CatGender } from '@/types/cat';

export const AVATAR_STYLES = [
  { bg: Colors.primaryFixed, border: Colors.primary },
  { bg: Colors.secondaryFixed, border: Colors.secondary },
  { bg: Colors.tertiaryFixed, border: Colors.tertiary },
] as const;

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  LOW: 'Low Activity',
  MEDIUM: 'Medium Activity',
  HIGH: 'High Activity',
};

export const GENDER_LABELS: Record<CatGender, string> = {
  FEMALE: '♀ Female',
  MALE: '♂ Male',
};

export const GENDER_SYMBOL: Record<CatGender, string> = {
  FEMALE: '♀',
  MALE: '♂',
};

export function formatAge(birthDateStr: string): string {
  const now = new Date();
  const birth = new Date(birthDateStr);
  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (months < 1) return '< 1m';
  if (months < 12) return `${months}m`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m > 0 ? `${y}y ${m}m` : `${y}y`;
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
