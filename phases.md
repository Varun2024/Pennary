# Phases

Purpose: what gets built in what order, and what has to be true before moving on.

## Phase 0: foundation (done 2026-12-31)

- [x] Expo SDK 58 scaffold, router, SQLite, design system
- [x] Unit tests for money, dates, bills, safe-to-spend, streak, game

## Phase 1: MVP on a real phone

- [x] Expenses, categories, budget, bills, goals, insights, habit note, streak, minigame, themes
- [x] Browser click-through at 390px and 320px, light and dark
- [ ] Run in Expo Go on the owner's Android phone
- [ ] Fix what the phone shows: keyboard over sheets, safe areas, font rendering, haptics, back button
- [ ] Owner reviews `design.md` direction
- [ ] Search "Pennary" in the IP India and USPTO trademark registries (Class 9 and 36) before publishing

Trigger to advance: owner has logged real expenses for a week and lists what annoyed them.

## Phase 2: keep the data safe, then remind

- [x] Export to CSV and a JSON backup with restore (built 2026-12-31)
- [ ] Prove backup and restore on the phone: save a backup, clear the app, restore it
- [x] Bill reminders with local notifications (built 2026-12-31)
- [ ] See a reminder arrive on the phone
- [x] App lock using the phone's fingerprint or screen lock (built 2026-12-31, untested on a phone)
- [x] Per-category budgets (built 2026-12-31)

Trigger to advance: backup and restore proven on a second install.

## Phase 3: capture without typing (needs a development build)

- [ ] SMS/UPI auto-capture: parse bank messages into suggested expenses the user confirms
- [ ] Home-screen widget for quick add and safe-to-spend
- [x] Subscription detection from repeating amounts (built 2026-12-31, needs no special build)

Needs Android Studio or cloud builds, and a Play Store SMS permission declaration if published. Trigger to advance: auto-capture suggests the right amount and merchant on the owner's own bank messages.

## Phase 4: reasons to come back

- [x] Monthly recap story (built 2026-12-31)
- [x] Split with friends, equal shares (built 2026-12-31)
- [x] Second minigame, Near enough (built 2026-12-31)
- [ ] Unequal splits, and splitting when a friend paid
- [ ] Drag-to-dismiss sheets, shared-element transitions

## Skipped forever (unless the owner says otherwise)

Accounts and cloud sync, ads, bank account linking, investment tracking, multi-currency.
