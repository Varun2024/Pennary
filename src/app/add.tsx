import { Redirect } from 'expo-router';
import { useEffect } from 'react';

import { useUi } from '@/ui/uiStore';

/** The link pennary://add, used by the home-screen widget: opens the add-expense sheet over Today. */
export default function AddLink() {
  const openSheet = useUi((s) => s.openSheet);
  useEffect(() => {
    openSheet({ kind: 'expense' });
  }, [openSheet]);
  return <Redirect href="/" />;
}
