/**
 * Read-only MCP server over a Pennary backup file. It runs on your computer, speaks over
 * stdio, opens no network connection and never writes to the file.
 *
 *   npx tsx server.ts <path to pennary-backup.json, or the folder that holds it>
 *
 * The path can also come from the PENNARY_BACKUP environment variable.
 */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

import { findExpenses, listBills, listGoals, monthSummary } from '../src/lib/agent';
import { MAX_BACKUP_BYTES, parseBackup, type BackupData } from '../src/lib/backup';
import { todayKey } from '../src/lib/dates';

const AUTO_BACKUP_NAME = 'pennary-backup.json';

const source = process.argv[2] ?? process.env.PENNARY_BACKUP;
if (!source) {
  process.stderr.write('Give the path to a Pennary backup file, as an argument or in PENNARY_BACKUP.\n');
  process.exit(1);
}

/** The file is read again on every call, so a newer backup is picked up without a restart. */
function load(): { data: BackupData; savedAt: string } {
  let path = source as string;
  let stat = statSync(path);
  if (stat.isDirectory()) {
    path = join(path, AUTO_BACKUP_NAME);
    stat = statSync(path);
  }
  if (stat.size > MAX_BACKUP_BYTES) throw new Error('The backup file is too large to be a Pennary backup.');
  return { data: parseBackup(readFileSync(path, 'utf8')), savedAt: stat.mtime.toISOString() };
}

type Answer = { content: { type: 'text'; text: string }[]; isError?: boolean };

/** Every answer says how old the backup is, so a stale file is not mistaken for today's money. */
function answer(run: (data: BackupData) => unknown): Answer {
  try {
    const { data, savedAt } = load();
    return { content: [{ type: 'text', text: JSON.stringify({ backupSavedAt: savedAt, currency: 'INR', result: run(data) }, null, 1) }] };
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : 'The backup could not be read.';
    return { content: [{ type: 'text', text: reason }], isError: true };
  }
}

const day = z.string().describe('A day as YYYY-MM-DD');
const readOnly = { readOnlyHint: true, openWorldHint: false };

const server = new McpServer({ name: 'pennary', version: '1.0.0' });

server.registerTool(
  'month_summary',
  {
    description:
      'Budget, income, total spent and spending by category for one month, plus money owed between friends. For the running month it also gives what is safe to spend today after holding back unpaid bills. Amounts are rupees.',
    inputSchema: { month: z.string().optional().describe('Month as YYYY-MM. Leave out for the current one. If the budget month starts mid-month, it is named after the calendar month it starts in, and the answer gives its first and last day.') },
    annotations: readOnly,
  },
  ({ month }) => answer((data) => monthSummary(data, month, todayKey())),
);

server.registerTool(
  'list_expenses',
  {
    description:
      'Expenses, newest first, optionally narrowed by date range, category name or words in the note. "count" and "total" cover every match even when the list is cut at the limit. Amounts are rupees.',
    inputSchema: {
      from: day.optional(),
      to: day.optional(),
      category: z.string().optional().describe('Exact category name, any letter case'),
      search: z.string().optional().describe('Text to find in the note'),
      paidWith: z.enum(['cash', 'upi', 'card']).optional().describe('Only expenses tagged as paid this way. Tagging is optional in the app, so untagged expenses are left out.'),
      limit: z.number().int().min(1).max(500).optional().describe('Rows to return. 50 when left out.'),
    },
    annotations: readOnly,
  },
  (query) => answer((data) => findExpenses(data, query)),
);

server.registerTool(
  'list_bills',
  { description: 'Recurring bills (wifi, recharge, gym and so on), soonest due first, with how late or how soon each is. Amounts are rupees.', annotations: readOnly },
  () => answer((data) => listBills(data, todayKey())),
);

server.registerTool(
  'list_goals',
  { description: 'Savings goals with the target, what is saved so far and what is left. Amounts are rupees.', annotations: readOnly },
  () => answer((data) => listGoals(data)),
);

await server.connect(new StdioServerTransport());
