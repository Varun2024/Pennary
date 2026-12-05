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

SMS/UPI auto-capture, bill reminders (local notifications), home-screen widget, per-category budgets, subscription detection, split with friends, monthly recap story, app lock, export and backup, more minigames. Order and triggers are in `phases.md`.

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
- Still to check on the phone: fonts, safe areas, haptics, back button.
