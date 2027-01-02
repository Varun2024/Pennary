# Phases

Purpose: what gets built in what order, and what has to be true before moving on.

## Phase 0: foundation (done 2026-12-31)

- [x] Expo SDK 58 scaffold, router, SQLite, design system
- [x] Unit tests for money, dates, bills, safe-to-spend, streak, game

## Phase 1: MVP on a real phone

- [x] Expenses, categories, budget, bills, goals, insights, habit note, streak, minigame, themes
- [x] Browser click-through at 390px and 320px, light and dark
- [x] Runs on the owner's Android phone as an installed APK (1.6.0 confirmed 2026-12-31); Expo Go was dropped once native modules were added
- [x] Fix what the phone shows: the keyboard black-screen bug is fixed and the owner confirmed haptics (2026-12-31). Nothing else reported
- [x] Owner has approved the look in use on the phone (2026-12-31). `design.md` itself has not been read through by the owner
- [x] Trademark screen for "Pennary" (2027-01-02): no exact mark in the USPTO search or in TMview (which carries India's records). Nearest: PENNAR, registered in India in several classes including 9 and 42. Details in `PLAN.md`
- [ ] Before a Play Store launch: repeat the search on IP India's own public search (it needs a person to pass its captcha) and decide whether to file in Class 9 and 36

Trigger to advance: owner has logged real expenses for a week and lists what annoyed them.

## Phase 2: keep the data safe, then remind

- [x] Export to CSV and a JSON backup with restore (built 2026-12-31)
- [x] Backup confirmed working on the phone by the owner (2027-01-02)
- [ ] Restore not yet stated as tried: clear the app, then restore from the backup file
- [x] Bill reminders with local notifications (built 2026-12-31)
- [ ] See a reminder arrive on the phone
- [x] App lock using the phone's fingerprint or screen lock (built 2026-12-31, confirmed on the phone)
- [x] Per-category budgets (built 2026-12-31)

Trigger to advance: backup and restore proven on a second install.

## Phase 3: capture without typing (needs a development build)

- [x] SMS/UPI capture: bank messages become suggested expenses the user confirms (built 2026-12-31)
- [x] Payment-app notifications, share to Pennary (text and receipt images, confirmed on the phone), and CSV statement import (built 2026-12-31)
- [ ] Ship SMS and notification reading through the Play Store, with Google's permission review. On hold by the owner's call. They are switched off in the sideloaded APK because Play Protect blocks installs that declare them
- [ ] Tune the parser against the owner's real bank messages and notifications
- [x] Statement import for PDF (PDFBox on the phone, passwords supported) and Excel (SheetJS), built 2026-12-31 for 1.6.0. Confirmed working by the owner (2027-01-02)
- [x] Home-screen widget for quick add and safe-to-spend (built 2026-12-31, confirmed on the phone)
- [x] Subscription detection from repeating amounts (built 2026-12-31, needs no special build)

Needs Android Studio or cloud builds. The owner is not publishing on the Play Store yet, so the app ships as a directly installed APK and no Play SMS declaration is needed for now. Trigger to advance: auto-capture suggests the right amount and merchant on the owner's own bank messages.

## Phase 4: reasons to come back

- [x] Monthly recap story (built 2026-12-31)
- [x] Split with friends, equal shares (built 2026-12-31)
- [x] Second minigame, Near enough (built 2026-12-31)
- [x] Unequal splits, and splitting when a friend paid (built 2026-12-31)
- [x] Edit bills, categories and goals; optional income; drag-to-close sheets (built 2026-12-31)
- [ ] Shared-element transitions between a row and its sheet
- [x] Interactive onboarding (requested by the owner, built 2026-12-31): replaces the Welcome screen. The person logs one real expense and sets a budget with the app's own keypad; every step can be skipped and nothing is saved until the last button. Confirmed on the phone

## Phase 5: launch website (requested by the owner, 2026-12-31)

- [x] A launch site in `website/` (plain HTML, CSS and JS, no build step), built 2026-12-31
- [x] Research done: stickitupx.com and budgeting-app sites. Borrowed two ideas only: show the product working, and let visitors play with it (the safe-to-spend calculator and Penn's moods)
- [x] Pennary's own identity, real screenshots with sample entries (said so in the footer), no invented numbers, reviews or user counts
- [x] The download button fetches the latest APK from GitHub releases (v1.6.0 published), with a second link to all releases
- [x] A privacy policy page (2026-12-31)
- [x] Deployed on Expo hosting at https://pennary.expo.app (`eas deploy --export-dir website --prod`)

## Phase 6: let an AI agent use Pennary (requested by the owner, 2026-12-31)

Open decision first: which agent, and where it runs (on the phone, or on a computer or in the cloud). The data lives only on the phone, so the agent needs a path to it.

- [x] Step 1, on the phone (built 2027-01-01, not yet opened from another app on the phone): deep links such as `pennary://add?amount=450&category=Food&note=Lunch` that open the add sheet pre-filled for the person to confirm. Works with any assistant or automation app. No server.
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
- [ ] Five touches picked by the owner are built (2027-01-02): tear to pay, rolling figure, Penn on the Today card, calendar shading with no-spend stamps, budget ring. Still to confirm on the phone: the tear drag and the digit widths
- [ ] Autofill without SMS or an account aggregator: both routes are in the 1.7.0 test APK (2027-01-03), "Scan and pay" on Today and "Payment screenshots" in Settings. Neither has run on a phone. The owner tries them, then the one that fails is removed

## Skipped forever (unless the owner says otherwise)

Ads, loan or product selling, bank account linking, investment tracking, multi-currency.

Accounts and sync used to be on this list. The owner reopened both on 2027-01-02; they now sit in Phase 7.
