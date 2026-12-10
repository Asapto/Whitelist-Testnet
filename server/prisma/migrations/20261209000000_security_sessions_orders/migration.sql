-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "clientRequestId" TEXT,
ADD COLUMN     "requestFingerprint" TEXT;

-- CreateTable
CREATE TABLE "web_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "web_sessions_userId_idx" ON "web_sessions"("userId");

-- CreateIndex
CREATE INDEX "web_sessions_expiresAt_idx" ON "web_sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "orders_userId_clientRequestId_key" ON "orders"("userId", "clientRequestId");

-- AddForeignKey
ALTER TABLE "web_sessions" ADD CONSTRAINT "web_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

