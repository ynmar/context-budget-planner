import { parseIni } from './ini.ts';

export interface SectionBudget {
  name: string;
  weight: number;
  min: number;
  max: number;
}

export interface Allocation {
  name: string;
  tokens: number;
  share: number;
}

export class BudgetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BudgetError';
  }
}

const DEFAULT_MAX = Number.MAX_SAFE_INTEGER;

function readNumber(values: Map<string, string>, key: string, fallback: number, section: string): number {
  const raw = values.get(key);
  if (raw === undefined) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new BudgetError(`section '${section}' has non-numeric ${key}`);
  }
  return value;
}

export function validatePlan(sections: SectionBudget[]): void {
  if (sections.length === 0) {
    throw new BudgetError('plan must contain at least one section');
  }
  const seen = new Set<string>();
  for (const section of sections) {
    if (seen.has(section.name)) {
      throw new BudgetError(`duplicate section '${section.name}'`);
    }
    seen.add(section.name);
    if (!Number.isFinite(section.weight) || section.weight <= 0) {
      throw new BudgetError(`section '${section.name}' needs a positive weight`);
    }
    if (!Number.isInteger(section.min) || section.min < 0) {
      throw new BudgetError(`section '${section.name}' has an invalid minimum`);
    }
    if (!Number.isInteger(section.max) || section.max < section.min) {
      throw new BudgetError(`section '${section.name}' has an invalid maximum`);
    }
  }
}

export function parsePlan(text: string): SectionBudget[] {
  const doc = parseIni(text);
  const sections: SectionBudget[] = [];
  for (const [name, values] of doc) {
    sections.push({
      name,
      weight: readNumber(values, 'weight', 1, name),
      min: readNumber(values, 'min', 0, name),
      max: readNumber(values, 'max', DEFAULT_MAX, name),
    });
  }
  validatePlan(sections);
  return sections;
}

export function planBudget(sections: SectionBudget[], window: number, reserve = 0): Allocation[] {
  validatePlan(sections);
  if (!Number.isInteger(window) || window <= 0) {
    throw new BudgetError('window must be a positive integer');
  }
  if (!Number.isInteger(reserve) || reserve < 0) {
    throw new BudgetError('reserve must be a non-negative integer');
  }
  const available = window - reserve;
  if (available <= 0) {
    throw new BudgetError('reserve leaves no room for sections');
  }

  const totalMin = sections.reduce((sum, section) => sum + section.min, 0);
  if (totalMin > available) {
    throw new BudgetError(`minimums need ${totalMin} tokens but only ${available} are available`);
  }

  const working = sections.map((section) => ({ ...section, tokens: section.min }));
  let remaining = available - totalMin;
  let active = working.filter((section) => section.tokens < section.max);

  while (remaining > 0 && active.length > 0) {
    const totalWeight = active.reduce((sum, section) => sum + section.weight, 0);
    const planned = active.map((section) => ({
      section,
      share: Math.floor((remaining * section.weight) / totalWeight),
    }));
    let used = 0;
    for (const item of planned) {
      const capacity = item.section.max - item.section.tokens;
      const add = Math.min(item.share, capacity, remaining);
      if (add > 0) {
        item.section.tokens += add;
        remaining -= add;
        used += add;
      }
    }
    if (used === 0) {
      const target = active.find((section) => section.tokens < section.max);
      if (target) {
        target.tokens += 1;
        remaining -= 1;
        used = 1;
      }
    }
    active = working.filter((section) => section.tokens < section.max);
  }

  return working.map((section) => ({
    name: section.name,
    tokens: section.tokens,
    share: section.tokens / window,
  }));
}
