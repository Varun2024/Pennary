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

- [x] SMS/UPI capture: bank messages become suggested expenses the user confirms (built 2026-12-31)
- [x] Payment-app notifications, share to Pennary, and CSV statement import (built 2026-12-31)
- [ ] SMS and notification reading are switched off in the sideloaded APK (Play Protect blocks installs that declare them). They can only ship through the Play Store, with Google's permission review
- [ ] Tune the parser against the owner's real bank messages and notifications
- [x] Statement import for PDF (PDFBox on the phone, passwords supported) and Excel (SheetJS), built 2026-12-31 for 1.6.0. Not yet tried on the owner's real statements
- [x] Home-screen widget for quick add and safe-to-spend (built 2026-12-31, needs a new APK to test)
- [x] Subscription detection from repeating amounts (built 2026-12-31, needs no special build)

Needs Android Studio or cloud builds. The owner is not publishing on the Play Store yet, so the app ships as a directly installed APK and no Play SMS declaration is needed for now. Trigger to advance: auto-capture suggests the right amount and merchant on the owner's own bank messages.

## Phase 4: reasons to come back

- [x] Monthly recap story (built 2026-12-31)
- [x] Split with friends, equal shares (built 2026-12-31)
- [x] Second minigame, Near enough (built 2026-12-31)
- [x] Unequal splits, and splitting when a friend paid (built 2026-12-31)
- [x] Edit bills, categories and goals; optional income; drag-to-close sheets (built 2026-12-31)
- [ ] Drag-to-dismiss sheets, shared-element transitions
- [x] Interactive onboarding (requested by the owner, built 2026-12-31): replaces the Welcome screen. The person logs one real expense and sets a budget with the app's own keypad; every step can be skipped and nothing is saved until the last button. Checked in a browser, not yet on a phone

## Phase 5: launch website (requested by the owner, 2026-12-31)

- [x] A launch site in `website/` (plain HTML, CSS and JS, no build step), built 2026-12-31
- [x] Research done: stickitupx.com and budgeting-app sites. Borrowed two ideas only: show the product working, and let visitors play with it (the safe-to-spend calculator and Penn's moods)
- [x] Pennary's own identity, real screenshots with sample entries (said so in the footer), no invented numbers, reviews or user counts
- [ ] The download button points at the GitHub releases page, which is empty until the first APK is published there
- [x] A privacy policy page (2026-12-31)
- [ ] Deploy: owner asked to use Expo hosting instead of Cloudflare (`eas deploy --export-dir website`)

## Phase 6: let an AI agent use Pennary (requested by the owner, 2026-12-31)

Open decision first: which agent, and where it runs (on the phone, or on a computer or in the cloud). The data lives only on the phone, so the agent needs a path to it.

- [x] Step 1, on the phone: deep links such as `pennary://add?amount=450&category=Food&note=Lunch` that open the add sheet pre-filled for the person to confirm. Works with any assistant or automation app. No server.
- [x] Step 2, read-only MCP server on a computer: reads the automatic backup file and answers questions (spend by month and category, bills due, safe to spend). Reuses `src/lib` as is. No server, no writes.
- [ ] Step 3, full MCP with writes: needs the data reachable off the phone, so a small sync service with sign-in. This ends the "no account, no server" promise and needs a security review, so it is the owner's call.
- [ ] Rules for any write access: adding is allowed; deleting, erasing and restoring always need the person to confirm in the app.

## Phase 7: what everyday users expect (requested by the owner, 2027-01-02)

Trigger: the owner says which item to start. Income entries can be built without accounts; transfers cannot.

- [x] Calendar view on history: a month grid with each day's spend, tap a day to see its expenses (2027-01-02)
- [x] "Paid with" tag on an expense (UPI, cash, card), remembered from the last one, no balances (2027-01-02). Built in place of accounts for now
- [ ] Accounts (cash, bank, card, wallet) with running balances: put off until payments are captured automatically (Play Store stage), because balances drift with manual entry
- [ ] Income entries: dated money coming in, in place of the single monthly income figure
- [ ] Transfers between accounts, which are never counted as spending or income: only needed once accounts exist
- [ ] Sync across phones: needs the same sync service as Phase 6 step 3, so decide both together
- [ ] Shared budget for a household: needs sync first
- [ ] Autofill without SMS or an account aggregator: test "pay from Pennary" (scan a UPI QR, hand off to the UPI app, log on return) and a payment screenshot watcher on the owner's phone before building either

## Skipped forever (unless the owner says otherwise)

Accounts and cloud sync, ads, bank account linking, investment tracking, multi-currency.
