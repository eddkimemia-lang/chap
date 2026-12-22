-- Hot-path indexes for catalogue facets, customer order history and analytics/recommendations.
CREATE INDEX "Product_brandId_status_idx" ON "Product"("brandId", "status");
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");
CREATE INDEX "AnalyticsEvent_userId_type_createdAt_idx" ON "AnalyticsEvent"("userId", "type", "createdAt");
CREATE INDEX "SearchLog_createdAt_idx" ON "SearchLog"("createdAt");
