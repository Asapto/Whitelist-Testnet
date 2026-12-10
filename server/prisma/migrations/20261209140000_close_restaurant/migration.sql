-- Retain historical orders and their restaurant relation while hiding the closed location.
ALTER TABLE "restaurants" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
UPDATE "restaurants"
SET "isActive" = false, "isOpenForOrders" = false, "deliveryEnabled" = false
WHERE "id" = 'saint-avold' OR "slug" = 'saint-avold';
