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
- Owner confirmed on the phone: app lock works, haptics are good.
- Save confirmation: a receipt slip for the expense just logged springs up with Penn and a lime tick, then files itself away. Tap to dismiss; honours reduced motion.
- Habit of the day is now a dark slip below the Today list (owner asked for it to stand out, then for that position), with "Got it" folding it to one line for the day.
- Regular-payment detection: same note and amount in two of the last four months is offered on Bills as a bill to track, or dismissed for good.
- Monthly recap: a paged story (total, top category, biggest day, days logged, savings) opened from Insights for past months and from Today in the first week of a month.
- Second game, Near enough: pick the amount closest to what you spent on a category.
- Split with friends (schema v4 adds `ious`): enter the whole bill and names; only your share is logged, and Bills lists what each friend owes until marked paid back. Equal splits only.
- 83 tests. All of the above clicked through in a browser; none of it seen on the phone yet.
- Owner: the save animation is great; reported "notification has a bug" without detail. Silenced the Expo Go push-notifications banner as the likeliest cause; the actual bug is unconfirmed, ask what was seen.
- Data that survives a reinstall: automatic backup rewrites a file in a folder the owner chooses outside the app (never when the app is empty, so a fresh install cannot overwrite it), and the welcome screen offers "I have a backup file to restore". Android cloud backup is enabled for standalone builds. Untested on a phone.
- Erase all my data in Settings (asks twice, keeps only the app lock, switches automatic backup off).
- Expense history: reachable from Settings as well as Today, with search by note or category; tapping a row edits or deletes it.
- Owner then asked for the top History button to be removed (they had missed the existing link); "All expenses" beside the Today heading is now a filled pill with an icon instead.
- The "notification bug" was the Expo Go push-notifications warning, confirmed by the owner. It is harmless and already silenced.
- Owner feedback acted on: a labelled History button at the top of Today (since removed); Insights month arrows (read as "go back") replaced by named month chips.
- Remaining buildables done: edit a bill (tap its top row), rename or restyle a category (from its limit sheet), edit a goal, unequal splits (your own share), bills a friend paid ("You owe" list), optional monthly income with a "kept" line on Insights, and drag-down-to-close on sheets. Schema v5 adds `ious.owes_me`. 88 tests.
- Owner has created an Expo cloud account, which unlocks real Android builds (APK, SMS auto-logging, widget). Not yet logged in from this machine.
- Launch website built in `website/`: hero with a tappable Penn, a working safe-to-spend calculator, feature sections with real screenshots, privacy facts and a download section. Checked at 320 to 1440px with no overflow, no console errors, keyboard order sane. Not deployed: Cloudflare needs the owner's login.
- Project linked to Expo as @axolotl619/pennary and the first Android APK build started on EAS.
- First APK built on EAS; owner confirmed it installs and works. Published as GitHub release v1.0.0 with the file named `Pennary.apk`, so `releases/latest/download/Pennary.apk` is a permanent link to the newest build. The website's main buttons now download that directly, with a second button for all releases.
- Home-screen widget (expo-widgets, Android): shows safe to spend today, spent today and the date the figures are for, with a button that opens the add-expense sheet through the new `pennary://add` link. It refreshes when data changes and when the app comes to the front, so after midnight it shows yesterday's figure, dated, until the app is opened. Version bumped to 1.1.0. Bundles for Android and web; not yet seen on a phone.
- Owner confirmed the widget works on their phone. Published as GitHub release v1.1.0; the "latest" download link now serves it.
- Over-the-air updates set up with expo-updates and EAS Update (channel `preview`, runtime version tied to the app version). Builds from 1.2.0 on can receive JavaScript-only fixes with `eas update --channel preview`; changes to native modules or app.json plugins still need a new APK. Because the app now contacts Expo to check for updates, "no server" wording became "nothing uploaded" in the app, site and README.
- Privacy policy page added to the website. Site security policy moved into the pages themselves, since Expo hosting does not read Cloudflare's `_headers` file.
- Website deployed to Expo hosting at https://pennary.expo.app (owner chose it over Cloudflare).
- "Made with (heart) by Varun Shukla" sign-off added to Today, Settings and the website footers. The name came from an earlier project of the owner's and still needs their confirmation.
- Bank-message suggestions (version 1.3.0): a local Android module (`modules/sms-inbox`, read-only) reads the last week of the inbox; `src/lib/sms.ts` picks out payments; Today offers each as an expense to confirm or dismiss. Off by default, switched on in Settings with the READ_SMS permission. Schema v6 adds `sms_seen`. The parser is tested against typical Indian bank wordings, not against real messages, and the native module has only been compiled, never run.
- Build 1.3.0 compiled, which proves the local SMS module builds. Owner then said SMS alone is unreliable (some payments send none), so version 1.4.0 adds three more routes, all feeding the same confirm-first flow:
  - Payment-app notifications: `modules/pay-feed` has a notification listener that keeps only alerts from an allowlist of payment and bank apps that mention an amount. Switched on by the owner in Android's notification-access settings. Merged with SMS finds so one payment is offered once.
  - Share to Pennary: the app is a share target for text; shared text opens the add sheet filled in.
  - Statement import (`/import`): reads a CSV statement, leaves out lines already logged (same day and amount), and adds the chosen ones in one transaction. PDF and Excel are not supported.
  - Verified in a browser: statement import, including a real fix to file reading that also affected restore. Not verified anywhere: the notification listener, the share target and SMS reading, which need the phone.
