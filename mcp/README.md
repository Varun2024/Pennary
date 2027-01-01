# Pennary MCP server

Purpose: let an AI agent on your computer answer questions about your spending from a Pennary backup file.

It is read-only. It runs on your computer, talks to the agent over stdio, opens no network connection and never writes to the backup.

## What it answers

| Tool | Answers |
| --- | --- |
| `month_summary` | Budget, income, spent, spending by category, money owed between friends. For the running month: safe to spend today and what is held back for bills. |
| `list_expenses` | Expenses by date range, category, words in the note or how they were paid (`cash`, `upi`, `card`), with a count and total. |
| `list_bills` | Recurring bills, soonest first, with how late or how soon. |
| `list_goals` | Savings goals: target, saved, left. |

If the budget month starts mid-month (set in the app's Monthly budget sheet), `month_summary` follows it and gives the first and last day of the month it answered for.

Amounts are rupees. Every answer carries `backupSavedAt`, so the agent can tell how old the figures are.

## Set it up

1. Get a backup onto the computer. In the app: Settings, then back up to a file, or turn on the automatic backup into a folder that a sync app copies to your computer. The automatic file is named `pennary-backup.json`.
2. Install once:

   ```sh
   cd mcp
   npm install
   ```

3. Point your agent at it. Give the backup file, or the folder that holds `pennary-backup.json`.

   Claude Code:

   ```sh
   claude mcp add pennary -- npx --prefix /path/to/Pennary/mcp tsx /path/to/Pennary/mcp/server.ts /path/to/pennary-backup.json
   ```

   Any client that takes a JSON config:

   ```json
   {
     "mcpServers": {
       "pennary": {
         "command": "npx",
         "args": ["--prefix", "/path/to/Pennary/mcp", "tsx", "/path/to/Pennary/mcp/server.ts", "/path/to/pennary-backup.json"]
       }
     }
   }
   ```

The file is read again on every question, so a newer backup is used without a restart.

## Limits

- The answers are as fresh as the backup. The phone does not send anything by itself.
- It cannot add or change anything. To log an expense from an agent or an automation, use a link (below), which opens the app for you to confirm.

## Links into the app

Any app, assistant or automation on the phone can open these:

| Link | Opens |
| --- | --- |
| `pennary://add` | The add-expense sheet, empty |
| `pennary://add?amount=450&category=Food&note=Lunch&day=2027-01-01` | The sheet filled in. Only `amount` (rupees) is needed. |
| `pennary://bills`, `pennary://insights`, `pennary://goals` | That tab |
| `pennary://history`, `pennary://recap`, `pennary://import`, `pennary://settings` | That screen |

A link never saves anything. It fills the sheet and you tap Save. An unknown category, a bad day or a day in the future falls back to the sheet's usual default.
