# Personal transfers

Use `POST /transfers` with a bearer session token, `Content-Type: application/json`, and an `Idempotency-Key` header. In this example, account `"1"` exchanges ARS for USD and pays an ARS fee.

```json
{
  "source": { "accountId": "1", "currency": "ARS", "amount": "1000.00" },
  "destination": { "accountId": "1", "currency": "USD", "amount": "1.00" },
  "fee": { "accountId": "1", "currency": "ARS", "amount": "25.00" },
  "businessDate": "2026-12-28",
  "memo": "Currency exchange"
}
```

Both principal sides are required and must identify different account and currency pairs. Use equal amounts for a transfer in a single currency. For an exchange, provide the actual amount on each side. The optional fee specifies the charged account and currency. Every account must belong to the signed-in user. Amounts are positive decimal strings with up to two fractional digits for ARS and USD or eight for BTC. The API records balance changes and permits negative balances, consistent with income and expense entries. `memo` and `paymentMethod` are optional.

The API returns `201` with the transfer ID, `kind: "transfer"`, and the amounts formatted to their currency precision. A missing fee, memo, or payment method is returned as `null`. Retrying with the same key and equivalent input returns the original result. Reusing the key with different input returns `409`. Keys are scoped to the signed-in user across transfer and income/expense writes.

Use `GET /transfers/:id` with the same bearer token to retrieve the record. In the example, `GET /accounts/1` should show an ARS balance decrease of `1025.00` and a USD increase of `1.00`. Transfer principal and commission have dedicated posting roles and no income or expense category allocations.
