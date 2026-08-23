import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { BudgetError, parsePlan, planBudget } from './budget.ts';

const usage = `Usage: budget <plan.ini> --window <tokens> [--reserve <tokens>] [--json]

Options:
  -w, --window   total context window in tokens
  -r, --reserve  tokens held back from the window
      --json     print allocations as JSON
  -h, --help     show this message`;

function formatTable(allocations: { name: string; tokens: number; share: number }[], window: number): string {
  const nameWidth = Math.max(7, ...allocations.map((item) => item.name.length));
  const lines = [
    `${'Section'.padEnd(nameWidth)}  Tokens  Share`,
    `${'-'.repeat(nameWidth)}  ------  -----`,
  ];
  for (const item of allocations) {
    const share = `${(item.share * 100).toFixed(1)}%`;
    lines.push(`${item.name.padEnd(nameWidth)}  ${String(item.tokens).padStart(6)}  ${share.padStart(5)}`);
  }
  const total = allocations.reduce((sum, item) => sum + item.tokens, 0);
  lines.push(`${'Total'.padEnd(nameWidth)}  ${String(total).padStart(6)}  ${`${(total / window * 100).toFixed(1)}%`.padStart(5)}`);
  return lines.join('\n');
}

export function main(argv: string[]): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        window: { type: 'string', short: 'w' },
        reserve: { type: 'string', short: 'r' },
        json: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
      allowPositionals: true,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(usage);
    return 2;
  }

  const { values, positionals } = parsed;
  if (values.help) {
    console.log(usage);
    return 0;
  }
  if (positionals.length !== 1) {
    console.error('expected exactly one plan file');
    console.error(usage);
    return 2;
  }

  const window = Number(values.window);
  const reserve = values.reserve === undefined ? 0 : Number(values.reserve);
  if (!Number.isInteger(window) || window <= 0) {
    console.error('--window must be a positive integer');
    return 2;
  }
  if (!Number.isInteger(reserve) || reserve < 0) {
    console.error('--reserve must be a non-negative integer');
    return 2;
  }

  let text: string;
  try {
    text = readFileSync(positionals[0], 'utf8');
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }

  try {
    const sections = parsePlan(text);
    const allocations = planBudget(sections, window, reserve);
    if (values.json) {
      console.log(JSON.stringify({ window, reserve, available: window - reserve, allocations }, null, 2));
    } else {
      console.log(formatTable(allocations, window));
    }
    return 0;
  } catch (error) {
    if (error instanceof BudgetError) {
      console.error(error.message);
      return 1;
    }
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
