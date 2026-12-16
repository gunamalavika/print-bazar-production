CREATE TABLE "public"."ProductBadge" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "backgroundColor" TEXT NOT NULL DEFAULT '#F4C41C',
    "textColor" TEXT NOT NULL DEFAULT '#000000',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductBadge_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "public"."Product"
ADD COLUMN "badgeId" TEXT;

CREATE INDEX "ProductBadge_isActive_idx"
ON "public"."ProductBadge"("isActive");

CREATE INDEX "Product_badgeId_idx"
ON "public"."Product"("badgeId");

ALTER TABLE "public"."Product"
ADD CONSTRAINT "Product_badgeId_fkey"
FOREIGN KEY ("badgeId")
REFERENCES "public"."ProductBadge"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
