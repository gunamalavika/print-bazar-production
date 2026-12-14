-- Print Bazaar 2.0 — Catalogue Option Images, How-To-Order Config & Watch-and-Buy (Additive / Idempotent)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'WatchAndBuyPlatform') THEN
    CREATE TYPE "WatchAndBuyPlatform" AS ENUM ('YOUTUBE', 'INSTAGRAM');
  END IF;
END $$;

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "howToOrderConfig" JSONB;

ALTER TABLE "ReusableOptionGroup"
  ADD COLUMN IF NOT EXISTS "displayImageConfig" JSONB;

ALTER TABLE "ProductOption"
  ADD COLUMN IF NOT EXISTS "imageAltText" TEXT,
  ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;

CREATE TABLE IF NOT EXISTS "WatchAndBuyVideo" (
    "id" TEXT NOT NULL,
    "platform" "WatchAndBuyPlatform" NOT NULL,
    "videoUrl" TEXT NOT NULL,
    "embedUrl" TEXT,
    "externalId" TEXT,
    "title" TEXT,
    "thumbnailUrl" TEXT,
    "productId" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WatchAndBuyVideo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WatchAndBuyVideo_isActive_displayOrder_idx" ON "WatchAndBuyVideo"("isActive", "displayOrder");
CREATE INDEX IF NOT EXISTS "WatchAndBuyVideo_productId_idx" ON "WatchAndBuyVideo"("productId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'WatchAndBuyVideo_productId_fkey'
  ) THEN
    ALTER TABLE "WatchAndBuyVideo"
      ADD CONSTRAINT "WatchAndBuyVideo_productId_fkey"
      FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
