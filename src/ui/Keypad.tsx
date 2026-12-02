import { StyleSheet, View } from 'react-native';

import type { KeypadKey } from '@/lib/money';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { Text } from './Text';

const ROWS: readonly (readonly KeypadKey[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'del'],
];

const LABELS: Partial<Record<KeypadKey, string>> = { '.': 'Decimal point', del: 'Delete last digit' };

interface KeypadProps {
  onKey: (key: KeypadKey) => void;
}

/** Amount entry without the system keyboard: big keys, reachable with one thumb. */
export function Keypad({ onKey }: KeypadProps) {
  const theme = useTheme();
  return (
    <View style={styles.pad}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((key) => (
            <Pressy
              key={key}
              label={LABELS[key] ?? key}
              onPress={() => onKey(key)}
              sink={0.92}
              style={[styles.key, { backgroundColor: key === 'del' ? 'transparent' : theme.surface }]}
            >
              {key === 'del' ? (
                <Icon name="del" color={theme.ink} size={26} />
              ) : (
                <Text variant="title" tabular>{key}</Text>
              )}
            </Pressy>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  key: { flex: 1, height: 54, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
