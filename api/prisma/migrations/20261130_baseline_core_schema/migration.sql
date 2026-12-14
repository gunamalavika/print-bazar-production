-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'SALES_OFFICE', 'DESIGNER_PREPRESS', 'PRE_PRODUCTION_QC', 'PRODUCTION_HEAD', 'PRODUCTION_OPERATOR', 'FINAL_QC_INSPECTOR', 'PACKING_OPERATOR', 'DISPATCH_LOGISTICS', 'ACCOUNTS', 'ADMIN_MANAGER', 'OPERATIONAL_MANAGER');

-- CreateEnum
CREATE TYPE "Department" AS ENUM ('CUSTOMER_SERVICE', 'SALES', 'DESIGN_PREPRESS', 'QUALITY_ASSURANCE', 'PRODUCTION', 'PACKAGING', 'LOGISTICS', 'FINANCE', 'MANAGEMENT', 'OPERATIONS');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('ORDER_CREATED', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'ORDER_REVIEW', 'ARTWORK_REVIEW', 'DESIGN_REQUIRED', 'ARTWORK_APPROVED', 'CUSTOMER_APPROVAL_REQUIRED', 'PRE_PRODUCTION_QC', 'PRODUCTION_QUEUE', 'PRINTING', 'FINISHING', 'QUALITY_CHECK', 'PACKING', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "CustomerVisibleStatus" AS ENUM ('ORDER_CREATED', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'ORDER_RECEIVED', 'ARTWORK_BEING_CHECKED', 'DESIGN_IN_PROGRESS', 'APPROVAL_REQUIRED', 'PREPARING_ORDER', 'IN_PRODUCTION', 'QUALITY_CHECK_AND_PACKING', 'READY_TO_SHIP', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'AUTHORIZED', 'PAID', 'PARTIALLY_PAID', 'FAILED', 'REFUNDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('RAZORPAY', 'CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'NET_BANKING', 'BANK_TRANSFER_NEFT', 'CASH_ON_COUNTER', 'CORPORATE_CREDIT');

-- CreateEnum
CREATE TYPE "OrderChannel" AS ENUM ('WEBSITE', 'SALES_OFFICE', 'WALK_IN_POS', 'B2B_CORPORATE', 'QUOTATION');

-- CreateEnum
CREATE TYPE "DeliveryMethod" AS ENUM ('COURIER', 'STORE_PICKUP', 'LOCAL_EXPRESS_BIKE');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT', 'RUSH');

-- CreateEnum
CREATE TYPE "SlaStatus" AS ENUM ('ON_TIME', 'AT_RISK', 'DELAYED', 'BREACHED');

-- CreateEnum
CREATE TYPE "ArtworkStatus" AS ENUM ('PENDING_REVIEW', 'PREFLIGHT_PASSED', 'PREFLIGHT_FAILED', 'NEEDS_DESIGN', 'PROOF_GENERATED', 'PROOF_APPROVED', 'PROOF_REJECTED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "JobCardStatus" AS ENUM ('QUEUED', 'ASSIGNED', 'PRINTING', 'PRINTING_COMPLETED', 'FINISHING', 'FINISHING_COMPLETED', 'QC_INSPECTION', 'PASSED', 'FAILED_REWORK', 'COMPLETED', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "QCInspectionType" AS ENUM ('PRE_PRODUCTION', 'FINAL_QC');

-- CreateEnum
CREATE TYPE "QCOutcome" AS ENUM ('PASS', 'FAIL', 'CONDITIONALLY_PASSED');

-- CreateEnum
CREATE TYPE "DefectCategory" AS ENUM ('COLOR_MISMATCH', 'REGISTRATION_ERROR', 'BLEED_CUTTING_FAULT', 'LAMINATION_BUBBLE', 'PRINT_STREAKS', 'WRONG_PAPER_STOCK', 'DAMAGED_EDGES', 'QUANTITY_SHORT', 'CUSTOMER_FILE_ERROR', 'OTHER');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('PACKING', 'SEALED', 'LABEL_PRINTED', 'MANIFESTED', 'DISPATCHED', 'DELIVERED');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('CREATED', 'MANIFESTED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RTO_INITIATED', 'EXCEPTION');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductOptionRequirement" AS ENUM ('REQUIRED', 'OPTIONAL', 'DISABLED');

-- CreateEnum
CREATE TYPE "ProductFieldType" AS ENUM ('TEXT', 'TEXTAREA', 'NUMBER', 'EMAIL', 'PHONE', 'DATE', 'TIME', 'SELECT', 'MULTI_SELECT', 'RADIO', 'CHECKBOX', 'TOGGLE', 'FILE', 'IMAGE', 'COLOR', 'RANGE');

-- CreateEnum
CREATE TYPE "InventoryCategory" AS ENUM ('SUBSTRATE', 'BOARD', 'FABRIC', 'VINYL', 'INK_CONSUMABLE', 'PACKAGING', 'FINISHED_GOODS');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('STOCK_IN', 'ADJUSTMENT', 'RESERVATION', 'RELEASE', 'CONSUMPTION', 'RETURN');

-- CreateEnum
CREATE TYPE "ProductionColumnType" AS ENUM ('SYSTEM', 'CUSTOM', 'HOLD', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AssignmentTaskType" AS ENUM ('DESIGN', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'REASSIGNED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "department" "Department",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "companyName" TEXT,
    "gstin" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SHIPPING',
    "contactName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "landmark" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'India',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategoryBanner" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "desktopImageUrl" TEXT,
    "mobileImageUrl" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CategoryBanner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductBanner" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "desktopImageUrl" TEXT,
    "mobileImageUrl" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductBanner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "pricingModel" TEXT NOT NULL DEFAULT 'MATRIX',
    "basePrice" DECIMAL(12,2) NOT NULL,
    "minQuantity" INTEGER NOT NULL DEFAULT 1,
    "quantityStep" INTEGER DEFAULT 100,
    "maxQuantity" INTEGER NOT NULL DEFAULT 100000,
    "productionDays" INTEGER NOT NULL DEFAULT 2,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keyPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "designGuidelines" TEXT,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "trackInventory" BOOLEAN NOT NULL DEFAULT false,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "lowStockAlert" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "defaultSize" TEXT,
    "artworkRequirement" "ProductOptionRequirement" NOT NULL DEFAULT 'OPTIONAL',
    "artworkPrice" DECIMAL(12,2) DEFAULT 0.00,
    "artworkQualityVerification" BOOLEAN NOT NULL DEFAULT true,
    "minimumArtworkMegapixels" DOUBLE PRECISION DEFAULT 1.0,
    "referenceImageRequirement" "ProductOptionRequirement" NOT NULL DEFAULT 'DISABLED',
    "designServiceRequirement" "ProductOptionRequirement" NOT NULL DEFAULT 'DISABLED',
    "designServicePrice" DECIMAL(12,2) DEFAULT 0.00,
    "shippingChargeType" TEXT NOT NULL DEFAULT 'DEFAULT',
    "unitWeightGrams" DOUBLE PRECISION DEFAULT 0,
    "courierCharge" DECIMAL(12,2) DEFAULT 100.00,
    "perAdditionalQtyRate" DECIMAL(12,2) DEFAULT 0.00,
    "freeShippingThreshold" DECIMAL(12,2) DEFAULT 1000.00,
    "quantityCourierSlabs" JSONB,
    "allowCod" BOOLEAN NOT NULL DEFAULT true,
    "codSurcharge" DECIMAL(12,2) DEFAULT 50.00,
    "isStudioConfigured" BOOLEAN NOT NULL DEFAULT true,
    "configVersion" INTEGER NOT NULL DEFAULT 1,
    "artworkFileFormats" TEXT[] DEFAULT ARRAY['PDF', 'AI', 'PSD', 'TIFF', 'JPG']::TEXT[],
    "maxArtworkFileSizeMb" INTEGER NOT NULL DEFAULT 100,
    "designServiceFee" DECIMAL(12,2) DEFAULT 0.00,
    "allowMultipleVariants" BOOLEAN NOT NULL DEFAULT false,
    "variantDimensions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "personalizationTemplateId" TEXT,
    "personalizationConfig" JSONB,
    "packagingProfileId" TEXT,
    "isShippable" BOOLEAN NOT NULL DEFAULT true,
    "bulkTierWeights" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "storageKey" TEXT,
    "url" TEXT NOT NULL,
    "altText" TEXT,
    "caption" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "category" "InventoryCategory" NOT NULL DEFAULT 'SUBSTRATE',
    "unit" TEXT NOT NULL DEFAULT 'SHEETS',
    "currentStock" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reservedStock" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "minStockThreshold" DECIMAL(12,2) NOT NULL DEFAULT 100,
    "costPerUnit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "location" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "balanceAfter" DECIMAL(12,2) NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "notes" TEXT,
    "performedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReusableOptionGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "inputType" TEXT NOT NULL DEFAULT 'SELECT',
    "description" TEXT,
    "defaultOptions" JSONB,
    "metadata" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enableAdditionalPricing" BOOLEAN NOT NULL DEFAULT false,
    "selectionBehavior" TEXT NOT NULL DEFAULT 'SINGLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReusableOptionGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOptionGroup" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "reusableGroupId" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "inputType" TEXT NOT NULL DEFAULT 'SELECT',
    "description" TEXT,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "isCustomerVisible" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enableAdditionalPricing" BOOLEAN NOT NULL DEFAULT false,
    "selectionBehavior" TEXT NOT NULL DEFAULT 'SINGLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductOptionGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOption" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "priceModifierType" TEXT NOT NULL DEFAULT 'FIXED',
    "priceModifier" DECIMAL(12,2) NOT NULL DEFAULT 0.0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "fileCount" INTEGER DEFAULT 0,
    "fileSlotLabels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "minMegapixels" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductConfigurationRule" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "conditionGroupCode" TEXT NOT NULL,
    "conditionOperator" TEXT NOT NULL DEFAULT 'EQUALS',
    "conditionOptionValue" TEXT NOT NULL,
    "actionType" TEXT NOT NULL DEFAULT 'SHOW_OPTION',
    "targetGroupCode" TEXT,
    "targetOptionValue" TEXT,
    "actionPayload" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductConfigurationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPricingSource" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'GOOGLE_SHEETS',
    "spreadsheetId" TEXT,
    "worksheetName" TEXT,
    "apiKey" TEXT,
    "schemaVersion" TEXT NOT NULL DEFAULT 'v1',
    "columnMapping" JSONB,
    "lastSyncAt" TIMESTAMP(3),
    "syncStatus" TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
    "syncMessage" TEXT,
    "syncRowCount" INTEGER NOT NULL DEFAULT 0,
    "rawSyncedData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductPricingSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPricingSyncLog" (
    "id" TEXT NOT NULL,
    "pricingSourceId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "recordsParsed" INTEGER NOT NULL DEFAULT 0,
    "recordsImported" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "errorDetails" JSONB,
    "triggeredBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductPricingSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingMatrix" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "minQty" INTEGER NOT NULL,
    "maxQty" INTEGER NOT NULL,
    "attributeCombination" JSONB NOT NULL,
    "unitPrice" DECIMAL(12,4) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PricingMatrix_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductAdditionalPricing" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "groupCode" TEXT NOT NULL,
    "optionValue" TEXT NOT NULL,
    "minQty" INTEGER NOT NULL,
    "maxQty" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,4) NOT NULL,
    "chargeBasis" TEXT NOT NULL DEFAULT 'PER_UNIT',
    "isExcluded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductAdditionalPricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "sourceChannel" "OrderChannel" NOT NULL DEFAULT 'WEBSITE',
    "status" "OrderStatus" NOT NULL DEFAULT 'ORDER_CREATED',
    "customerStatus" "CustomerVisibleStatus" NOT NULL DEFAULT 'ORDER_CREATED',
    "deliveryMethod" "DeliveryMethod" NOT NULL DEFAULT 'COURIER',
    "subtotal" DECIMAL(12,2) NOT NULL,
    "taxAmount" DECIMAL(12,2) NOT NULL,
    "shippingAmount" DECIMAL(12,2) NOT NULL,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0.0,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "paidAmount" DECIMAL(12,2) NOT NULL DEFAULT 0.0,
    "balanceAmount" DECIMAL(12,2) NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "slaStatus" "SlaStatus" NOT NULL DEFAULT 'ON_TIME',
    "dueAt" TIMESTAMP(3),
    "customerNotes" TEXT,
    "internalNotes" TEXT,
    "shippingAddressId" TEXT,
    "billingAddressId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "specifications" JSONB NOT NULL,
    "personalizationData" JSONB,
    "approvedArtworkVersionId" TEXT,
    "designNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItemVariant" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "sku" TEXT,
    "combination" JSONB NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "artworkUrl" TEXT,
    "specifications" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderItemVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArtworkVersion" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "storageKey" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "status" "ArtworkStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "resolutionDpi" INTEGER,
    "widthMm" DECIMAL(10,2),
    "heightMm" DECIMAL(10,2),
    "widthPixels" INTEGER,
    "heightPixels" INTEGER,
    "actualMegapixels" DOUBLE PRECISION,
    "qualityStatus" TEXT,
    "warningAccepted" BOOLEAN NOT NULL DEFAULT false,
    "hasBleed" BOOLEAN,
    "colorProfile" TEXT,
    "proofUrl" TEXT,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "customerNotes" TEXT,
    "prepressNotes" TEXT,
    "uploadedBy" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArtworkVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobCard" (
    "id" TEXT NOT NULL,
    "jobNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "approvedArtworkVersionId" TEXT,
    "status" "JobCardStatus" NOT NULL DEFAULT 'QUEUED',
    "preHoldStatus" "JobCardStatus",
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "currentStation" TEXT NOT NULL DEFAULT 'PREPRESS',
    "machineId" TEXT,
    "operatorId" TEXT,
    "operationSequence" JSONB NOT NULL,
    "technicalSpecs" JSONB NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MachineWorkCenter" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "hourlyCapacity" INTEGER NOT NULL DEFAULT 1000,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MachineWorkCenter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobIssue" (
    "id" TEXT NOT NULL,
    "jobCardId" TEXT NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reportedBy" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "JobIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QCChecklist" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "jobCardId" TEXT,
    "type" "QCInspectionType" NOT NULL,
    "outcome" "QCOutcome" NOT NULL DEFAULT 'PASS',
    "inspectorId" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "defects" "DefectCategory"[],
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QCChecklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Package" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "packageNumber" TEXT NOT NULL,
    "sequenceNumber" INTEGER NOT NULL DEFAULT 1,
    "totalPackages" INTEGER NOT NULL DEFAULT 1,
    "grossWeightGrams" INTEGER NOT NULL,
    "lengthCm" DECIMAL(8,2) NOT NULL,
    "widthCm" DECIMAL(8,2) NOT NULL,
    "heightCm" DECIMAL(8,2) NOT NULL,
    "status" "PackageStatus" NOT NULL DEFAULT 'PACKING',
    "labelUrl" TEXT,
    "barcode" TEXT NOT NULL,
    "shipmentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "shipmentNumber" TEXT NOT NULL,
    "courierName" TEXT NOT NULL,
    "awbNumber" TEXT NOT NULL,
    "trackingUrl" TEXT,
    "labelPdfUrl" TEXT,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'CREATED',
    "manifestedAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "razorpaySignature" TEXT,
    "method" "PaymentMethod" NOT NULL DEFAULT 'RAZORPAY',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "idempotencyKey" TEXT,
    "capturedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "customerGstin" TEXT,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "shippingAmount" DECIMAL(12,2) NOT NULL DEFAULT 0.0,
    "cgst" DECIMAL(12,2) NOT NULL,
    "sgst" DECIMAL(12,2) NOT NULL,
    "igst" DECIMAL(12,2) NOT NULL,
    "totalTax" DECIMAL(12,2) NOT NULL,
    "grandTotal" DECIMAL(12,2) NOT NULL,
    "pdfUrl" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderStatusHistory" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "changedById" TEXT,
    "department" "Department",
    "reason" TEXT,
    "notes" TEXT,
    "durationMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorType" TEXT NOT NULL DEFAULT 'USER',
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "previousState" JSONB,
    "newState" JSONB,
    "reason" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "orderId" TEXT,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlaRecord" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "jobCardId" TEXT,
    "entityType" TEXT NOT NULL,
    "currentStatus" "SlaStatus" NOT NULL DEFAULT 'ON_TIME',
    "targetDueAt" TIMESTAMP(3) NOT NULL,
    "isBreached" BOOLEAN NOT NULL DEFAULT false,
    "escalatedTo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlaRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionColumn" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "ProductionColumnType" NOT NULL DEFAULT 'SYSTEM',
    "mappedStatus" "OrderStatus",
    "mappedStation" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductionColumn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderAssignment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "taskType" "AssignmentTaskType" NOT NULL,
    "assignedUserId" TEXT NOT NULL,
    "assignedByUserId" TEXT NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationalNote" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorRole" "UserRole" NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperationalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingGstSetting" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "baseShippingFee" DECIMAL(12,2) NOT NULL DEFAULT 150.00,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    "freeShippingThreshold" DECIMAL(12,2) NOT NULL DEFAULT 2000.00,
    "isFreeShippingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "enableWeightCharges" BOOLEAN NOT NULL DEFAULT true,
    "baseWeightKg" DECIMAL(8,2) NOT NULL DEFAULT 1.00,
    "weightRatePerKg" DECIMAL(12,2) NOT NULL DEFAULT 50.00,
    "enableQuantityCharges" BOOLEAN NOT NULL DEFAULT true,
    "quantityStep" INTEGER NOT NULL DEFAULT 500,
    "quantitySurchargePerStep" DECIMAL(12,2) NOT NULL DEFAULT 30.00,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingGstSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingConfiguration" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "businessName" TEXT NOT NULL DEFAULT 'PRINT BAZAAR 2.0',
    "originAddress" TEXT NOT NULL DEFAULT '10/24 Industrial Estate, Peelamedu',
    "originCity" TEXT NOT NULL DEFAULT 'Coimbatore',
    "originState" TEXT NOT NULL DEFAULT 'Tamil Nadu',
    "originCountry" TEXT NOT NULL DEFAULT 'India',
    "originPincode" TEXT NOT NULL DEFAULT '641004',
    "originPhone" TEXT,
    "originEmail" TEXT,
    "isWeightBasedEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isFixedShippingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isPincodeZoneEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isVolumetricEnabled" BOOLEAN NOT NULL DEFAULT false,
    "volumetricDivisor" DOUBLE PRECISION NOT NULL DEFAULT 5000.0,
    "weightUnit" TEXT NOT NULL DEFAULT 'GRAMS',
    "weightRoundingMethod" TEXT NOT NULL DEFAULT 'NEXT_SLAB',
    "minShippingCharge" DECIMAL(12,2) NOT NULL DEFAULT 40.00,
    "freeShippingThreshold" DECIMAL(12,2) NOT NULL DEFAULT 2000.00,
    "isFreeShippingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultPackagingWeightGrams" DOUBLE PRECISION NOT NULL DEFAULT 200.0,
    "defaultPackagingProfileId" TEXT,
    "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingZone" (
    "id" TEXT NOT NULL,
    "zoneCode" TEXT,
    "zoneName" TEXT NOT NULL,
    "pincodePrefix" TEXT,
    "shippingCharge" DECIMAL(12,2) NOT NULL DEFAULT 100.00,
    "zoneSurcharge" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "description" TEXT,
    "estimatedDeliveryDays" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingPincode" (
    "id" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "district" TEXT,
    "state" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'India',
    "zoneId" TEXT NOT NULL,
    "isServiceable" BOOLEAN NOT NULL DEFAULT true,
    "additionalSurcharge" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "deliveryRestrictions" TEXT,
    "estimatedDays" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingPincode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingRateCard" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "minShippingCharge" DECIMAL(12,2) NOT NULL DEFAULT 40.00,
    "additionalWeightPerKg" DECIMAL(12,2) NOT NULL DEFAULT 25.00,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingRateCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingWeightSlab" (
    "id" TEXT NOT NULL,
    "rateCardId" TEXT NOT NULL,
    "minWeightGrams" DOUBLE PRECISION NOT NULL,
    "maxWeightGrams" DOUBLE PRECISION NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingWeightSlab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingPackagingProfile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'CARTON',
    "weightGrams" DOUBLE PRECISION NOT NULL DEFAULT 200.0,
    "lengthMm" DOUBLE PRECISION,
    "widthMm" DOUBLE PRECISION,
    "heightMm" DOUBLE PRECISION,
    "maxWeightCapacityGrams" DOUBLE PRECISION,
    "packagingCharge" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingPackagingProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShippingCalculationSnapshot" (
    "id" TEXT NOT NULL,
    "orderId" TEXT,
    "destinationPincode" TEXT NOT NULL,
    "zoneCode" TEXT NOT NULL,
    "productWeightGrams" DOUBLE PRECISION NOT NULL,
    "packagingWeightGrams" DOUBLE PRECISION NOT NULL,
    "actualWeightGrams" DOUBLE PRECISION NOT NULL,
    "volumetricWeightGrams" DOUBLE PRECISION,
    "billableWeightGrams" DOUBLE PRECISION NOT NULL,
    "rateCardId" TEXT,
    "matchedSlabId" TEXT,
    "baseShippingCharge" DECIMAL(12,2) NOT NULL,
    "additionalWeightCharge" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "surchargeTotal" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "isFreeShipping" BOOLEAN NOT NULL DEFAULT false,
    "finalShippingAmount" DECIMAL(12,2) NOT NULL,
    "calculationBreakdown" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShippingCalculationSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizationTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalizationTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizationField" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "inputType" TEXT NOT NULL DEFAULT 'TEXT',
    "scope" TEXT NOT NULL DEFAULT 'PER_ORDER',
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "placeholder" TEXT,
    "helperText" TEXT,
    "defaultValue" TEXT,
    "validationRules" JSONB,
    "options" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalizationField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItemPersonalization" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "itemIndex" INTEGER NOT NULL,
    "variantCombination" JSONB,
    "fieldValues" JSONB NOT NULL,
    "sharedValues" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderItemPersonalization_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_department_idx" ON "User"("department");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_userId_key" ON "Customer"("userId");

-- CreateIndex
CREATE INDEX "Customer_email_idx" ON "Customer"("email");

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Address_customerId_idx" ON "Address"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductCategory_slug_key" ON "ProductCategory"("slug");

-- CreateIndex
CREATE INDEX "ProductCategory_slug_idx" ON "ProductCategory"("slug");

-- CreateIndex
CREATE INDEX "ProductCategory_isActive_idx" ON "ProductCategory"("isActive");

-- CreateIndex
CREATE INDEX "ProductCategory_parentId_idx" ON "ProductCategory"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryBanner_categoryId_key" ON "CategoryBanner"("categoryId");

-- CreateIndex
CREATE INDEX "CategoryBanner_isEnabled_idx" ON "CategoryBanner"("isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "ProductBanner_productId_key" ON "ProductBanner"("productId");

-- CreateIndex
CREATE INDEX "ProductBanner_isEnabled_idx" ON "ProductBanner"("isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_slug_idx" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_sku_idx" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- CreateIndex
CREATE INDEX "Product_status_idx" ON "Product"("status");

-- CreateIndex
CREATE INDEX "Product_isActive_idx" ON "Product"("isActive");

-- CreateIndex
CREATE INDEX "Product_personalizationTemplateId_idx" ON "Product"("personalizationTemplateId");

-- CreateIndex
CREATE INDEX "ProductImage_productId_idx" ON "ProductImage"("productId");

-- CreateIndex
CREATE INDEX "ProductImage_isPrimary_idx" ON "ProductImage"("isPrimary");

-- CreateIndex
CREATE INDEX "ProductImage_sortOrder_idx" ON "ProductImage"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_sku_key" ON "InventoryItem"("sku");

-- CreateIndex
CREATE INDEX "InventoryItem_sku_idx" ON "InventoryItem"("sku");

-- CreateIndex
CREATE INDEX "InventoryItem_category_idx" ON "InventoryItem"("category");

-- CreateIndex
CREATE INDEX "StockMovement_inventoryItemId_idx" ON "StockMovement"("inventoryItemId");

-- CreateIndex
CREATE INDEX "StockMovement_type_idx" ON "StockMovement"("type");

-- CreateIndex
CREATE INDEX "StockMovement_createdAt_idx" ON "StockMovement"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReusableOptionGroup_code_key" ON "ReusableOptionGroup"("code");

-- CreateIndex
CREATE INDEX "ReusableOptionGroup_code_idx" ON "ReusableOptionGroup"("code");

-- CreateIndex
CREATE INDEX "ReusableOptionGroup_isActive_idx" ON "ReusableOptionGroup"("isActive");

-- CreateIndex
CREATE INDEX "ProductOptionGroup_productId_idx" ON "ProductOptionGroup"("productId");

-- CreateIndex
CREATE INDEX "ProductOptionGroup_reusableGroupId_idx" ON "ProductOptionGroup"("reusableGroupId");

-- CreateIndex
CREATE INDEX "ProductOptionGroup_sortOrder_idx" ON "ProductOptionGroup"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOptionGroup_productId_code_key" ON "ProductOptionGroup"("productId", "code");

-- CreateIndex
CREATE INDEX "ProductOption_groupId_idx" ON "ProductOption"("groupId");

-- CreateIndex
CREATE INDEX "ProductOption_sortOrder_idx" ON "ProductOption"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOption_groupId_value_key" ON "ProductOption"("groupId", "value");

-- CreateIndex
CREATE INDEX "ProductConfigurationRule_productId_idx" ON "ProductConfigurationRule"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductPricingSource_productId_key" ON "ProductPricingSource"("productId");

-- CreateIndex
CREATE INDEX "ProductPricingSyncLog_pricingSourceId_idx" ON "ProductPricingSyncLog"("pricingSourceId");

-- CreateIndex
CREATE INDEX "ProductPricingSyncLog_createdAt_idx" ON "ProductPricingSyncLog"("createdAt");

-- CreateIndex
CREATE INDEX "PricingMatrix_productId_minQty_maxQty_idx" ON "PricingMatrix"("productId", "minQty", "maxQty");

-- CreateIndex
CREATE INDEX "ProductAdditionalPricing_productId_groupCode_idx" ON "ProductAdditionalPricing"("productId", "groupCode");

-- CreateIndex
CREATE INDEX "ProductAdditionalPricing_productId_minQty_maxQty_idx" ON "ProductAdditionalPricing"("productId", "minQty", "maxQty");

-- CreateIndex
CREATE UNIQUE INDEX "ProductAdditionalPricing_productId_groupCode_optionValue_mi_key" ON "ProductAdditionalPricing"("productId", "groupCode", "optionValue", "minQty", "maxQty");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Order_orderNumber_idx" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Order_customerId_idx" ON "Order"("customerId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_customerStatus_idx" ON "Order"("customerStatus");

-- CreateIndex
CREATE INDEX "Order_paymentStatus_idx" ON "Order"("paymentStatus");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderItem_productId_idx" ON "OrderItem"("productId");

-- CreateIndex
CREATE INDEX "OrderItem_approvedArtworkVersionId_idx" ON "OrderItem"("approvedArtworkVersionId");

-- CreateIndex
CREATE INDEX "OrderItemVariant_orderItemId_idx" ON "OrderItemVariant"("orderItemId");

-- CreateIndex
CREATE INDEX "ArtworkVersion_orderItemId_idx" ON "ArtworkVersion"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "ArtworkVersion_orderItemId_versionNumber_key" ON "ArtworkVersion"("orderItemId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "JobCard_jobNumber_key" ON "JobCard"("jobNumber");

-- CreateIndex
CREATE INDEX "JobCard_jobNumber_idx" ON "JobCard"("jobNumber");

-- CreateIndex
CREATE INDEX "JobCard_orderId_idx" ON "JobCard"("orderId");

-- CreateIndex
CREATE INDEX "JobCard_status_idx" ON "JobCard"("status");

-- CreateIndex
CREATE INDEX "JobCard_currentStation_idx" ON "JobCard"("currentStation");

-- CreateIndex
CREATE INDEX "JobCard_machineId_idx" ON "JobCard"("machineId");

-- CreateIndex
CREATE INDEX "JobCard_operatorId_idx" ON "JobCard"("operatorId");

-- CreateIndex
CREATE UNIQUE INDEX "MachineWorkCenter_code_key" ON "MachineWorkCenter"("code");

-- CreateIndex
CREATE INDEX "JobIssue_jobCardId_idx" ON "JobIssue"("jobCardId");

-- CreateIndex
CREATE INDEX "QCChecklist_orderId_idx" ON "QCChecklist"("orderId");

-- CreateIndex
CREATE INDEX "QCChecklist_jobCardId_idx" ON "QCChecklist"("jobCardId");

-- CreateIndex
CREATE INDEX "QCChecklist_type_idx" ON "QCChecklist"("type");

-- CreateIndex
CREATE INDEX "QCChecklist_outcome_idx" ON "QCChecklist"("outcome");

-- CreateIndex
CREATE UNIQUE INDEX "Package_barcode_key" ON "Package"("barcode");

-- CreateIndex
CREATE INDEX "Package_orderId_idx" ON "Package"("orderId");

-- CreateIndex
CREATE INDEX "Package_packageNumber_idx" ON "Package"("packageNumber");

-- CreateIndex
CREATE INDEX "Package_barcode_idx" ON "Package"("barcode");

-- CreateIndex
CREATE INDEX "Package_shipmentId_idx" ON "Package"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_shipmentNumber_key" ON "Shipment"("shipmentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_awbNumber_key" ON "Shipment"("awbNumber");

-- CreateIndex
CREATE INDEX "Shipment_shipmentNumber_idx" ON "Shipment"("shipmentNumber");

-- CreateIndex
CREATE INDEX "Shipment_awbNumber_idx" ON "Shipment"("awbNumber");

-- CreateIndex
CREATE INDEX "Shipment_status_idx" ON "Shipment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_transactionId_key" ON "Payment"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_razorpayOrderId_key" ON "Payment"("razorpayOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_razorpayPaymentId_key" ON "Payment"("razorpayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_orderId_idx" ON "Payment"("orderId");

-- CreateIndex
CREATE INDEX "Payment_transactionId_idx" ON "Payment"("transactionId");

-- CreateIndex
CREATE INDEX "Payment_razorpayOrderId_idx" ON "Payment"("razorpayOrderId");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Invoice_invoiceNumber_idx" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Invoice_orderId_idx" ON "Invoice"("orderId");

-- CreateIndex
CREATE INDEX "OrderStatusHistory_orderId_idx" ON "OrderStatusHistory"("orderId");

-- CreateIndex
CREATE INDEX "OrderStatusHistory_createdAt_idx" ON "OrderStatusHistory"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "SlaRecord_orderId_idx" ON "SlaRecord"("orderId");

-- CreateIndex
CREATE INDEX "SlaRecord_currentStatus_idx" ON "SlaRecord"("currentStatus");

-- CreateIndex
CREATE INDEX "SlaRecord_isBreached_idx" ON "SlaRecord"("isBreached");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionColumn_key_key" ON "ProductionColumn"("key");

-- CreateIndex
CREATE INDEX "ProductionColumn_sortOrder_idx" ON "ProductionColumn"("sortOrder");

-- CreateIndex
CREATE INDEX "ProductionColumn_isActive_idx" ON "ProductionColumn"("isActive");

-- CreateIndex
CREATE INDEX "OrderAssignment_orderId_idx" ON "OrderAssignment"("orderId");

-- CreateIndex
CREATE INDEX "OrderAssignment_assignedUserId_idx" ON "OrderAssignment"("assignedUserId");

-- CreateIndex
CREATE INDEX "OrderAssignment_taskType_status_idx" ON "OrderAssignment"("taskType", "status");

-- CreateIndex
CREATE INDEX "OperationalNote_orderId_idx" ON "OperationalNote"("orderId");

-- CreateIndex
CREATE INDEX "OperationalNote_authorId_idx" ON "OperationalNote"("authorId");

-- CreateIndex
CREATE INDEX "OperationalNote_createdAt_idx" ON "OperationalNote"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingZone_zoneCode_key" ON "ShippingZone"("zoneCode");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingZone_pincodePrefix_key" ON "ShippingZone"("pincodePrefix");

-- CreateIndex
CREATE INDEX "ShippingZone_zoneCode_idx" ON "ShippingZone"("zoneCode");

-- CreateIndex
CREATE INDEX "ShippingZone_isActive_idx" ON "ShippingZone"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingPincode_pincode_key" ON "ShippingPincode"("pincode");

-- CreateIndex
CREATE INDEX "ShippingPincode_pincode_idx" ON "ShippingPincode"("pincode");

-- CreateIndex
CREATE INDEX "ShippingPincode_city_idx" ON "ShippingPincode"("city");

-- CreateIndex
CREATE INDEX "ShippingPincode_state_idx" ON "ShippingPincode"("state");

-- CreateIndex
CREATE INDEX "ShippingPincode_zoneId_idx" ON "ShippingPincode"("zoneId");

-- CreateIndex
CREATE INDEX "ShippingPincode_isServiceable_idx" ON "ShippingPincode"("isServiceable");

-- CreateIndex
CREATE INDEX "ShippingRateCard_zoneId_idx" ON "ShippingRateCard"("zoneId");

-- CreateIndex
CREATE INDEX "ShippingRateCard_isActive_idx" ON "ShippingRateCard"("isActive");

-- CreateIndex
CREATE INDEX "ShippingWeightSlab_rateCardId_idx" ON "ShippingWeightSlab"("rateCardId");

-- CreateIndex
CREATE INDEX "ShippingWeightSlab_minWeightGrams_maxWeightGrams_idx" ON "ShippingWeightSlab"("minWeightGrams", "maxWeightGrams");

-- CreateIndex
CREATE INDEX "ShippingPackagingProfile_isActive_idx" ON "ShippingPackagingProfile"("isActive");

-- CreateIndex
CREATE INDEX "ShippingPackagingProfile_isDefault_idx" ON "ShippingPackagingProfile"("isDefault");

-- CreateIndex
CREATE INDEX "ShippingCalculationSnapshot_orderId_idx" ON "ShippingCalculationSnapshot"("orderId");

-- CreateIndex
CREATE INDEX "ShippingCalculationSnapshot_destinationPincode_idx" ON "ShippingCalculationSnapshot"("destinationPincode");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalizationTemplate_code_key" ON "PersonalizationTemplate"("code");

-- CreateIndex
CREATE INDEX "PersonalizationTemplate_code_idx" ON "PersonalizationTemplate"("code");

-- CreateIndex
CREATE INDEX "PersonalizationTemplate_isActive_idx" ON "PersonalizationTemplate"("isActive");

-- CreateIndex
CREATE INDEX "PersonalizationField_templateId_idx" ON "PersonalizationField"("templateId");

-- CreateIndex
CREATE INDEX "PersonalizationField_sortOrder_idx" ON "PersonalizationField"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalizationField_templateId_code_key" ON "PersonalizationField"("templateId", "code");

-- CreateIndex
CREATE INDEX "OrderItemPersonalization_orderItemId_idx" ON "OrderItemPersonalization"("orderItemId");

-- CreateIndex
CREATE INDEX "OrderItemPersonalization_orderItemId_itemIndex_idx" ON "OrderItemPersonalization"("orderItemId", "itemIndex");

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Address" ADD CONSTRAINT "Address_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryBanner" ADD CONSTRAINT "CategoryBanner_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductBanner" ADD CONSTRAINT "ProductBanner_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProductCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_personalizationTemplateId_fkey" FOREIGN KEY ("personalizationTemplateId") REFERENCES "PersonalizationTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_packagingProfileId_fkey" FOREIGN KEY ("packagingProfileId") REFERENCES "ShippingPackagingProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOptionGroup" ADD CONSTRAINT "ProductOptionGroup_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOptionGroup" ADD CONSTRAINT "ProductOptionGroup_reusableGroupId_fkey" FOREIGN KEY ("reusableGroupId") REFERENCES "ReusableOptionGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOption" ADD CONSTRAINT "ProductOption_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ProductOptionGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductConfigurationRule" ADD CONSTRAINT "ProductConfigurationRule_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductPricingSource" ADD CONSTRAINT "ProductPricingSource_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductPricingSyncLog" ADD CONSTRAINT "ProductPricingSyncLog_pricingSourceId_fkey" FOREIGN KEY ("pricingSourceId") REFERENCES "ProductPricingSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingMatrix" ADD CONSTRAINT "PricingMatrix_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductAdditionalPricing" ADD CONSTRAINT "ProductAdditionalPricing_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_shippingAddressId_fkey" FOREIGN KEY ("shippingAddressId") REFERENCES "Address"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_billingAddressId_fkey" FOREIGN KEY ("billingAddressId") REFERENCES "Address"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItemVariant" ADD CONSTRAINT "OrderItemVariant_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArtworkVersion" ADD CONSTRAINT "ArtworkVersion_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_approvedArtworkVersionId_fkey" FOREIGN KEY ("approvedArtworkVersionId") REFERENCES "ArtworkVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "MachineWorkCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobIssue" ADD CONSTRAINT "JobIssue_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QCChecklist" ADD CONSTRAINT "QCChecklist_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QCChecklist" ADD CONSTRAINT "QCChecklist_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QCChecklist" ADD CONSTRAINT "QCChecklist_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Package" ADD CONSTRAINT "Package_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Package" ADD CONSTRAINT "Package_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlaRecord" ADD CONSTRAINT "SlaRecord_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAssignment" ADD CONSTRAINT "OrderAssignment_assignedByUserId_fkey" FOREIGN KEY ("assignedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationalNote" ADD CONSTRAINT "OperationalNote_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationalNote" ADD CONSTRAINT "OperationalNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingPincode" ADD CONSTRAINT "ShippingPincode_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ShippingZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingRateCard" ADD CONSTRAINT "ShippingRateCard_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ShippingZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingWeightSlab" ADD CONSTRAINT "ShippingWeightSlab_rateCardId_fkey" FOREIGN KEY ("rateCardId") REFERENCES "ShippingRateCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalizationField" ADD CONSTRAINT "PersonalizationField_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PersonalizationTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItemPersonalization" ADD CONSTRAINT "OrderItemPersonalization_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
