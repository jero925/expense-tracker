BEGIN;

CREATE TABLE "auth_session" (
    "token_digest" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "auth_session_pkey" PRIMARY KEY ("token_digest"),
    CONSTRAINT "auth_session_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "auth_session_user_id_idx" ON "auth_session"("user_id");

COMMIT;
