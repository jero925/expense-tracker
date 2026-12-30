BEGIN;

ALTER TYPE "transaction_kind" ADD VALUE 'transfer';
CREATE TYPE "posting_role" AS ENUM ('principal', 'transfer_out', 'transfer_in', 'fee');

ALTER TABLE "posting"
    ADD COLUMN "role" "posting_role" NOT NULL DEFAULT 'principal',
    ADD CONSTRAINT "posting_role_amount_check" CHECK (
        "role" = 'principal'
        OR ("role" = 'transfer_in' AND "amount_minor" > 0)
        OR ("role" IN ('transfer_out', 'fee') AND "amount_minor" < 0)
    );
CREATE UNIQUE INDEX "posting_revision_transfer_role_key" ON "posting"("revision_id", "role")
    WHERE "role" <> 'principal';

COMMIT;
