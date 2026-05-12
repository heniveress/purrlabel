import Svg, { Ellipse, Path } from 'react-native-svg';

import { Colors } from '@/constants/theme';

export function PawSVG({ size = 100, color = '#FEFDEE' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill={color}>
      <Ellipse cx="22" cy="28" rx="10" ry="13" />
      <Ellipse cx="44" cy="18" rx="10" ry="13" />
      <Ellipse cx="66" cy="20" rx="10" ry="13" />
      <Ellipse cx="84" cy="36" rx="9" ry="12" />
      <Path d="M50 95 C25 95 14 75 18 58 C21 45 31 35 42 31 C46 29 50 28 54 29 C65 32 78 43 82 58 C86 75 75 95 50 95Z" />
    </Svg>
  );
}

export const STEPS = [
  ,
  'Reading label…',
  'Identifying ingredients…',
  'Scoring nutrition…',
  'Almost done!',
];

export function PawIcon({ size = 44, color = Colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Ellipse cx={22} cy={31} rx={10} ry={8} fill={color} />
      <Ellipse cx={10} cy={19} rx={4.5} ry={5.5} fill={color} />
      <Ellipse cx={18} cy={14} rx={4.5} ry={5.5} fill={color} />
      <Ellipse cx={26} cy={14} rx={4.5} ry={5.5} fill={color} />
      <Ellipse cx={34} cy={19} rx={4.5} ry={5.5} fill={color} />
    </Svg>
  );
}
