# context-budget-planner

Plan a context window by splitting a token budget across named sections. `context-budget-planner` reads a small INI file, applies weights and caps, and prints the tokens each section can use.

## Quick start

```sh
node --experimental-strip-types src/cli.ts plan.ini --window 8192
```

Create `plan.ini` with one section per context block:

```ini
[system]
weight = 2
min = 300
max = 1200

[history]
weight = 4
min = 500
max = 3000

[tools]
weight = 1
min = 200
max = 800
```

## Flags

| Flag | Value | Default | Meaning |
| --- | --- | --- | --- |
| `--window` | integer | required | Total context window in tokens. |
| `--reserve` | integer | `0` | Tokens held back for output or overhead. |
| `--json` | none | off | Print allocations as JSON. |
| `--help` | none | off | Show usage and exit. |

The allocator starts every section at its `min`, then shares the remaining budget by `weight`. No section goes past `max`.

## Sample output

```text
Section  Tokens  Share
-------  ------  -----
system     1200  14.6%
history    3000  36.6%
tools       800   9.8%
Total      5000  61.0%
```

Unused space is normal when every section has reached its cap.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Plan printed. |
| `1` | File, INI, or budget error. |
| `2` | Bad command-line arguments. |

## Tests

```sh
npm test
npm run check
```

The tests use the Node test runner and temporary values only; no network or package install is needed.
