-- CreateIndex
CREATE INDEX "CampaignProduct_campaignId_sortOrder_idx" ON "public"."CampaignProduct"("campaignId", "sortOrder");

-- CreateIndex
CREATE INDEX "Product_status_createdAt_idx" ON "public"."Product"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Product_status_priceCents_idx" ON "public"."Product"("status", "priceCents");

-- CreateIndex
CREATE INDEX "Product_status_featured_salesCount_idx" ON "public"."Product"("status", "featured", "salesCount");

-- CreateIndex
CREATE INDEX "Product_status_categoryId_salesCount_idx" ON "public"."Product"("status", "categoryId", "salesCount");

-- CreateIndex
CREATE INDEX "Product_status_categoryId_createdAt_idx" ON "public"."Product"("status", "categoryId", "createdAt");

-- CreateIndex
CREATE INDEX "Product_status_ratingAvg_idx" ON "public"."Product"("status", "ratingAvg");

-- CreateIndex
CREATE INDEX "ProductImage_productId_sortOrder_idx" ON "public"."ProductImage"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_active_sortOrder_idx" ON "public"."ProductVariant"("productId", "active", "sortOrder");

-- CreateIndex
CREATE INDEX "Review_productId_status_createdAt_idx" ON "public"."Review"("productId", "status", "createdAt");

