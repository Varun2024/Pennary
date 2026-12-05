# Rules

Purpose: project rules that add to the global ones. `AGENTS.md` (Expo's own rules) also applies.

## Data

- Money is integer paise. Never a float, never a string, except keypad text.
- Days are local `YYYY-MM-DD` keys from `src/lib/dates.ts`. Never store a timestamp where a day is meant.
- Every write goes through a store action: validate, write SQLite, then update memory. Never update memory first.
- Writes that must land together use `withTransactionAsync` (see `payBill`).
- Schema changes bump `SCHEMA_VERSION` and add a migration step. Never drop or recreate a table to fix a migration.
- All SQL is parameterised.

## Logic

- Anything with a branch about money or dates lives in `src/lib` as a pure function with a test in `lib.test.ts`.
- Pass `today` in. Library code never calls `new Date()` except `todayKey()`.

## UI

- Build from `src/ui`. Use `Pressy` for anything tappable, `Text` for all text, `Sheet` for forms, tokens for colour, space and radius.
- No native Modal, Alert, picker, switch or tab bar. No icon libraries. New icons are drawn in `Icon.tsx` in the same soft-body style.
- Lime is for the primary action, the hero figure and Penn only.
- Every screen that shows data has an empty state that says why and what to do.
- No invented numbers, names or sample data in the UI. Empty stays empty.
- No em dashes and no emoji in UI text.
- Shared values use `.get()` and `.set()` so the React Compiler lint passes.

## Expo

- Install with `npx @expo/agent-cli install`, check APIs against the SDK 58 docs, not memory.
- Before calling work done: `npm test`, `npx @expo/agent-cli typecheck`, `npx @expo/agent-cli lint`.
- Stay Expo Go compatible until a feature needs a development build (SMS reading, widget). Say so when that line is crossed.

## When to break these

- A prototype spike may skip tests and tokens if it is labelled throwaway and not merged as is.
- Skia or gesture-handler may come in when a specific interaction needs them. Write the reason in `architecture.md`.
