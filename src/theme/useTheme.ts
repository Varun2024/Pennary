import { useColorScheme } from 'react-native';

import { useStore } from '@/data/store';

import { dark, light, type Palette } from './tokens';

export function useIsDark(): boolean {
  const system = useColorScheme();
  const pref = useStore((s) => s.settings.theme);
  return pref === 'system' ? system === 'dark' : pref === 'dark';
}

export function useTheme(): Palette {
  return useIsDark() ? dark : light;
}
