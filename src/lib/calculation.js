const STAFFEL = [
  { capCents: 250000, rateBps: 1500 },
  { capCents: 500000, rateBps: 1000 },
  { capCents: 1000000, rateBps: 500 },
  { capCents: 20000000, rateBps: 100 },
  { capCents: Number.POSITIVE_INFINITY, rateBps: 50 }
];

const MINIMUM_FEE_CENTS = 4000;
const MAXIMUM_FEE_CENTS = 677500;
const VAT_RATE_BPS = 2100;

function normalizeEuroInput(rawValue) {
  const raw = String(rawValue ?? "")
    .trim()
    .replace(/[€\s]/g, "");

  if (!raw) {
    throw new Error("Vul een openstaand bedrag in.");
  }

  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  const hasComma = lastComma >= 0;
  const hasDot = lastDot >= 0;

  let normalized = raw;

  if (hasComma || hasDot) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const decimalIndex = normalized.lastIndexOf(decimalSeparator);
    const integerPart = normalized.slice(0, decimalIndex).replace(/[.,]/g, "");
    const fractionPart = normalized.slice(decimalIndex + 1).replace(/[.,]/g, "");
    normalized = `${integerPart}.${fractionPart}`;
  } else {
    normalized = normalized.replace(/[.,]/g, "");
  }

  if (!/^-?\d+(\.\d{0,2})?$/.test(normalized)) {
    throw new Error("Vul een geldig bedrag in, bijvoorbeeld 145,00.");
  }

  return normalized;
}

function parseEuroInput(rawValue) {
  const normalized = normalizeEuroInput(rawValue);
  const amount = Number(normalized);

  if (!Number.isFinite(amount)) {
    throw new Error("Vul een geldig bedrag in, bijvoorbeeld 145,00.");
  }

  const cents = Math.round(amount * 100);

  if (cents <= 0) {
    throw new Error("Het openstaande bedrag moet groter zijn dan nul.");
  }

  return cents;
}

function roundBasisPoints(amountCents, rateBps) {
  return Math.round((amountCents * rateBps) / 10000);
}

function calculateIncassoFeeCents(principalCents) {
  if (!Number.isInteger(principalCents) || principalCents <= 0) {
    throw new Error("De hoofdsom moet een positief aantal centen zijn.");
  }

  let remaining = principalCents;
  let previousCap = 0;
  let totalFeeBasisPoints = 0;

  for (const tier of STAFFEL) {
    if (remaining <= 0) {
      break;
    }

    const tierWidth = Number.isFinite(tier.capCents)
      ? tier.capCents - previousCap
      : remaining;
    const tierAmount = Math.min(remaining, tierWidth);

    totalFeeBasisPoints += tierAmount * tier.rateBps;
    remaining -= tierAmount;
    previousCap = tier.capCents;
  }

  const calculatedFee = Math.round(totalFeeBasisPoints / 10000);
  return Math.min(Math.max(calculatedFee, MINIMUM_FEE_CENTS), MAXIMUM_FEE_CENTS);
}

function calculateBreakdown(principalCents, vatRateBps = VAT_RATE_BPS) {
  const incassoFeeCents = calculateIncassoFeeCents(principalCents);
  const vatCents = roundBasisPoints(incassoFeeCents, vatRateBps);
  const totalCents = principalCents + incassoFeeCents + vatCents;

  return {
    principalCents,
    incassoFeeCents,
    vatCents,
    totalCents,
    vatRateBps
  };
}

module.exports = {
  STAFFEL,
  MINIMUM_FEE_CENTS,
  MAXIMUM_FEE_CENTS,
  VAT_RATE_BPS,
  normalizeEuroInput,
  parseEuroInput,
  calculateIncassoFeeCents,
  calculateBreakdown,
  roundBasisPoints
};
