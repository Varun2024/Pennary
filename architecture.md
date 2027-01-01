# Architecture

Purpose: how the app is put together, why, and where it can fail.

```
 screens (src/app)  ──read──▶  zustand store (src/data/store.ts)  ──▶  pure logic (src/lib)
        │                               │  validate, then write
        └── open sheets (src/ui/uiStore) ▼
            src/features/sheets      src/data/db.ts ──▶ SQLite file on the phone (pennary.db)
```

## Decisions

| Choice | Why |
|---|---|
| Expo + React Native | One TypeScript codebase, runs in Expo Go with no Android SDK on the dev machine, iOS later from the same code. |
| Everything custom drawn | Owner's requirement. No native Modal, tab bar, date picker or number keyboard. `TextInput` is the only native control (names and notes need a real keyboard). |
| SVG charts, no Skia | A donut and bars do not need a canvas. Skia would add a WASM dependency on web and a larger binary. Add it if a chart needs per-frame drawing. |
| SQLite as source of truth | Durable, transactional, works offline. Schema versioned with `PRAGMA user_version`. |
| Whole dataset in memory | Insights become pure functions over arrays, easy to test, instant to render. Ceiling: about 50k rows, then page by month. |
| Integer paise, 'YYYY-MM-DD' day keys | No float money errors. No timezone drift: a spend belongs to the local day it was logged on. |
| No gesture-handler usage | Sheets close by scrim, button, back or Escape. Drag-to-dismiss is polish for later. |

## Data flow

1. Root layout calls `store.load()`, which opens the DB, migrates, and reads every table.
2. Screens select from the store and derive figures with `src/lib` functions on each render.
3. A sheet calls a store action. The action validates, writes SQLite, then updates memory. If the write throws, memory is untouched and the sheet shows the message.

## Schema (v6)

`categories` (`budget` added in v3: monthly limit in paise, 0 for none), `transactions` (amount > 0, category FK, day, bill FK set null on delete, `prev_due` added in v2 so a bill payment can be undone), `bills` (every + unit + anchor_day + next_due), `goals`, `goal_entries` (signed amounts, cascade), `ious` (v4: split bills; v5 adds `owes_me` for which way the debt runs), `sms_seen` (v6: bank messages already handled, device-only), `no_spend_days`, `settings` (key/value).

## Trust boundaries

Two: the user's fingers, and backup files they choose to restore. All input is validated in `store.ts` (and `lib/backup.ts` for files) before SQL, and all SQL is parameterised. There is no account and no secret. The only network use is expo-updates checking Expo's update service for new app code; no diary data is sent.

Links (`pennary://add?...`) are a third boundary: any app or web page can open one. `lib/link.ts` checks every part and the link only fills the add sheet; saving still takes a tap. The MCP server in `mcp/` runs on a computer, not in the app: it reads a backup file through the same `parseBackup` checks, over stdio, with no writes and no network.

## Failure modes

- DB fails to open: root layout shows an error screen with retry. Nothing is deleted.
- DB newer than the app: migration refuses to open it rather than guess.
- Font fails to load: app falls back to system type and still opens.
- Uninstall or clearing app data loses everything in the app. Protection is a backup file: manual through the share sheet, or automatic into a folder outside the app (`src/features/autoBackup.ts`), which Android leaves in place on uninstall.
- A backup file is untrusted input: `src/lib/backup.ts` checks every field and reference, and the restore replaces all tables in one transaction or changes nothing.

## Deliberately not here

Sync, auth, analytics, crash reporting, remote config, i18n.
