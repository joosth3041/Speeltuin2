const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calculateBreakdown,
  calculateIncassoFeeCents,
  parseEuroInput
} = require("../src/lib/calculation");

test("parseEuroInput accepteert Nederlandse komma-notatie", () => {
  assert.equal(parseEuroInput("145,00"), 14500);
  assert.equal(parseEuroInput("1.234,56"), 123456);
  assert.equal(parseEuroInput("1234.56"), 123456);
});

test("minimum incassokosten zijn 40 euro onder de staffelgrens", () => {
  const breakdown = calculateBreakdown(4000);

  assert.equal(breakdown.incassoFeeCents, 4000);
  assert.equal(breakdown.vatCents, 840);
  assert.equal(breakdown.totalCents, 8840);
});

test("eerste staffelschijf rekent 15 procent over bedragen tot 2500 euro", () => {
  assert.equal(calculateIncassoFeeCents(250000), 37500);
});

test("bedragen boven 2500 euro gebruiken ook de volgende staffelschijf", () => {
  assert.equal(calculateIncassoFeeCents(260000), 38500);
});

test("hogere bedragen blijven de volledige staffel volgen", () => {
  const breakdown = calculateBreakdown(1500000);

  assert.equal(breakdown.incassoFeeCents, 92500);
  assert.equal(breakdown.vatCents, 19425);
  assert.equal(breakdown.totalCents, 1611925);
});
