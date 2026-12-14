BEGIN;

CREATE TABLE "ShippingPartner" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "logoUrl" TEXT,
  "websiteUrl" TEXT,
  "trackingUrlTemplate" TEXT,
  "contactName" TEXT,
  "contactPhone" TEXT,
  "contactEmail" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "isArchived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShippingPartner_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ShippingPartner_code_key" ON "ShippingPartner"("code");
CREATE INDEX "ShippingPartner_isActive_isArchived_idx" ON "ShippingPartner"("isActive", "isArchived");
CREATE INDEX "ShippingPartner_displayOrder_idx" ON "ShippingPartner"("displayOrder");

CREATE TABLE "ShippingService" (
  "id" TEXT NOT NULL,
  "partnerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "serviceType" TEXT NOT NULL DEFAULT 'SURFACE',
  "minWeightGrams" INTEGER,
  "maxWeightGrams" INTEGER,
  "maxLengthMm" INTEGER,
  "maxWidthMm" INTEGER,
  "maxHeightMm" INTEGER,
  "estimatedMinDays" INTEGER,
  "estimatedMaxDays" INTEGER,
  "isFreeShippingEligible" BOOLEAN NOT NULL DEFAULT false,
  "applicableZoneIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "isArchived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShippingService_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ShippingService_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "ShippingPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ShippingService_partnerId_name_key" ON "ShippingService"("partnerId", "name");
CREATE INDEX "ShippingService_partnerId_idx" ON "ShippingService"("partnerId");
CREATE INDEX "ShippingService_isActive_isArchived_idx" ON "ShippingService"("isActive", "isArchived");
CREATE INDEX "ShippingService_displayOrder_idx" ON "ShippingService"("displayOrder");

ALTER TABLE "ShippingRateCard"
  ADD COLUMN "serviceId" TEXT,
  ADD CONSTRAINT "ShippingRateCard_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ShippingService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "ShippingRateCard_serviceId_idx" ON "ShippingRateCard"("serviceId");

ALTER TABLE "Order"
  ADD COLUMN "shippingPartnerId" TEXT,
  ADD COLUMN "shippingPartnerName" TEXT,
  ADD COLUMN "shippingServiceId" TEXT,
  ADD COLUMN "shippingServiceName" TEXT,
  ADD COLUMN "shippingSnapshot" JSONB;

CREATE INDEX "Order_shippingPartnerId_idx" ON "Order"("shippingPartnerId");
CREATE INDEX "Order_shippingServiceId_idx" ON "Order"("shippingServiceId");

COMMIT;
