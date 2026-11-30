CREATE INDEX IF NOT EXISTS "Order_userId_status_idx" ON "Order"("userId", "status");
CREATE INDEX IF NOT EXISTS "Order_createdAt_idx" ON "Order"("createdAt");
CREATE INDEX IF NOT EXISTS "Order_completedAt_idx" ON "Order"("completedAt");
CREATE INDEX IF NOT EXISTS "TopUp_userId_status_idx" ON "TopUp"("userId", "status");
