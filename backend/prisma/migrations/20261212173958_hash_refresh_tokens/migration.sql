ALTER TABLE "RefreshToken" RENAME COLUMN "token" TO "token_hash";

ALTER INDEX "RefreshToken_token_key" RENAME TO "RefreshToken_token_hash_key";

UPDATE "RefreshToken"
SET "token_hash" = encode(sha256(convert_to("token_hash", 'UTF8')), 'hex');

ALTER TABLE "RefreshToken" ADD COLUMN "used_at" TIMESTAMP(3);

CREATE INDEX "RefreshToken_user_id_idx" ON "RefreshToken"("user_id");