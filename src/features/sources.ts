/**
 * Whether this build may read text messages and other apps' notifications.
 *
 * Off for the directly installed APK. Google Play Protect in India refuses to install an APK
 * downloaded from a browser, chat app or file manager if it declares READ_SMS or a notification
 * listener, so shipping them makes the whole app uninstallable. The code stays for a future Play
 * Store build, where these permissions go through Google's own review. Turning this on also
 * needs the permission and the service put back in app.json and the two module manifests.
 */
export const SENSITIVE_SOURCES = false;
