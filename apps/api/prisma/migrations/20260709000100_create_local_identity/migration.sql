BEGIN;

-- Prisma supplies UUIDv7 IDs when creating users.
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_email_canonical_check" CHECK ("email" = lower(btrim("email") COLLATE "C"))
);

CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

CREATE TABLE "local_credential" (
    "user_id" UUID NOT NULL,
    "passphrase_hash" TEXT NOT NULL,

    CONSTRAINT "local_credential_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "local_credential_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

COMMIT;
