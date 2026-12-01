export type Palette = {
  bg: string;
  surface: string;
  sunken: string;
  ink: string;
  inkSoft: string;
  line: string;
  /** The one loud block on a screen: the number the screen exists to show. */
  heroBg: string;
  heroInk: string;
  heroSoft: string;
  /** Lime is the single accent. It marks the primary action and the hero figure, nothing else. */
  accent: string;
  onAccent: string;
  good: string;
  bad: string;
  scrim: string;
};

export const light: Palette = {
  bg: '#F3EFE6',
  surface: '#FCFAF5',
  sunken: '#E8E2D5',
  ink: '#16140F',
  inkSoft: '#5C574B',
  line: '#DBD4C4',
  heroBg: '#16140F',
  heroInk: '#F3EFE6',
  heroSoft: '#A9A393',
  accent: '#C8F03C',
  onAccent: '#16140F',
  good: '#1B6E3F',
  bad: '#B3311C',
  scrim: 'rgba(22,20,15,0.48)',
};

export const dark: Palette = {
  bg: '#100F0C',
  surface: '#1B1915',
  sunken: '#26231D',
  ink: '#F3EFE6',
  inkSoft: '#ABA595',
  line: '#322E26',
  heroBg: '#26231D',
  heroInk: '#F3EFE6',
  heroSoft: '#ABA595',
  accent: '#C8F03C',
  onAccent: '#16140F',
  good: '#6FCF8E',
  bad: '#FF8A73',
  scrim: 'rgba(0,0,0,0.62)',
};

/** Category tile colours. Each holds a white glyph at 3:1 or better. */
export const CATEGORY_COLORS = [
  '#D9482B',
  '#B07508',
  '#2F8F4E',
  '#16807F',
  '#2F6BD8',
  '#7453C4',
  '#C73E86',
  '#6B7F12',
  '#8A5A2B',
  '#646B78',
] as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 } as const;

/** Three radii with jobs: controls, cards, and the hero/sheet tier. Circles are for the add button only. */
export const radius = { control: 12, card: 20, hero: 30 } as const;

export const font = {
  display: 'BricolageGrotesque_700Bold',
  displaySemi: 'BricolageGrotesque_600SemiBold',
  body: 'HankenGrotesk_400Regular',
  bodyMedium: 'HankenGrotesk_500Medium',
  bodySemi: 'HankenGrotesk_600SemiBold',
} as const;

export const MIN_TAP = 44;
