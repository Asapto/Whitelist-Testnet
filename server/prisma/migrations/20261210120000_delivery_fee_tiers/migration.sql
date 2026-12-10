-- Frais de livraison par paliers (réponse du propriétaire du 10 décembre 2026) : le restaurant ne porte plus un
-- montant unique et un seuil de gratuité, mais un barème [{ fromCents, feeCents }] lu sur le sous-total des plats.
-- La migration ne change aucun montant : chaque ligne garde, sous forme de barème, les frais et le seuil qu'elle
-- avait. C'est le seed qui enregistre le nouveau barème et retire le minimum de travail.
-- Mise en production : lancer « npm run db:seed » juste après « prisma migrate deploy » (voir server/README.md),
-- sinon l'API renvoie encore l'ancien barème et l'ancien minimum.
ALTER TABLE "restaurants" ADD COLUMN "deliveryFeeTiers" JSONB;
UPDATE "restaurants" SET "deliveryFeeTiers" = CASE
  WHEN "freeDeliveryFromCents" > 0 AND "deliveryFeeCents" > 0 THEN jsonb_build_array(
    jsonb_build_object('fromCents', 0, 'feeCents', "deliveryFeeCents"),
    jsonb_build_object('fromCents', "freeDeliveryFromCents", 'feeCents', 0))
  ELSE jsonb_build_array(jsonb_build_object('fromCents', 0, 'feeCents', "deliveryFeeCents"))
END;
ALTER TABLE "restaurants" ALTER COLUMN "deliveryFeeTiers" SET NOT NULL;
ALTER TABLE "restaurants" DROP COLUMN "deliveryFeeCents", DROP COLUMN "freeDeliveryFromCents";
ALTER TABLE "restaurants" ALTER COLUMN "deliveryMinimumCents" SET DEFAULT 0;
