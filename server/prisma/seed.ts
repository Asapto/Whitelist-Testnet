import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { readCatalogue, readOtherCatalogue, catalogueOptionId } from '../src/common/catalogue';
import { tiersFromCatalogue } from '../src/common/delivery-fee';

const prisma = new PrismaClient();
const origin = (process.env.APP_ORIGIN || 'http://localhost:3000').replace(/\/+$/, '');

async function main() {
  const catalogue = readCatalogue();
  const otherCatalogue = readOtherCatalogue();
  const catalogues = [{ menu: catalogue, restaurantIds: ['forbach'] }, { menu: otherCatalogue, restaurantIds: ['merlebach'] }];
  const allIds = catalogues.flatMap(({ menu }) => menu.categories.flatMap((category) => category.items.map((product) => product.id)));
  if (new Set(allIds).size !== allIds.length) throw new Error('Les catalogues des restaurants doivent utiliser des IDs de produit distincts.');
  // Keep the closed restaurant row and its order relations; never recreate or reactivate it.
  await prisma.restaurant.updateMany({ where: { OR: [{ id: 'saint-avold' }, { slug: 'saint-avold' }] }, data: { isActive: false, isOpenForOrders: false, deliveryEnabled: false } });
  for (const sector of catalogue.secteurs.filter((entry) => ['forbach', 'merlebach'].includes(entry.id))) {
    const address = sector.adresse.match(/^(.*),\s*(\d{5})\s+(.+)$/);
    const data = {
      name: sector.restaurant, street: address?.[1] || sector.adresse,
      postalCode: address?.[2] || sector.codes_postaux[0], city: address?.[3] || sector.nom,
      phone: sector.telephone, imageUrl: `${origin}/assets/img/storefront.jpg`, isActive: true,
      deliveryEnabled: sector.modes.includes('livraison'), deliveryPostalCodes: sector.codes_postaux,
      // Fee schedule by order amount (owner's answer of 10 December 2026); no minimum order was given.
      deliveryFeeTiers: tiersFromCatalogue(sector.livraison.paliers),
      deliveryMinimumCents: Math.round(sector.livraison.minimum * 100),
    };
    const restaurant = await prisma.restaurant.upsert({ where: { slug: sector.id }, create: { id: sector.id, slug: sector.id, ...data }, update: data });
    const hours = [1, 2, 3, 4, 5, 6, 7].flatMap((dayOfWeek) => {
      const periods = [sector.horaires.soir];
      if (!sector.horaires.ferme_midi.includes(dayOfWeek % 7)) periods.unshift(sector.horaires.midi);
      return periods.map(([opensAt, closesAt]) => ({ restaurantId: restaurant.id, dayOfWeek, opensAt, closesAt }));
    });
    await prisma.$transaction([
      prisma.openingHours.deleteMany({ where: { restaurantId: restaurant.id } }),
      prisma.openingHours.createMany({ data: hours }),
    ]);
  }
  // Keep old products and historical order snapshots; hide products absent from this catalogue.
  // A retired product also loses its picture link: its file may have left the site with it.
  const activeIds = allIds;
  const categoryIds = new Map<string, string>();
  // A category row is shared by both restaurants: its subtitle is stored only when every catalogue agrees,
  // so the API never serves one restaurant's subtitle (counts, dish names) for the other.
  const subtitles = new Map<string, Set<string>>();
  for (const { menu } of catalogues) for (const category of menu.categories) subtitles.set(category.id, (subtitles.get(category.id) ?? new Set()).add(category.sous_titre));
  for (const { menu, restaurantIds } of catalogues) for (const [categoryIndex, category] of menu.categories.entries()) {
    const data = { name: category.nom, description: subtitles.get(category.id)!.size === 1 ? category.sous_titre : null, sortOrder: categoryIndex };
    const saved = categoryIds.has(category.id) ? { id: categoryIds.get(category.id)! } : await prisma.category.upsert({ where: { slug: category.id }, create: { id: category.id, slug: category.id, ...data }, update: data });
    categoryIds.set(category.id, saved.id);
    for (const [productIndex, product] of category.items.entries()) {
      const productData = {
        categoryId: saved.id, name: product.nom, description: product.desc,
        ingredients: product.desc.split(',').map((part) => part.trim()),
        // A restaurant-validated allergen list may be supplied explicitly in menu.json.
        allergens: product.allergens || [], basePriceCents: Math.round(product.prix * 100),
        minimumPriceCents: product.prix_min_cents ?? null,
        priceFormats: product.prix_formats?.map((format) => ({ name: format.nom, priceCents: Math.round(format.prix * 100) })) ?? Prisma.DbNull,
        menuNumber: product.numero ?? null, halalOnMenu: product.halal_carte ?? null,
        // No photo of its own: no image at all, never another dish's picture.
        imageUrl: product.image ? `${origin}/${product.image.replace(/^\//, '')}` : null,
        isFeatured: !!product.populaire, isAvailable: true, sortOrder: productIndex,
        restaurantIds,
      };
      const savedProduct = await prisma.product.upsert({ where: { slug: product.id }, create: { id: product.id, slug: product.id, ...productData }, update: productData });
      // Deterministic IDs; existing order lines keep a snapshot of their choices.
      await prisma.$transaction(async (tx) => {
        await tx.optionGroup.deleteMany({ where: { productId: savedProduct.id } });
        for (const [groupIndex, key] of (product.options ?? category.options ?? []).entries()) {
          const option = menu.options[key];
          const groupId = catalogueOptionId(savedProduct.id, key);
          await tx.optionGroup.create({ data: {
            id: groupId, productId: savedProduct.id, name: option.label, kind: option.kind, isRequired: option.isRequired,
            minChoices: option.minChoices, maxChoices: option.maxChoices, sortOrder: groupIndex,
            choices: { create: option.choix.map((choice, index) => ({
              id: catalogueOptionId(savedProduct.id, key, choice.id), name: choice.nom, priceDeltaCents: choice.priceDeltaCents,
              isDefault: choice.isDefault, formatKey: choice.formatKey ?? null,
              priceDeltaByFormat: choice.priceDeltaByFormat ?? Prisma.DbNull, sortOrder: index,
            })) },
          } });
        }
      });
    }
  }
  await prisma.product.updateMany({ where: { id: { notIn: activeIds } }, data: { isAvailable: false, imageUrl: null } });
  console.log(`Catalogues synchronisés : ${catalogue.secteurs.length} restaurants, ${activeIds.length} produits (${catalogue.categories.reduce((total, category) => total + category.items.length, 0)} Forbach). Aucun compte de test créé.`);
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
