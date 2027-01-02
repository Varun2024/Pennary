import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Pennary's own icon set, drawn on a 24 grid. Each glyph is a soft body (DIM) with solid
 * details on top, so icons read as small objects rather than outlines.
 */
const DIM = 0.34;

type Draw = (c: string) => ReactNode;

const stroke = (c: string, d: string, width = 2.2, opacity = 1) => (
  <Path d={d} stroke={c} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={opacity} />
);

const ICONS = {
  home: (c) => (
    <>
      <Path d="M4 10.5 12 4l8 6.5V20H4z" fill={c} opacity={DIM} />
      {stroke(c, 'M3 11 12 3.8 21 11')}
      <Rect x={10} y={14} width={4} height={6} rx={1} fill={c} />
    </>
  ),
  receipt: (c) => (
    <>
      <Path d="M5 3h14v18l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6L5 21z" fill={c} opacity={DIM} />
      <Rect x={8} y={7.5} width={8} height={2} rx={1} fill={c} />
      <Rect x={8} y={11.5} width={5} height={2} rx={1} fill={c} />
    </>
  ),
  chart: (c) => (
    <>
      <Rect x={4} y={12} width={4} height={8} rx={1.2} fill={c} opacity={DIM} />
      <Rect x={10} y={7} width={4} height={13} rx={1.2} fill={c} />
      <Rect x={16} y={3.5} width={4} height={16.5} rx={1.2} fill={c} opacity={DIM} />
    </>
  ),
  flag: (c) => (
    <>
      <Path d="M7.2 4.5h11l-2.6 4 2.6 4h-11z" fill={c} opacity={DIM} />
      <Rect x={5} y={3} width={2.2} height={18} rx={1.1} fill={c} />
    </>
  ),
  list: (c) => (
    <>
      <Circle cx={5} cy={7} r={1.8} fill={c} opacity={DIM} />
      <Circle cx={5} cy={12} r={1.8} fill={c} opacity={DIM} />
      <Circle cx={5} cy={17} r={1.8} fill={c} opacity={DIM} />
      <Rect x={9} y={5.8} width={12} height={2.4} rx={1.2} fill={c} />
      <Rect x={9} y={10.8} width={12} height={2.4} rx={1.2} fill={c} />
      <Rect x={9} y={15.8} width={8} height={2.4} rx={1.2} fill={c} />
    </>
  ),
  heart: (c) => (
    <Path d="M12 20.5C5.5 16 3 12.6 3 9.2 3 6.5 5 4.5 7.5 4.5c1.8 0 3.4 1 4.5 2.6 1.1-1.6 2.7-2.6 4.5-2.6C19 4.5 21 6.5 21 9.2c0 3.4-2.5 6.8-9 11.3z" fill={c} />
  ),
  plus: (c) => (
    <>
      <Rect x={10.6} y={4} width={2.8} height={16} rx={1.4} fill={c} />
      <Rect x={4} y={10.6} width={16} height={2.8} rx={1.4} fill={c} />
    </>
  ),
  close: (c) => stroke(c, 'M6.5 6.5l11 11M17.5 6.5l-11 11', 2.4),
  back: (c) => stroke(c, 'M14.5 5 8 12l6.5 7', 2.4),
  scan: (c) => stroke(c, 'M4 8.5V5h3.5M16.5 5H20v3.5M20 15.5V19h-3.5M7.5 19H4v-3.5M8 12h8', 2.2),
  forward: (c) => stroke(c, 'M9.5 5 16 12l-6.5 7', 2.4),
  check: (c) => stroke(c, 'M5 12.5 10 17.5 19 7', 2.6),
  up: (c) => stroke(c, 'M12 19V5.5M6 11l6-6 6 6', 2.4),
  down: (c) => stroke(c, 'M12 5v13.5M6 13l6 6 6-6', 2.4),
  del: (c) => (
    <>
      <Path d="M8.5 5H20a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8.5L2.5 12z" fill={c} opacity={DIM} />
      {stroke(c, 'M11.5 9.5l5 5M16.5 9.5l-5 5', 2)}
    </>
  ),
  trash: (c) => (
    <>
      <Path d="M6.5 8h11l-.8 12a1 1 0 0 1-1 .9H8.3a1 1 0 0 1-1-.9z" fill={c} opacity={DIM} />
      <Rect x={4} y={5} width={16} height={2.4} rx={1.2} fill={c} />
      <Rect x={9.5} y={2.8} width={5} height={2.4} rx={1} fill={c} />
    </>
  ),
  sliders: (c) => (
    <>
      <Rect x={3} y={6} width={18} height={2} rx={1} fill={c} opacity={DIM} />
      <Circle cx={9} cy={7} r={3} fill={c} />
      <Rect x={3} y={16} width={18} height={2} rx={1} fill={c} opacity={DIM} />
      <Circle cx={15} cy={17} r={3} fill={c} />
    </>
  ),
  flame: (c) => (
    <Path
      d="M12 2.5c.6 3.2 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .8-3.4 1.8-4.5.3 1.4 1 2.2 1.9 2.5C9.9 8.3 10.6 5 12 2.5z"
      fill={c}
    />
  ),
  calendar: (c) => (
    <>
      <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} fill={c} opacity={DIM} />
      <Rect x={3.5} y={5} width={17} height={4.5} rx={2} fill={c} />
      <Rect x={7} y={2.8} width={2.2} height={4} rx={1.1} fill={c} />
      <Rect x={14.8} y={2.8} width={2.2} height={4} rx={1.1} fill={c} />
    </>
  ),
  dice: (c) => (
    <>
      <Rect x={3.5} y={3.5} width={17} height={17} rx={4} fill={c} opacity={DIM} />
      <Circle cx={8.5} cy={8.5} r={1.7} fill={c} />
      <Circle cx={15.5} cy={8.5} r={1.7} fill={c} />
      <Circle cx={12} cy={12} r={1.7} fill={c} />
      <Circle cx={8.5} cy={15.5} r={1.7} fill={c} />
      <Circle cx={15.5} cy={15.5} r={1.7} fill={c} />
    </>
  ),
  food: (c) => (
    <>
      {stroke(c, 'M9 4c-1 1.2 1 2.3 0 3.8M14.5 4c-1 1.2 1 2.3 0 3.8', 2, 0.45)}
      <Path d="M3 11.5h18c0 4.7-3.6 8-9 8s-9-3.3-9-8z" fill={c} />
    </>
  ),
  basket: (c) => (
    <>
      <Path d="M3.5 10h17l-1.6 9.2a1 1 0 0 1-1 .8H6.1a1 1 0 0 1-1-.8z" fill={c} opacity={DIM} />
      {stroke(c, 'M8 10l3-6M16 10l-3-6', 2)}
      <Rect x={2.5} y={9} width={19} height={2.6} rx={1.3} fill={c} />
    </>
  ),
  transit: (c) => (
    <>
      <Rect x={4.5} y={3.5} width={15} height={14.5} rx={3} fill={c} opacity={DIM} />
      <Rect x={7} y={6} width={10} height={4.5} rx={1} fill={c} />
      <Circle cx={8.3} cy={19.2} r={1.8} fill={c} />
      <Circle cx={15.7} cy={19.2} r={1.8} fill={c} />
      <Circle cx={8} cy={14.2} r={1.1} fill={c} />
      <Circle cx={16} cy={14.2} r={1.1} fill={c} />
    </>
  ),
  bag: (c) => (
    <>
      <Path d="M5 8.5h14l1 11.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" fill={c} opacity={DIM} />
      {stroke(c, 'M8.5 11V7a3.5 3.5 0 0 1 7 0v4', 2)}
    </>
  ),
  health: (c) => (
    <>
      <Rect x={3.5} y={3.5} width={17} height={17} rx={4.5} fill={c} opacity={DIM} />
      <Rect x={10.4} y={7} width={3.2} height={10} rx={1} fill={c} />
      <Rect x={7} y={10.4} width={10} height={3.2} rx={1} fill={c} />
    </>
  ),
  ticket: (c) => (
    <>
      <Path
        d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"
        fill={c}
        opacity={DIM}
      />
      <Rect x={13.9} y={8} width={2} height={2} rx={1} fill={c} />
      <Rect x={13.9} y={11} width={2} height={2} rx={1} fill={c} />
      <Rect x={13.9} y={14} width={2} height={2} rx={1} fill={c} />
    </>
  ),
  phone: (c) => (
    <>
      <Rect x={6.5} y={2.5} width={11} height={19} rx={2.8} fill={c} opacity={DIM} />
      <Rect x={10} y={17.5} width={4} height={1.8} rx={0.9} fill={c} />
    </>
  ),
  wifi: (c) => (
    <>
      {stroke(c, 'M4 10a11.5 11.5 0 0 1 16 0', 2.3, 0.45)}
      {stroke(c, 'M7.2 13.6a6.8 6.8 0 0 1 9.6 0', 2.3)}
      <Circle cx={12} cy={18} r={1.9} fill={c} />
    </>
  ),
  gym: (c) => (
    <>
      <Rect x={3.6} y={7} width={3.6} height={10} rx={1.4} fill={c} opacity={DIM} />
      <Rect x={16.8} y={7} width={3.6} height={10} rx={1.4} fill={c} opacity={DIM} />
      <Rect x={7} y={10.8} width={10} height={2.4} fill={c} />
      <Rect x={1.4} y={9.5} width={2.2} height={5} rx={1} fill={c} />
      <Rect x={20.4} y={9.5} width={2.2} height={5} rx={1} fill={c} />
    </>
  ),
  book: (c) => (
    <>
      <Path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z" fill={c} opacity={DIM} />
      <Path d="M4 20a2 2 0 0 1 2-2h13v3H6a2 2 0 0 1-2-1z" fill={c} />
      <Rect x={8} y={7} width={7} height={2} rx={1} fill={c} />
    </>
  ),
  plane: (c) => (
    <>
      <Path d="M21 3 2.5 10.2l6.8 2.6z" fill={c} opacity={DIM} />
      <Path d="M21 3 9.3 12.8v6.7l3.4-4.5 4.3 2.8z" fill={c} />
    </>
  ),
  gift: (c) => (
    <>
      <Rect x={4} y={11} width={16} height={9.5} rx={1.5} fill={c} opacity={DIM} />
      <Rect x={3} y={7} width={18} height={4} rx={1.2} fill={c} />
      <Rect x={10.8} y={7} width={2.4} height={13.5} fill={c} />
      {stroke(c, 'M12 7c-1-3-5-3.5-5-1.2C7 7 10 7 12 7zm0 0c1-3 5-3.5 5-1.2C17 7 14 7 12 7z', 1.8)}
    </>
  ),
  fuel: (c) => (
    <>
      <Rect x={4} y={3.5} width={10} height={17} rx={2} fill={c} opacity={DIM} />
      <Rect x={6.5} y={6} width={5} height={4} rx={1} fill={c} />
      {stroke(c, 'M14 12h2.2a1.8 1.8 0 0 1 1.8 1.8v3a1.6 1.6 0 0 0 3.2 0V9l-2.7-2.7', 2)}
    </>
  ),
  coffee: (c) => (
    <>
      <Path d="M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill={c} opacity={DIM} />
      {stroke(c, 'M16 10h1.5a2.5 2.5 0 0 1 0 5H16', 2)}
      {stroke(c, 'M8 3.2v2.3M12 3.2v2.3', 2)}
    </>
  ),
  coin: (c) => (
    <>
      <Circle cx={12} cy={12} r={9} fill={c} opacity={DIM} />
      {stroke(c, 'M8.5 8h7M8.5 11h7M8.5 8h2.2a3 3 0 0 1 0 6H8.5l5 4.5', 1.9)}
    </>
  ),
  dots: (c) => (
    <>
      <Circle cx={5.5} cy={12} r={2.1} fill={c} />
      <Circle cx={12} cy={12} r={2.1} fill={c} />
      <Circle cx={18.5} cy={12} r={2.1} fill={c} />
    </>
  ),
} satisfies Record<string, Draw>;

export type IconName = keyof typeof ICONS;

/** Icons a person can choose for a category or a goal. */
export const PICKABLE_ICONS: readonly IconName[] = [
  'food', 'basket', 'coffee', 'transit', 'fuel', 'bag', 'receipt', 'home', 'phone', 'wifi',
  'gym', 'health', 'ticket', 'book', 'plane', 'gift', 'coin', 'dots',
];

export function isIconName(name: string): name is IconName {
  return name in ICONS;
}

interface IconProps {
  /** Stored names come from the database, so an unknown one falls back to 'dots'. */
  name: IconName | (string & {});
  color: string;
  size?: number;
}

export function Icon({ name, color, size = 24 }: IconProps) {
  const draw: Draw = isIconName(name) ? ICONS[name] : ICONS.dots;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">{draw(color)}</Svg>
  );
}
