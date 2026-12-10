ALTER TABLE "option_groups" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE "option_choices" ADD COLUMN "formatKey" TEXT;
ALTER TABLE "option_choices" ADD COLUMN "priceDeltaByFormat" JSONB;
ALTER TABLE "products" ADD COLUMN "minimumPriceCents" INTEGER;
ALTER TABLE "products" ADD COLUMN "priceFormats" JSONB;
ALTER TABLE "products" ADD COLUMN "menuNumber" INTEGER;
ALTER TABLE "products" ADD COLUMN "halalOnMenu" BOOLEAN;
