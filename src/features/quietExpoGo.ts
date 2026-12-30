import { LogBox } from 'react-native';

// Expo Go on Android cannot receive push notifications, and the notifications package says so
// in a warning banner every launch. Pennary only uses local reminders, which do work there,
// so the banner is noise. It never appears in a standalone build.
LogBox.ignoreLogs(['[expo-notifications] Push notifications']);
