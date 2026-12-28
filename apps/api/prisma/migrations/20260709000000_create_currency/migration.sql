BEGIN;

CREATE TABLE "currency" (
    "code" TEXT NOT NULL,
    "minor_unit_precision" SMALLINT NOT NULL,

    CONSTRAINT "currency_pkey" PRIMARY KEY ("code")
);

INSERT INTO "currency" ("code", "minor_unit_precision")
VALUES ('ARS', 2), ('USD', 2), ('BTC', 8);

COMMIT;
