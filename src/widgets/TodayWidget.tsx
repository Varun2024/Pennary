import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

export type TodayWidgetProps = {
  /** "Safe to spend today", "Over today's limit by" or "Spent today". */
  label: string;
  figure: string;
  over: boolean;
  spent: string;
  /** The day the figures were worked out for, since the widget only refreshes when the app runs. */
  asOf: string;
};

/**
 * Home-screen widget: today's figure at a glance, and a button straight into adding an expense.
 * It runs outside the app, so everything it shows arrives through props and every constant
 * lives inside the function.
 */
const TodayWidget = (props: TodayWidgetProps) => {
  'widget';
  const INK = '#16140F';
  const PAPER = '#F3EFE6';
  const SOFT = '#A9A393';
  const LIME = '#C8F03C';
  const OVER = '#FF8A73';
  return (
    <Column modifiers={[fillMaxSize(), background(INK), cornerRadius(24), paddingAll(16), openURL('pennary://')]}>
      <Text color={SOFT} style={{ fontSize: 12, fontWeight: '500' }}>{props.label}</Text>
      <Text color={props.over ? OVER : LIME} style={{ fontSize: 30, fontWeight: '700' }} maxLines={1}>{props.figure}</Text>
      <Text color={PAPER} style={{ fontSize: 12, fontWeight: '500' }} maxLines={1}>{props.spent}</Text>
      <Text color={SOFT} style={{ fontSize: 11 }} maxLines={1}>{props.asOf}</Text>
      <Spacer modifiers={[height(8)]} />
      <Row modifiers={[fillMaxWidth()]}>
        <Box modifiers={[background(LIME), cornerRadius(12), padding(14, 8, 14, 8), openURL('pennary://add')]}>
          <Text color={INK} style={{ fontSize: 13, fontWeight: '700' }}>+ Add expense</Text>
        </Box>
      </Row>
    </Column>
  );
};

export default createWidget('PennaryToday', TodayWidget, {
  label: 'Spent today',
  figure: '₹0',
  over: false,
  spent: 'Open Pennary to start',
  asOf: '',
});
