<h1 align="center">Pennary</h1>

<p align="center"><strong>A diary for every rupee.</strong></p>

<p align="center">
  Pennary is a free Android app that tells you what is safe to spend today,<br />
  holds back your bills before they are due, and keeps all of it on your phone.
</p>

<p align="center">
  <a href="https://github.com/Varun2024/Pennary/releases/latest/download/Pennary.apk"><strong>Download the latest APK</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Varun2024/Pennary/releases">All releases</a>
</p>

<p align="center">
  <img src="website/assets/today.png" alt="Today screen: safe to spend today, bills coming up and today's expenses" width="230" />
  &nbsp;
  <img src="website/assets/bills.png" alt="Bills screen: what is still to pay and a strip of due dates" width="230" />
  &nbsp;
  <img src="website/assets/insights.png" alt="Insights screen: this month's spending by category" width="230" />
</p>

<p align="center"><sub>Screens show sample entries.</sub></p>

## Why Pennary

A monthly budget is too long to hold in your head. Pennary turns it into one number each morning: what is left of your budget, minus the bills you still have to pay, split over the days remaining. Spend under it and you are on track. No spreadsheet, no bank login.

## What it does

| | |
|---|---|
| **Safe to spend today** | One daily figure from your monthly budget, with unpaid bills already set aside. |
| **Log in seconds** | One button, a keypad made for one thumb, a category. Every save hands you a receipt to check. |
| **Bills** | Wifi, rent, recharges and the gym, on monthly, 28 day, 84 day, quarterly or yearly cycles, with a reminder the morning before. |
| **Insights** | Where the month went, by category and by day, compared with the same point last month. |
| **Category limits** | Give any category a monthly limit and get a warning at four fifths, not after. |
| **Savings goals** | Name what you are saving for and watch the bar fill. |
| **Split with friends** | Log only your share. Pennary remembers who owes whom. |
| **Monthly recap** | A short story of each finished month. |
| **Penn** | A receipt-shaped mascot whose mood and words come from your own numbers. |
| **Habits and games** | A money habit each day, a logging streak, and two small games built from your own spending. |
| **Fill the gaps** | Share a payment message or receipt screenshot to Pennary to log it in two taps, or import a bank statement (PDF, Excel or CSV) to add everything you missed. |
| **Home-screen widget** | Today's figure at a glance, with a shortcut to add an expense. |
| **Works with AI agents** | Links such as `pennary://add?amount=450&category=Food` open the add sheet filled in, and a read-only MCP server answers questions from your backup file on your own computer. See [`mcp/README.md`](mcp/README.md). |

## Your data stays yours

- **No account.** Nothing to sign up for.
- **Nothing uploaded.** What you log is stored on your phone and is never sent anywhere.
- **No internet needed.** Every screen works offline. The app only goes online to check for its own updates.
- **Backups you hold.** Save a backup file to a folder you choose, restore it after a reinstall, or export your expenses as a spreadsheet.
- **App lock.** Your fingerprint or phone lock before the diary opens.

## Install

Pennary is not on the Play Store yet.

1. On your Android phone, download [Pennary.apk](https://github.com/Varun2024/Pennary/releases/latest/download/Pennary.apk).
2. Open the file. Android asks you to allow installs from your browser the first time.
3. Open Pennary and set a monthly budget.

To update, install a newer APK over the old one. Your data is kept.

## Build it yourself

Requires Node 22 or later.

```sh
npm install
npx expo start
```

Scan the QR code with the Expo Go app, or run `npx expo start --web` for a browser preview at phone size. The home-screen widget only works in a full build:

```sh
eas build --platform android --profile preview
```

### Checks

```sh
npm test
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
```

## How it is made

Expo SDK 58, React Native and TypeScript, with expo-router, Reanimated, react-native-svg, expo-sqlite and zustand. Every component, chart and icon is drawn for this app; there is no UI kit and no icon library. Money is stored as whole paise, and the rules for budgets, bills and splits are plain functions with tests.

## Licence

All rights reserved. You are welcome to read the code and install the app for your own use; copying, reusing or republishing it needs written permission. See [LICENSE](LICENSE).
