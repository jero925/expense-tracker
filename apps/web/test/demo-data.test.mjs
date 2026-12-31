import assert from "node:assert/strict";
import test from "node:test";
import { formatAmount } from "../app/demo-data.ts";

test("formats sample amounts with the sign and precision of each currency", () => {
  assert.equal(formatAmount(128460000, "ARS"), "$1.284.600");
  assert.equal(formatAmount(-125001, "USD"), "−US$1.250,01");
  assert.equal(formatAmount(1, "BTC", true), "+0,00000001 BTC");
});
