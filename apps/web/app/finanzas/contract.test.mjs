import assert from "node:assert/strict";
import test from "node:test";
import { accountInput, accountsResponse, formatBalance, minorUnits, transactionInput } from "./contract.ts";

test("keeps each currency exact when opening or totaling an account", () => {
  const opening = accountInput.parse({
    name: "Billetera", kind: "wallet", openingBalances: [{ currency: "BTC", amount: "0,00000001" }],
  });
  assert.equal(opening.openingBalances[0].amount, "0.00000001");
  assert.equal(formatBalance(minorUnits("-9007199254740993.12", "USD"), "USD"), "−US$9.007.199.254.740.993,12");
  assert.equal(accountsResponse.safeParse([{ id: "1", name: "Caja", kind: "cash", balances: [{ currency: "ARS", amount: "1.001" }] }]).success, false);
});

test("accepts accounts created without a kind", () => {
  const account = { id: "1", name: "Caja", kind: null, balances: [{ currency: "ARS", amount: "0.00" }] };
  assert.deepEqual(accountsResponse.parse([account]), [account]);
});

test("requires exact positive splits and rejects duplicate categories", () => {
  const entry = {
    kind: "expense", accountId: "1", currency: "ARS", amount: "0,30", businessDate: "2026-12-29",
    allocations: [{ categoryId: "2", amount: "0,10" }, { categoryId: "3", amount: "0,20" }],
  };
  assert.equal(transactionInput.parse(entry).amount, "0.30");
  assert.equal(transactionInput.safeParse({ ...entry, amount: "0.301" }).success, false);
  assert.equal(transactionInput.safeParse({ ...entry, amount: "no" }).success, false);
  assert.equal(transactionInput.safeParse({ ...entry, kind: "income" }).success, false);
  assert.equal(transactionInput.safeParse({ ...entry, allocations: entry.allocations.map(row => ({ ...row, categoryId: "2" })) }).success, false);
  assert.equal(transactionInput.safeParse({ ...entry, allocations: [{ categoryId: "2", amount: "0,29" }] }).success, false);
});
