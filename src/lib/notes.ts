import { diffDays } from './dates';

/** Short money habits, one shown per day. Advice only: no statistics, no promises. */
export const NOTES: readonly string[] = [
  'Log it the moment you pay. A spend you remember tonight is a spend you round down.',
  'Before a purchase over ₹1,000, wait one night. If you still want it tomorrow, buy it.',
  'Pay your savings first, on the day money comes in. Spend what is left, not the reverse.',
  'Small daily spends hide best. Add up one week of chai, snacks and autos and look at the total.',
  'A subscription you have not opened this month is a donation. Cancel it today.',
  'Check your bill dates once a week. A late fee is the worst thing money can buy.',
  'Name every savings goal. "Trip to Goa" survives temptation better than "savings".',
  'When you get a raise, raise your savings by half of it before your lifestyle notices.',
  'Carry one payment method for daily spends. Fewer wallets, fewer leaks.',
  'Compare the price per month, not the sticker. A yearly plan is only cheaper if you use it all year.',
  'A no-spend day is a win. Mark it, and try for two in a row.',
  'Free delivery over ₹499 is not a reason to add ₹200 of things you did not want.',
  'Three months of expenses set aside turns an emergency into an inconvenience.',
  'Split the bill at the table, not next week. Money between friends should be settled fast.',
  'If an EMI makes something affordable, it is not affordable yet.',
  'Recharge plans get cheaper per day as they get longer. Check the 84 day price before the 28 day one.',
  'Look at last month before planning this one. Your budget should describe you, not flatter you.',
  'Eat before you order groceries. Hunger adds things to the cart.',
  'Unsubscribe from sale emails. You cannot want what you never saw.',
  'One category always runs over. Find yours and give it an honest number.',
  'Cash back is a discount on spending, not income. Buying nothing gives you 100% back.',
  'Write down why you are saving. Read it when a sale tries to change your mind.',
  'Review your spending on the same day every week. Ten minutes is enough.',
  'A bigger number in the bank is not the goal. More choices is.',
  'Round up what you save. ₹4,650 becomes ₹5,000, and you will not miss the difference.',
  'Late night shopping is rarely about the thing. Add it to the cart and decide in the morning.',
  'Keep bill money separate from spending money, even if it is only in your head.',
  'The cheapest month is the one where you already know what is due.',
];

const EPOCH = '2026-01-01';

export function noteForDay(day: string): string {
  const index = ((diffDays(EPOCH, day) % NOTES.length) + NOTES.length) % NOTES.length;
  return NOTES[index] ?? NOTES[0]!;
}
