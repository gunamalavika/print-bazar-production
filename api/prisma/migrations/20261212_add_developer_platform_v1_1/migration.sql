-- Print Bazaar 2.0 Developer Platform V1.1 (Strictly additive non-destructive migration)

CREATE TYPE "DeveloperUploadPurpose" AS ENUM ('ARTWORK', 'REFERENCE');
CREATE TYPE "DeveloperUploadStatus" AS ENUM ('QUARANTINED', 'VERIFIED', 'REJECTED', 'ATTACHED', 'EXPIRED');
CREATE TYPE "DeveloperCartStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'EXPIRED');
CREATE TYPE "DeveloperOrderPreviewStatus" AS ENUM ('PENDING', 'CONFIRMED', 'EXPIRED', 'STALE');
CREATE TYPE "DeveloperIdempotencyStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'FAILED');
CREATE TYPE "DeveloperWebhookDeliveryStatus" AS ENUM ('PENDING', 'DELIVERED', 'RETRYING', 'FAILED');

CREATE TABLE "DeveloperUploadAsset" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT,
    "purpose" "DeveloperUploadPurpose" NOT NULL DEFAULT 'ARTWORK',
    "slotKey" TEXT,
    "storageKey" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "declaredMimeType" TEXT NOT NULL,
    "detectedMimeType" TEXT,
    "fileSize" INTEGER NOT NULL,
    "widthPixels" INTEGER,
    "heightPixels" INTEGER,
    "actualMegapixels" DOUBLE PRECISION,
    "qualityStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "status" "DeveloperUploadStatus" NOT NULL DEFAULT 'QUARANTINED',
    "rejectionReason" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperUploadAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperCart" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "status" "DeveloperCartStatus" NOT NULL DEFAULT 'ACTIVE',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperCart_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperCartItem" (
    "id" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "fieldValues" JSONB,
    "variantLines" JSONB,
    "artworkUploadIds" JSONB,
    "referenceUploadIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hasDesignService" BOOLEAN NOT NULL DEFAULT false,
    "designBrief" TEXT,
    "jobName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperCartItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperOrderPreview" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "cartId" TEXT,
    "confirmationHash" TEXT NOT NULL,
    "payloadSnapshot" JSONB NOT NULL,
    "grandTotal" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "DeveloperOrderPreviewStatus" NOT NULL DEFAULT 'PENDING',
    "orderId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperOrderPreview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperIdempotencyKey" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" "DeveloperIdempotencyStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "responseStatus" INTEGER,
    "responseBody" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperIdempotencyKey_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperWebhookSubscription" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "description" TEXT,
    "events" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "secretCiphertext" TEXT NOT NULL,
    "secretIv" TEXT NOT NULL,
    "secretAuthTag" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperWebhookSubscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperWebhookDelivery" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "orderId" TEXT,
    "customerId" TEXT,
    "payload" JSONB NOT NULL,
    "status" "DeveloperWebhookDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRetryAt" TIMESTAMP(3),
    "lastHttpStatus" INTEGER,
    "lastError" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperWebhookDelivery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeveloperUploadAsset_storageKey_key" ON "DeveloperUploadAsset"("storageKey");
CREATE INDEX "DevUpload_app_cust_status_idx" ON "DeveloperUploadAsset"("applicationId", "customerId", "status");
CREATE INDEX "DevUpload_expiresAt_idx" ON "DeveloperUploadAsset"("expiresAt");

CREATE INDEX "DevCart_app_cust_status_idx" ON "DeveloperCart"("applicationId", "customerId", "status");
CREATE INDEX "DevCartItem_cartId_idx" ON "DeveloperCartItem"("cartId");

CREATE INDEX "DevPreview_app_cust_status_idx" ON "DeveloperOrderPreview"("applicationId", "customerId", "status");
CREATE INDEX "DevPreview_expiresAt_idx" ON "DeveloperOrderPreview"("expiresAt");

CREATE UNIQUE INDEX "DevIdemp_app_key_unique" ON "DeveloperIdempotencyKey"("applicationId", "idempotencyKey");
CREATE INDEX "DevIdemp_expiresAt_idx" ON "DeveloperIdempotencyKey"("expiresAt");

CREATE INDEX "DevWebhookSub_app_active_idx" ON "DeveloperWebhookSubscription"("applicationId", "isActive");

CREATE UNIQUE INDEX "DevWebhookDel_sub_event_unique" ON "DeveloperWebhookDelivery"("subscriptionId", "eventId");
CREATE INDEX "DevWebhookDel_status_retry_idx" ON "DeveloperWebhookDelivery"("status", "nextRetryAt");
CREATE INDEX "DevWebhookDel_app_created_idx" ON "DeveloperWebhookDelivery"("applicationId", "createdAt");

ALTER TABLE "DeveloperUploadAsset" ADD CONSTRAINT "DeveloperUploadAsset_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperCart" ADD CONSTRAINT "DeveloperCart_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperCartItem" ADD CONSTRAINT "DeveloperCartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "DeveloperCart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperOrderPreview" ADD CONSTRAINT "DeveloperOrderPreview_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperIdempotencyKey" ADD CONSTRAINT "DeveloperIdempotencyKey_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperWebhookSubscription" ADD CONSTRAINT "DeveloperWebhookSubscription_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperWebhookDelivery" ADD CONSTRAINT "DeveloperWebhookDelivery_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "DeveloperWebhookSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
