import { Redirect } from 'expo-router';

/** A link Pennary does not know, from another app or an old shortcut, lands on Today. */
export default function NotFound() {
  return <Redirect href="/" />;
}