- Settings wording cut to one short sentence per item. Statement import moved: a "Missed something?" row on Today under the day's list, a button at the top of All expenses, and its own section in Settings beside the other payment sources. These came after the 1.4.0 build started, so they reach installed apps as an over-the-air update.
- Owner's standing instruction (2026-12-31): when a build completes, publish it as the GitHub release, redeploy the site and keep the site and README in step with it.
- Build 1.4.0 finished and, on the owner's instruction, was published straight away as GitHub release v1.4.0 without a phone test; the site was redeployed to match. If it proves broken, fall back to v1.1.0. The Settings wording and import placements committed after the build started are still to be sent as an over-the-air update.
- 1.4.0 would not install on the owner's phone: Google Play Protect in India blocks APKs installed from a browser, chat app or file manager when they declare READ_SMS or a notification listener. v1.4.0 was marked a pre-release so "latest" serves v1.1.0 again. Version 1.4.1 removes both declarations (`SENSITIVE_SOURCES = false` in `src/features/sources.ts`) and keeps share to Pennary, statement import and over-the-air updates. SMS and notification reading stay in the code for a possible Play Store build.
- Owner confirmed 1.4.1 installs and opens with data intact. Published as GitHub release v1.4.1 (now "latest") and the site redeployed. Share to Pennary, statement import and the first over-the-air update are still untested on the phone.
- Over-the-air updates proven: a version line added to Settings was published to the `preview` channel and the owner saw "Version 1.4.1, updated over the air" after two restarts.
- Queued by the owner: letting an AI agent use the app (in `phases.md`).
- eas-cli 28.5.0 installed globally and `eas.json` added with a `preview` profile that builds an installable APK. Waiting on the owner to run `eas login`; then `eas init` and `eas build -p android --profile preview`.
- Still to check on the phone: fonts, safe areas, back button, backup and restore, automatic backup to a folder, a reminder arriving, and the features built today.
- 2026-12-31: Image receipts for Share to Pennary (v1.5.0). UPI apps share receipts as images, so Pennary did not appear in their share list. Added an `image/*` share target; `PayFeed.readSharedImage` reads the words with ML Kit text recognition (bundled model, on-device), `parseReceiptText` finds amount and payee. 108 tests pass. Not yet verified on a phone; the parser is tested only on receipt layouts written by hand.
- 2026-12-31: Bills suggested by name (recharge, electricity, broadband, gas, water, DTH payees are offered after one payment), and dismissible reminders on Home in place of the permanent budget text (`src/lib/tips.ts`, one per day, for features not used yet). 112 tests pass. Sent over the air to 1.5.0 (`preview`). Published v1.5.0 as the GitHub release and redeployed the site at the owner's request; image receipt sharing, name-based bills and the reminders are still unverified on a phone.
- 2026-12-31: Owner confirmed 1.5.0 installs, home reminders show and receipt sharing works.
- 2026-12-31: v1.6.0. (1) Statement import for Excel (`src/lib/sheet.ts`, SheetJS 0.20.3 from cdn.sheetjs.com because the npm copy is outdated) and PDF (`PayFeed.readPdfText`, pdfbox-android 2.0.27.0, password prompt; `parsePdfStatement` judges money out by the fall in the running balance or a Dr mark). (2) In-app updates for versions that need a new APK: `src/lib/update.ts` and `src/features/updater.tsx` ask GitHub's latest release at start, show a card on Home and in Settings, download the APK and call `PayFeed.installApk`; adds REQUEST_INSTALL_PACKAGES. Builds before 1.6.0 get the same card with a link to the download page. 121 tests pass. Excel checked in a browser; PDF reading, the download and the install prompt are not verified on a phone.
- 2026-12-31: Interactive onboarding (`src/features/Onboarding.tsx`) replaces the Welcome screen: log one real expense and set a budget with the app's keypad, every step skippable, saved only at the end. Feature guide (`src/app/tour.tsx`, "What Pennary can do") lists 14 features with the ones in use ticked; it shares one list with the Home reminders (`src/lib/tips.ts`), which gained split, statement import, widget, recap and games. Reached from the end of onboarding, the reminder card and Settings. 123 tests pass; checked in a browser only. Not in the 1.6.0 APK; goes over the air.
- 2026-12-31: Owner confirmed 1.6.0 installs and works. Published as GitHub release v1.6.0 and the site redeployed.
- 2027-01-01: Agent access, steps 1 and 2. Links: `pennary://add?amount=&category=&note=&day=` opens the add sheet filled in (`src/lib/link.ts`, `src/app/add.tsx`); it never saves by itself, and bad parts fall back to defaults. Read-only MCP server in `mcp/` (own `package.json`: MCP SDK, zod, tsx) serves `month_summary`, `list_expenses`, `list_bills`, `list_goals` from a backup file through `src/lib/agent.ts`; rupees out, every answer dated with the backup's saved time. 131 tests pass. Checked: link in the browser, server over stdio with a sample backup. Not yet checked: the link on a phone, the server inside a real agent client with a real backup. See `mcp/README.md`.
- 2027-01-01: Budget month with a chosen start day (owner request). Setting `budgetStart` (1 to 28, default 1), picked in the Monthly budget sheet. A budget month is named after the calendar month it starts in (`cycleRange`, `cycleOf` in `src/lib/dates.ts`); safe to spend, days left, bills held back, category limits, Insights, the month comparison, the recap, the widget and the MCP summary all use that window. With start day 1 nothing changes. Saved in backups. 139 tests pass; checked in the browser with start day 25. Ceiling: the 29th to 31st cannot be picked, so every month has the day.
- 2027-01-02: Calendar view and paid-with tag (owner request; accounts with balances put off, see `phases.md` Phase 7). Calendar: List/Calendar switch on All expenses, a Monday-first grid of the budget month (`calendarWeeks` in `src/lib/dates.ts`, `src/features/MonthGrid.tsx`) with each day's spend (`compactINR`), tap a day for its expenses or to add one for that day. Month chips moved to `MonthChips` in `src/features/parts.tsx`, shared with Insights. Paid with: `transactions.paid_with` (schema 7), set by one stepping chip in the expense sheet and remembered in setting `paidWith`; shown on expense rows, searchable in the list, totalled under "How did you pay?" on Insights, in the CSV, in backups (older files still restore) and in the MCP answers (`byPaidWith`, `paidWith` filter). 149 tests pass; checked in the browser on data saved by schema 6. Not yet checked on a phone.
- 2027-01-02: Five touches that carry information (owner picked them). (1) Tear to pay: the part of a bill below the tear line drags right and tears off past 35% of the card, then the payment is logged; Mark paid plays the same tear (`BillStub` in `src/app/(tabs)/bills.tsx`, `PanResponder`). (2) The Today figure is a counter whose digits roll (`src/ui/RollingNumber.tsx`). (3) Penn looks over the top edge of the Today card and ducks on bad news, sleeps late at night (`pennPose` in `src/lib/mascot.ts`); Penn's line sits below the card. (4) Calendar days tint with their spend against the month's heaviest day, and marked no-spend days get a stamp (`src/features/MonthGrid.tsx`). (5) A ring on the add button fills as today's limit is used and turns red when over (`dayUsed` in `src/lib/insights.ts`, `DayRing` in the tab layout); no ring without a budget. All motion stops under reduce-motion. 153 tests pass; checked in the browser with a mouse. Not yet checked on a phone: the tear drag inside the scrolling list, and the digit reels' width with the real font.
- 2027-01-02: Housekeeping. Trademark screen for "Pennary": USPTO search, word mark, 0 results for pennary, penary, pennery, pinnary, pennari (control word returned 164). TMview, which includes India (CGDPTM), EUIPO and WIPO records: 0 exact results; similar-mark search found PENNARI (Thailand, Class 32, ended), PERNARY (Thailand, Class 5), Jennary (EUIPO, Class 25 and 28), and in India PENNAR, registered in Classes 1, 6, 7, 9, 11, 12, 19, 37, 40 and 42, plus PEBS PENNAR and TECH PENNAR. Limits: TMview is not an official register and was filtered to active marks; IP India's own search was not run (captcha); unregistered use is not covered; this is a screen, not legal advice. Web search found no app or company called Pennary; nearest app names are Pinnary (staff scheduling) and Pennies (budgeting). `phases.md` checkboxes brought in line with what the owner has confirmed.
- 2027-01-02: "Should I buy it?" and cost in hours of work (owner request). `src/lib/afford.ts`: `buyCheck` sorts a price into fits today, over today but within the month (with the new daily figure for the other days), or over the month, from the same `safeToSpend` figures as the Today screen; `workTime` turns a price into minutes, hours, working days or months of income, assuming 22 working days of 8 hours (the sheet says so). UI: a card on Today opens the `buy` sheet (`BuySheet` in `src/features/sheets.tsx`), which saves nothing and can hand the amount to the add sheet. The saved confirmation adds the work time when an income is set. 162 tests pass; checked in the browser. Not yet checked on a phone.
- 2027-01-02: Teaching the small controls (owner: "users will not catch these subtle things"). Three layers, all on the existing reminder system (`src/lib/tips.ts`). (1) In place: the first bill on Bills slides its stub out and back each time the tab opens, with a one-line hint, until a stub has been torn by dragging once; the add sheet shows one line under "Paid with?" until the chip is first tapped. Both are recorded as dismissed tips `tear` and `paidWith`. (2) Home reminders, one a day: `tear`, `paidWith`, `buy`, `ring`, `calendar`. (3) The feature guide lists the same five; the calendar entry opens All expenses on the calendar (`/history?view=calendar`). Also: the habit of the day now disappears once marked read, where it used to fold to one line (owner request). 165 tests pass; checked in the browser.
- 2027-01-02: Fix for a shared receipt image gaining a leading 7 (owner report). Cause, inferred from the parser and not yet seen in real recognised text: the rupee sign is read as the digit 7, so ₹450 arrives as a bare "7450". `parseReceiptText` (`src/lib/sms.ts`) now, only when no rupee sign was recognised anywhere, reads a bare figure starting with 7 without it and returns the original as `other`; a 7 alone, before a comma or before a zero is left alone. The add sheet shows "The rupee sign in the image was unclear" with a chip to switch to the other reading (`ExpensePrefill.altAmount`). Ceiling: a real amount such as ₹750 with a dropped rupee sign now opens as ₹50 with ₹750 one tap away; telling the two apart for certain needs glyph sizes from the text recogniser, which means a native change and a new APK. 169 tests pass; the chip was not seen in a browser because sharing is Android-only.
