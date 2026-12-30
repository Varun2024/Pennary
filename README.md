# Pennary

A diary for every rupee. Pennary is an offline personal money app for Android: log daily expenses, track recurring bills, save toward goals and see where the month went.

Everything is stored on the phone. There is no account and no server.

## What it does

- **Today:** a "safe to spend today" figure from your monthly budget, with unpaid bills already held back
- **Expenses:** custom keypad, categories you can add, edit and delete
- **Bills:** wifi, rent, recharges and other recurring bills with due dates; mark paid to log the expense
- **Savings:** goals with a target, deposits and withdrawals
- **Insights:** month total, comparison with last month, split by category and by day
- **Habits:** a daily money note, a logging streak and no-spend days
- **Penn:** a receipt-shaped mascot who reacts to your real numbers
- **Games:** Higher or lower and Near enough, both built from your own spending
- **Splits:** log your share of a shared bill and track what friends owe
- **Recap:** a short story of each finished month
- **Safety:** backup and restore, bill reminders, app lock

## Run it

Requires Node 22 or later and the Expo Go app on an Android phone.

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go. For a browser preview at phone size, run `npx expo start --web`.

## Checks

```sh
npm test
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
```

## Stack

Expo SDK 58, React Native, TypeScript, expo-router, Reanimated, react-native-svg, expo-sqlite and zustand. Every component, chart and icon is drawn for this app.

## Project notes

- `PLAN.md`: scope and progress log
- `architecture.md`: how it is put together
- `design.md`: visual direction
- `phases.md`: what is built and what is next
- `rules.md`: project rules
