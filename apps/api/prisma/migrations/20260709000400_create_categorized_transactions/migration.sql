BEGIN;

ALTER TYPE "transaction_kind" ADD VALUE 'income';
ALTER TYPE "transaction_kind" ADD VALUE 'expense';
CREATE TYPE "category_kind" AS ENUM ('income', 'expense');

CREATE TABLE "category" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "kind" "category_kind" NOT NULL,
    "name" TEXT NOT NULL CHECK (char_length("name") BETWEEN 1 AND 120),
    "icon" TEXT NOT NULL CHECK (char_length("icon") BETWEEN 1 AND 64),
    "parent_id" BIGINT REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("parent_id" <> "id")
);
CREATE INDEX "category_parent_id_idx" ON "category"("parent_id");

ALTER TABLE "transaction_revision" ADD COLUMN "memo" TEXT, ADD COLUMN "payment_method" TEXT;
ALTER TABLE "ledger_transaction"
    ADD COLUMN "request_key" TEXT,
    ADD COLUMN "request_hash" TEXT,
    ADD CHECK (("request_key" IS NULL) = ("request_hash" IS NULL));
CREATE UNIQUE INDEX "ledger_transaction_user_id_request_key_key" ON "ledger_transaction"("user_id", "request_key");

CREATE TABLE "category_allocation" (
    "posting_id" BIGINT NOT NULL REFERENCES "posting"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "category_id" BIGINT NOT NULL REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "amount_minor" BIGINT NOT NULL CHECK ("amount_minor" > 0),
    PRIMARY KEY ("posting_id", "category_id")
);
CREATE INDEX "category_allocation_category_id_idx" ON "category_allocation"("category_id");

COMMIT;
