BEGIN;

CREATE TYPE "account_kind" AS ENUM ('bank', 'cash', 'wallet', 'other');
CREATE TYPE "transaction_kind" AS ENUM ('opening_balance');

CREATE TABLE "account" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "name" TEXT NOT NULL CHECK (char_length("name") BETWEEN 1 AND 120),
    "kind" "account_kind"
);
CREATE INDEX "account_user_id_id_idx" ON "account"("user_id", "id");

CREATE TABLE "account_currency" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "account_id" BIGINT NOT NULL REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "currency_code" TEXT NOT NULL REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "account_currency_account_id_currency_code_key" ON "account_currency"("account_id", "currency_code");

CREATE TABLE "ledger_transaction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ledger_transaction_user_id_idx" ON "ledger_transaction"("user_id");

CREATE TABLE "transaction_revision" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "transaction_id" BIGINT NOT NULL REFERENCES "ledger_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "revision_number" INTEGER NOT NULL CHECK ("revision_number" > 0),
    "kind" "transaction_kind" NOT NULL,
    "business_date" DATE NOT NULL,
    "recorded_by_user_id" UUID NOT NULL REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "transaction_revision_transaction_id_revision_number_key" ON "transaction_revision"("transaction_id", "revision_number");

CREATE TABLE "posting" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "revision_id" BIGINT NOT NULL REFERENCES "transaction_revision"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "account_currency_id" BIGINT NOT NULL REFERENCES "account_currency"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "amount_minor" BIGINT NOT NULL
);
CREATE INDEX "posting_revision_id_idx" ON "posting"("revision_id");
CREATE INDEX "posting_account_currency_id_idx" ON "posting"("account_currency_id");

COMMIT;
