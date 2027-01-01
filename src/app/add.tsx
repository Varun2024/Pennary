import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { useStore } from '@/data/store';
import { todayKey } from '@/lib/dates';
import { parseAddLink } from '@/lib/link';
import { useUi } from '@/ui/uiStore';

/**
 * The link pennary://add, used by the home-screen widget and by other apps and agents. With
 * ?amount=450&category=Food&note=Lunch&day=2027-01-01 the add-expense sheet opens filled in.
 * The link never saves anything by itself.
 */
export default function AddLink() {
  const params = useLocalSearchParams();
  const openSheet = useUi((s) => s.openSheet);
  const categories = useStore((s) => s.categories);
  useEffect(() => {
    const link = parseAddLink(params, categories, todayKey());
    openSheet(link ? { kind: 'expense', prefill: { ...link, smsId: '' } } : { kind: 'expense' });
    // Runs once per visit: the link is read as it arrived, not again when categories change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Redirect href="/" />;
}
