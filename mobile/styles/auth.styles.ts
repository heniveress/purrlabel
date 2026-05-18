import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Colors } from '@/constants/theme';

export const FEATURES = [
  {
    icon: 'qr-code-scanner' as const,
    label: 'Scan',
    color: Colors.primary,
    bg: 'rgba(171,194,112,0.14)',
    border: 'rgba(171,194,112,0.32)',
  },
  {
    icon: 'menu-book' as const,
    label: 'Personalized\nfeed guide',
    color: Colors.secondary,
    bg: 'rgba(246,202,119,0.14)',
    border: 'rgba(246,202,119,0.32)',
  },
  {
    icon: 'auto-awesome' as const,
    label: 'AI\nAnalysis',
    color: Colors.tertiary,
    bg: 'rgba(241,171,115,0.14)',
    border: 'rgba(241,171,115,0.32)',
  },
] satisfies {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  color: string;
  bg: string;
  border: string;
}[];
