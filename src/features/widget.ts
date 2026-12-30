/** The home-screen widget exists on Android only; elsewhere keeping it in sync is a no-op. */
export function startWidgetSync(): () => void {
  return () => undefined;
}
