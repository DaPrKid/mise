import { formatQuantity } from './format.js';

// Metric cooking conversions. Volume is for liquids and spoons; weights are for dry or solid foods.
const METRIC = {
  tsp: { unit: 'ml', factor: 5, kind: 'ml' },
  tbsp: { unit: 'ml', factor: 15, kind: 'ml' },
  cup: { unit: 'ml', factor: 240, kind: 'ml' },
  'fl oz': { unit: 'ml', factor: 30, kind: 'ml' },
  pint: { unit: 'ml', factor: 473, kind: 'ml' },
  quart: { unit: 'ml', factor: 946, kind: 'ml' },
  gallon: { unit: 'ml', factor: 3800, kind: 'ml' },
  oz: { unit: 'g', factor: 28.35, kind: 'g' },
  lb: { unit: 'g', factor: 453.6, kind: 'g' }
};

function roundForDisplay(total, kind) {
  if (kind === 'ml') {
    if (total >= 100) return Math.round(total / 10) * 10;
    if (total >= 10) return Math.round(total / 5) * 5;
    return Math.round(total * 10) / 10;
  }
  if (kind === 'g') {
    if (total >= 100) return Math.round(total / 10) * 10;
    if (total >= 20) return Math.round(total / 5) * 5;
    if (total >= 5) return Math.round(total);
    return Math.round(total * 10) / 10;
  }
  return Math.round(total * 100) / 100;
}

export function convertAmount(amount, unit, system = 'original') {
  if (system !== 'metric' || amount === null || amount === undefined || amount === '') {
    return { amount, unit };
  }
  const key = String(unit || '').toLowerCase().trim();
  const rule = METRIC[key];
  if (!rule) return { amount, unit };
  const total = Number(amount) * rule.factor;
  if (!Number.isFinite(total)) return { amount, unit };

  if (rule.kind === 'ml') {
    if (total >= 1000) {
      const litres = Math.round((total / 1000) * 100) / 100;
      return { amount: litres, unit: 'l' };
    }
    return { amount: roundForDisplay(total, 'ml'), unit: 'ml' };
  }
  if (rule.kind === 'g') {
    if (total >= 1000) {
      const kg = Math.round((total / 1000) * 100) / 100;
      return { amount: kg, unit: 'kg' };
    }
    return { amount: roundForDisplay(total, 'g'), unit: 'g' };
  }
  return { amount, unit };
}

export function formatConvertedQuantity(amount, unit, system = 'original') {
  const converted = convertAmount(amount, unit, system);
  return formatQuantity(converted.amount, converted.unit);
}

export function isConvertibleUnit(unit) {
  return Boolean(METRIC[String(unit || '').toLowerCase().trim()]);
}
