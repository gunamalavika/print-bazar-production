-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "designBrief" JSONB;

-- CreateTable
CREATE TABLE "DesignEnquiry" (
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

-- CreateIndex
CREATE UNIQUE INDEX "DesignEnquiry_enquiryCode_key" ON "DesignEnquiry"("enquiryCode");

-- CreateIndex
CREATE INDEX "DesignEnquiry_enquiryCode_idx" ON "DesignEnquiry"("enquiryCode");

-- CreateIndex
CREATE INDEX "DesignEnquiry_status_idx" ON "DesignEnquiry"("status");

-- CreateIndex
CREATE INDEX "DesignEnquiry_assignedDesignerId_idx" ON "DesignEnquiry"("assignedDesignerId");

