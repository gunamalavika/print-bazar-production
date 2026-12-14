-- Print Bazaar 2.0 — Shipping Partners, Shipping Services, Design Brief & Design Enquiries (Additive / Idempotent)

CREATE TABLE IF NOT EXISTS "ShippingPartner" (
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

CREATE TABLE IF NOT EXISTS "ShippingService" (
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

ALTER TABLE "ShippingRateCard"
  ADD COLUMN IF NOT EXISTS "serviceId" TEXT;

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "shippingPartnerId" TEXT,
  ADD COLUMN IF NOT EXISTS "shippingPartnerName" TEXT,
  ADD COLUMN IF NOT EXISTS "shippingServiceId" TEXT,
  ADD COLUMN IF NOT EXISTS "shippingServiceName" TEXT,
  ADD COLUMN IF NOT EXISTS "shippingSnapshot" JSONB;

ALTER TABLE "OrderItem"
  ADD COLUMN IF NOT EXISTS "designBrief" JSONB;

CREATE TABLE IF NOT EXISTS "DesignEnquiry" (
    "id" TEXT NOT NULL,
    "enquiryCode" TEXT NOT NULL,
    "customerId" TEXT,
    "customerName" TEXT NOT NULL,
    "mobileNumber" TEXT NOT NULL,
    "designType" TEXT NOT NULL,
    "customDesignType" TEXT,
    "designPurpose" TEXT,
    "designRequirement" TEXT NOT NULL,
    "preferredStyle" TEXT,
    "preferredColor" TEXT,
    "referenceFiles" JSONB,
    "requestedCompletionDate" TIMESTAMP(3) NOT NULL,
    "agreedCompletionDate" TIMESTAMP(3),
    "oeConfirmedRequirements" TEXT,
    "designerNotes" TEXT,
    "quotedAmount" DECIMAL(12,2),
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "assignedDesignerId" TEXT,
    "convertedOrderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DesignEnquiry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ShippingPartner_code_key" ON "ShippingPartner"("code");
CREATE INDEX IF NOT EXISTS "ShippingPartner_isActive_isArchived_idx" ON "ShippingPartner"("isActive", "isArchived");
CREATE INDEX IF NOT EXISTS "ShippingPartner_displayOrder_idx" ON "ShippingPartner"("displayOrder");

CREATE INDEX IF NOT EXISTS "ShippingService_partnerId_idx" ON "ShippingService"("partnerId");
CREATE INDEX IF NOT EXISTS "ShippingService_isActive_isArchived_idx" ON "ShippingService"("isActive", "isArchived");
CREATE INDEX IF NOT EXISTS "ShippingService_displayOrder_idx" ON "ShippingService"("displayOrder");
CREATE UNIQUE INDEX IF NOT EXISTS "ShippingService_partnerId_name_key" ON "ShippingService"("partnerId", "name");

CREATE INDEX IF NOT EXISTS "ShippingRateCard_serviceId_idx" ON "ShippingRateCard"("serviceId");
CREATE INDEX IF NOT EXISTS "Order_shippingPartnerId_idx" ON "Order"("shippingPartnerId");
CREATE INDEX IF NOT EXISTS "Order_shippingServiceId_idx" ON "Order"("shippingServiceId");

CREATE UNIQUE INDEX IF NOT EXISTS "DesignEnquiry_enquiryCode_key" ON "DesignEnquiry"("enquiryCode");
CREATE INDEX IF NOT EXISTS "DesignEnquiry_enquiryCode_idx" ON "DesignEnquiry"("enquiryCode");
CREATE INDEX IF NOT EXISTS "DesignEnquiry_status_idx" ON "DesignEnquiry"("status");
CREATE INDEX IF NOT EXISTS "DesignEnquiry_assignedDesignerId_idx" ON "DesignEnquiry"("assignedDesignerId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ShippingService_partnerId_fkey') THEN
    ALTER TABLE "ShippingService"
      ADD CONSTRAINT "ShippingService_partnerId_fkey"
      FOREIGN KEY ("partnerId") REFERENCES "ShippingPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ShippingRateCard_serviceId_fkey') THEN
    ALTER TABLE "ShippingRateCard"
      ADD CONSTRAINT "ShippingRateCard_serviceId_fkey"
      FOREIGN KEY ("serviceId") REFERENCES "ShippingService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
