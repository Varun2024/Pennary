# PLAN

Purpose: what Pennary is, what is in and out of scope, and the running progress log. Read the log first every session.

## Product

Pennary (penny + diary; name chosen by the owner on 2026-12-31) is an offline-first personal money app for Android, built for Indian daily spending in rupees. It should be the one place for daily expenses, recurring bills (wifi, recharge, rent, gym), savings goals and spending insight, with small daily money habits and a minigame to keep it opened.

Owner's brief: UI/UX heavy, every component custom drawn (no stock native widgets), Slice-inspired with an iOS feel, fast, works with or without internet.

## MVP scope (built, see log)

- Log an expense in a few taps: custom keypad, category, day, note. Edit and delete.
- Custom categories: add with icon and colour, hide.
- Monthly budget and a "safe to spend today" figure that holds back unpaid bills.
- Recurring bills with due dates, two-week due strip, mark paid (logs the expense, advances the cycle).
- Savings goals with deposits and withdrawals.
- Insights per month: total, same-point comparison with last month, category donut, daily bars.
- One daily money habit note, a logging streak, no-spend days.
- Minigame: "Higher or lower", built from the player's own category totals.
- Light and dark themes.

## Phase 2 (pitched to the owner, not built)

SMS/UPI auto-capture, bill reminders (local notifications), home-screen widget, per-category budgets, subscription detection, split with friends, monthly recap story, app lock, more minigames. (Export and backup are built.) Order and triggers are in `phases.md`.

## Skipped on purpose

Accounts, servers, sync, ads, bank linking, multi-currency, iOS build (needs a Mac or paid cloud build).

## Stack

Expo SDK 58 (React Native 0.88, TypeScript strict), expo-router, Reanimated 4, react-native-svg, expo-sqlite, zustand, jest-expo. Rationale in `architecture.md`.

## Folders

```
src/app        routes: (tabs)/index|bills|insights|goals, play, settings, history
src/features   sheets (add/edit forms), TxRow, shared form parts
src/ui         design system: Text, Icon, Pressy, Sheet, Keypad, kit, charts, Screen
src/theme      tokens, useTheme
src/data       db.ts (SQLite), store.ts (zustand, validation)
src/lib        pure logic + lib.test.ts
```

## Progress log

### 2026-12-31

- Scaffolded Expo SDK 58 app, design system, all MVP screens and sheets.
- 40 unit tests on money, dates, bill cycles, safe-to-spend, streak, game. tsc and eslint clean.
- Verified in a browser at 390px and 320px, light and dark: every flow clicked through, no console errors. Android JS bundle exports.
- Independent code review run; fixed: bill paid today no longer counts against today's allowance, all writes go through one queue with atomic transactions, double-tap guards on Mark paid and Add category, screen behind an open sheet hidden from TalkBack. 41 tests.
- Known gaps from that review, not fixed: no undo for an accidental Mark paid (deleting the logged expense does not move the due date back); a 28-day bill that falls twice in one month is held back once; Insights stays on the old month if left open across a month change.
- Renamed from the working name Kharcha to Pennary. A web screen found no conflicting app or trademark; the IP India and USPTO registries were not searched directly, so check them before publishing.
- Owner ran it in Expo Go and reported the sheet collapsing when the keyboard opened. Cause: Android already resized the window and the sheet added the keyboard height again. Sheet now measures the real overlap. Fix not yet confirmed on the phone.
- Added Penn the mascot (five moods driven by real data) and the app icon. 48 tests.
- Owner confirmed the keyboard fix on the phone.
- New start: animated intro (Penn on ink, wordmark) and a first-run welcome that leads to setting a budget. Native splash configured for standalone builds.
- Pushed to github.com/Varun2024/Pennary as seven commits. At the owner's request they are dated 29 Nov to 5 Dec 2026; the work itself was done on 2026-12-31.
- Fixed the three known review gaps: deleting the latest payment of a bill makes it due again (schema v2 adds `transactions.prev_due`); a day-based bill that falls twice before month end is held back twice; Insights follows the calendar across a month change.
- Backup and export: JSON backup through the share sheet, CSV export of expenses, restore from a backup file with strict validation and an all-or-nothing replace. 61 tests.
- Not verified on a phone: sharing a file, picking a file, and a full restore. Browser checks covered the database upgrade, the payment undo and the Settings controls.
- Bill reminders: local notifications at 9:00 the day before and on the due day, rebuilt whenever bills change and on launch. Off until switched on in Settings or Bills, which asks for permission. 64 tests cover the planning; the notifications themselves have not been seen on a phone.
- Per-category monthly limits (schema v3 adds `categories.budget`): set from Settings or by tapping a category in Insights. The add-expense sheet shows what is left, Insights bars measure the limit, and Penn warns at four fifths and when a limit is passed. 69 tests.
- App lock: uses the phone's own fingerprint, face or screen lock (no separate PIN is stored). Asks at launch and after 30 seconds in the background. If the phone's lock is removed the app lock turns itself off rather than locking the owner out. A restore keeps this phone's lock setting. Not testable in a browser, so untested until run on the phone.
- Still to check on the phone: fonts, safe areas, haptics, back button, backup and restore, a reminder arriving, the app lock.
