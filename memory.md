# Memory

Purpose: the cheat sheet for resuming work. Read `PLAN.md` progress log first, then this.

## Identity

Pennary: offline personal expense app, Android first, rupees only. Expo SDK 58, TypeScript. Owner wants a UI-led, fully custom, Slice-inspired app with an iOS feel.

## Locked decisions

- Android first (owner chose it, 2026-12-31). iOS later from the same code.
- All components custom drawn. No native widgets, no icon library.
- Offline only. No account, no server.
- Name is Pennary (owner chose it, 2026-12-31; English-only, no Hindi words). Package id `app.pennary.mobile`.
- Agent picked the stack and the design direction. The owner said "dive in with your picks" and has not reviewed `design.md` yet.

## Built

All of MVP in `PLAN.md`. Routes in `src/app`, design system in `src/ui`, forms in `src/features/sheets.tsx`.

## Not built

Everything unchecked in `phases.md`. Notably: no SMS capture. The app lock is built but untested on a phone. Backup, export, restore and bill reminders exist but are untested on a phone.

## Gotchas

- The dev machine (Windows) has no Java or Android SDK. Run with `npx expo start` and Expo Go on a phone, or `npx expo start --web` for a browser.
- Do not set `CI=1` when starting the dev server: it turns off file watching and the browser shows stale code.
- `metro.config.js` adds WASM and cross-origin headers so expo-sqlite works on web. Web is for checking layouts, not a shipping target.
- Expo's tab `TabSlot` needs a `flex: 1` wrapper or the custom tab bar falls off the bottom.
- eslint runs React Compiler rules: use `sharedValue.get()/.set()`, and do not read refs during render.
- `adjustsFontSizeToFit` does nothing on web, so long amounts look truncated in the browser at 320px but shrink on Android.
- Screenshots from browser checks land in `.playwright-mcp/` (git-ignored).

- The repo is github.com/Varun2024/Pennary, branch `main`. Its first seven commits are backdated (29 Nov to 5 Dec 2026) at the owner's request.
- The template's MIT licence file (copyright Expo) was removed. The project has no licence yet; that is the owner's call.

- Automatic backup must never write when the app is empty, and erase-all must turn it off: both protect the last good backup file from being overwritten.

- No Play Store launch for now (owner, 2026-12-31). Distribution is a directly installed APK, so the Play SMS-permission review and the Play fee do not apply yet.

- Releases: name the APK `Pennary.apk` every time, or the website's "latest" download link breaks. Publish with `gh release create vX.Y.Z Pennary.apk`.
- The widget file must keep every constant inside the widget function; it runs outside the app.

- Bank messages are only ever suggestions the person confirms. Do not turn this into silent auto-logging without the owner asking: the parser can be wrong.
- `modules/pay-feed` (notification listener, share target) and `modules/sms-inbox` are local native modules. Changing it needs a new APK; an over-the-air update cannot deliver it.

- Every "month" in `src/lib` is a budget month: functions take a trailing `startDay` (default 1) and screens pass `settings.budgetStart`. New month maths must use `cycleRange`/`cycleOf`, never `day.startsWith(month)`.
- `eas update` crashes in the export step on this machine unless run with `NODE_OPTIONS=--max-old-space-size=8192`.
- `Tx.paidWith` is an optional tag (`''`, `cash`, `upi`, `card`; `src/lib/pay.ts`), not an account: there are no balances. Database schema is version 7. The add sheet shows it as one chip that steps through the choices, because three chips pushed Save below the fold.

- `mcp/` is a separate Node package (its own `npm install`, excluded from the app's tsconfig). It imports `src/lib` directly, so keep `src/lib/agent.ts`, `backup.ts` and what they import free of React Native imports. Links into the app only ever fill a sheet; never make a link save by itself, because any app or web page can open one.

- Never declare READ_SMS, RECEIVE_SMS, a notification listener or an accessibility service in the sideloaded APK: Play Protect in India then refuses the install outright. Check `npx expo config --type introspect` before building.

- To ship a JavaScript-only change to installed apps: `eas update --channel preview --environment preview --platform android --message "..." --non-interactive`. It reaches only installs whose app version matches `version` in app.json, so do not bump the version for an over-the-air change. It applies on the second launch after publishing.

## Owner preferences seen

- Wants suggestions offered, then decisions made for them. Dislikes cheap copies of other apps.
- Global rules: tests for logic, honesty about what was not verified, no over-building.

## Resume checklist

1. Read the `PLAN.md` log.
2. `npm test`, then `npx @expo/agent-cli typecheck` and `lint`.
3. `npx expo start`, open on the phone, work through the unchecked items in `phases.md` phase 1.
