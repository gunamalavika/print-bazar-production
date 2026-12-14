-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "shippingPartnerId" TEXT,
ADD COLUMN     "shippingPartnerName" TEXT,
ADD COLUMN     "shippingServiceId" TEXT,
ADD COLUMN     "shippingServiceName" TEXT,
ADD COLUMN     "shippingSnapshot" JSONB;

-- AlterTable
ALTER TABLE "ShippingRateCard" ADD COLUMN     "serviceId" TEXT;

-- CreateTable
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

-- CreateTable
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

    CONSTRAINT "ShippingService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShippingPartner_code_key" ON "ShippingPartner"("code");

-- CreateIndex
CREATE INDEX "ShippingPartner_isActive_isArchived_idx" ON "ShippingPartner"("isActive", "isArchived");

-- CreateIndex
CREATE INDEX "ShippingPartner_displayOrder_idx" ON "ShippingPartner"("displayOrder");

-- CreateIndex
CREATE INDEX "ShippingService_partnerId_idx" ON "ShippingService"("partnerId");

-- CreateIndex
CREATE INDEX "ShippingService_isActive_isArchived_idx" ON "ShippingService"("isActive", "isArchived");

-- CreateIndex
CREATE INDEX "ShippingService_displayOrder_idx" ON "ShippingService"("displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingService_partnerId_name_key" ON "ShippingService"("partnerId", "name");

-- CreateIndex
CREATE INDEX "Order_shippingPartnerId_idx" ON "Order"("shippingPartnerId");

-- CreateIndex
CREATE INDEX "Order_shippingServiceId_idx" ON "Order"("shippingServiceId");

-- CreateIndex
CREATE INDEX "ShippingRateCard_serviceId_idx" ON "ShippingRateCard"("serviceId");

-- AddForeignKey
ALTER TABLE "ShippingService" ADD CONSTRAINT "ShippingService_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "ShippingPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingRateCard" ADD CONSTRAINT "ShippingRateCard_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ShippingService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
