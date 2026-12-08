import test from 'node:test';
import assert from 'node:assert/strict';
import { BudgetError, parsePlan, planBudget } from '../src/budget.ts';
import { IniError, parseIni } from '../src/ini.ts';

test('parseIni reads sections and ignores comments', () => {
  const doc = parseIni('; note\n[commit]\nweight = 3\nmax = 900\n');
  assert.equal(doc.get('commit')?.get('weight'), '3');
  assert.equal(doc.get('commit')?.get('max'), '900');
});

test('parseIni rejects a key before any section', () => {
  assert.throws(() => parseIni('weight = 2\n'), IniError);
});

test('parsePlan applies defaults', () => {
  const sections = parsePlan('[diff]\nweight = 2\n');
  assert.deepEqual(sections, [{ name: 'diff', weight: 2, min: 0, max: Number.MAX_SAFE_INTEGER }]);
});

test('planBudget distributes by weight', () => {
  const sections = parsePlan('[a]\nweight = 1\nmax = 1000\n[b]\nweight = 3\nmax = 1000\n');
  const allocations = planBudget(sections, 1000);
  assert.deepEqual(allocations.map((item) => item.tokens), [250, 750]);
});

test('planBudget respects maximum caps', () => {
  const sections = parsePlan('[a]\nweight = 1\nmax = 100\n[b]\nweight = 1\nmax = 1000\n');
  const allocations = planBudget(sections, 500);
  assert.deepEqual(allocations.map((item) => item.tokens), [100, 400]);
});

test('planBudget holds back reserve tokens', () => {
  const sections = parsePlan('[a]\nweight = 1\nmax = 1000\n[b]\nweight = 1\nmax = 1000\n');
  const allocations = planBudget(sections, 1000, 200);
  assert.equal(allocations.reduce((sum, item) => sum + item.tokens, 0), 800);
});

test('planBudget rejects minimums larger than the window', () => {
  const sections = parsePlan('[a]\nmin = 700\n[b]\nmin = 400\n');
  assert.throws(() => planBudget(sections, 1000), BudgetError);
});

test('planBudget rejects a reserve that consumes the window', () => {
  const sections = parsePlan('[a]\nmax = 1000\n');
  assert.throws(() => planBudget(sections, 1000, 1000), BudgetError);
});
