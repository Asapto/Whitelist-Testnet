import XCTest
import SwiftData
@testable import OcadreIos

/// Synthetic fixtures verify pricing rules; the application menu is supplied by the API.
@MainActor
final class CatalogPricingTests: XCTestCase {
    private func choice(_ id: String, delta: Double = 0, format: String? = nil,
                        prices: [String: Int]? = nil) -> OptionChoiceDto {
        OptionChoiceDto(id: id, name: id, priceDeltaCents: delta, isDefault: false, sortOrder: 0,
                        formatKey: format, priceDeltaByFormat: prices)
    }

    private func group(_ id: String, minimum: Double = 0, maximum: Double = 1,
                       kind: String? = nil, choices: [OptionChoiceDto]) -> OptionGroupDto {
        OptionGroupDto(id: id, name: id, isRequired: minimum > 0, minChoices: minimum, maxChoices: maximum,
                       sortOrder: 0, choices: choices, kind: kind)
    }

    private func product(base: Double = 1_000, groups: [OptionGroupDto] = []) -> ProductDto {
        ProductDto(id: "fixture", categoryId: "fixture", name: "Fixture", description: "",
                   ingredients: [], allergens: [], basePriceCents: base, imageUrl: nil,
                   isFeatured: false, isAvailable: true, sortOrder: 0, optionGroups: groups)
    }

    private var formats: OptionGroupDto {
        group("format", minimum: 1, kind: "format", choices: [
            choice("small", format: "29"), choice("large", delta: 500, format: "40"),
            choice("rectangle", delta: 1_000, format: "40x60")
        ])
    }

    func testFormatMapReplacesFixedDeltaAndRepricesWhenFormatChanges() throws {
        let supplement = group("extra", choices: [choice("meat", delta: 999, prices: ["29": 200, "40": 400, "40x60": 600])])
        let dish = product(groups: [formats, supplement])
        XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: ["small", "meat"]).unitPriceCents, 1_200)
        let large = try CatalogPricing.quote(product: dish, choiceIDs: ["large", "meat"])
        XCTAssertEqual(large.unitPriceCents, 1_900)
        XCTAssertEqual(large.choices.first(where: { $0.choiceId == "meat" })?.priceDeltaCents, 400)
        XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: ["rectangle", "meat"]).unitPriceCents, 2_600)
    }

    func testMissingFormatAndMissingMapKeyNeverFallBackToFixedPrice() throws {
        let supplement = choice("extra", delta: 200, prices: ["29": 200])
        XCTAssertThrowsError(try CatalogPricing.effectiveChoicePrice(supplement, selectedFormat: nil))
        XCTAssertThrowsError(try CatalogPricing.effectiveChoicePrice(supplement, selectedFormat: "40"))
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(groups: [formats]), choiceIDs: ["small", "large"]))
    }

    func testSauceIsRequiredOneCheeseIncludedAndSecondCheeseCostsFifty() throws {
        let dish = product(base: 980, groups: [
            group("shape", minimum: 1, choices: [choice("shape-one")]),
            group("sauce", minimum: 1, choices: [choice("simple", delta: 100), choice("premium", delta: 500)]),
            group("cheese-included", minimum: 1, choices: [choice("first-mozzarella")]),
            group("second-cheese", choices: [choice("second-mozzarella", delta: 50)])
        ])
        XCTAssertEqual(CatalogPricing.minimumQuote(product: dish)?.unitPriceCents, 1_080)
        XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: ["shape-one", "simple", "first-mozzarella"]).unitPriceCents, 1_080)
        XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: ["shape-one", "premium", "first-mozzarella", "second-mozzarella"]).unitPriceCents, 1_530)
        XCTAssertThrowsError(try CatalogPricing.quote(product: dish, choiceIDs: ["shape-one", "first-mozzarella"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: dish, choiceIDs: ["shape-one", "simple"]))
    }

    /// Owner's answer b20 (10 December 2026): the Nutella pizza comes in three sizes in both restaurants.
    func testNutellaThreeSizesAndOneToThreeIncludedFruits() throws {
        let dish = product(base: 1_100, groups: [
            group("format", minimum: 1, kind: "format", choices: [
                choice("2-4-personnes", format: "2-4"), choice("4-8-personnes", delta: 900, format: "4-8"),
                choice("8-12-personnes", delta: 1_900, format: "8-12")
            ]),
            group("fruits", minimum: 1, maximum: 3, choices: [choice("banana"), choice("pear"), choice("pineapple")])
        ])
        for (size, cents) in [("2-4-personnes", 1_100), ("4-8-personnes", 2_000), ("8-12-personnes", 3_000)] {
            XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: [size, "pineapple"]).unitPriceCents, cents)
            XCTAssertEqual(try CatalogPricing.quote(product: dish, choiceIDs: [size, "banana", "pear", "pineapple"]).unitPriceCents, cents)
            XCTAssertThrowsError(try CatalogPricing.quote(product: dish, choiceIDs: [size]))
        }
        XCTAssertEqual(CatalogPricing.minimumQuote(product: dish)?.unitPriceCents, 1_100)
        // A cart saved with the former two-size choices is refused, never priced.
        for old in ["normale", "maxi"] {
            XCTAssertThrowsError(try CatalogPricing.quote(product: dish, choiceIDs: [old, "banana"])) { error in
                guard case CatalogPricingError.unknownChoice = error else { return XCTFail("unknownChoice expected") }
            }
        }
    }

    func testOnlyCatalogueCalzoneAndExactlyFourSpecialIngredientsAreAccepted() throws {
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(groups: [formats]), choiceIDs: ["small", "calzone"]))
        let eligible = product(groups: [formats, group("preparation", choices: [choice("calzone", delta: 100)])])
        XCTAssertEqual(try CatalogPricing.quote(product: eligible, choiceIDs: ["small", "calzone"]).unitPriceCents, 1_100)
        let special = product(groups: [group("ingredients", minimum: 4, maximum: 4, choices: [choice("a"), choice("b"), choice("c"), choice("d"), choice("e")])])
        XCTAssertNoThrow(try CatalogPricing.quote(product: special, choiceIDs: ["a", "b", "c", "d"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["a", "b", "c"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["a", "b", "c", "d", "e"]))
    }

    /// Pizza n° 29 Spéciale (réponse du propriétaire du 10 décembre 2026) : une base obligatoire sans supplément,
    /// zéro à trois ingrédients inclus, suppléments payants par format au-delà.
    func testSpecialNeedsOneFreeBaseAllowsUpToThreeIncludedIngredientsAndChargesBeyond() throws {
        let special = product(base: 1_050, groups: [
            formats,
            group("base", minimum: 1, choices: [choice("tomato"), choice("cream")]),
            group("included", minimum: 0, maximum: 3, choices: [choice("a"), choice("b"), choice("c"), choice("d")]),
            group("extras", minimum: 0, maximum: 2, choices: [
                choice("olives", delta: 100, prices: ["29": 100, "40": 200, "40x60": 300]),
                choice("salmon", delta: 300, prices: ["29": 300, "40": 600, "40x60": 900])
            ])
        ])
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["small", "cream"]).unitPriceCents, 1_050)
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["small", "tomato", "a", "b", "c"]).unitPriceCents, 1_050)
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["rectangle", "cream", "a", "b", "c", "olives", "salmon"]).unitPriceCents, 3_250)
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["small", "cream", "a", "b", "c", "d"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["small", "a"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["small", "tomato", "cream"]))
    }

    /// Tant qu’une place d’ingrédient inclus est libre, le même ingrédient ne peut pas être facturé en supplément
    /// (cas écrit le 10 décembre 2026 après vérification, non exécuté hors Xcode).
    func testSpecialRefusesPaidSupplementWhileAnIncludedSlotIsFree() throws {
        func named(_ id: String, _ name: String, delta: Double = 0, prices: [String: Int]? = nil) -> OptionChoiceDto {
            OptionChoiceDto(id: id, name: name, priceDeltaCents: delta, isDefault: false, sortOrder: 0, formatKey: nil, priceDeltaByFormat: prices)
        }
        let special = product(base: 1_050, groups: [
            formats,
            group("included", minimum: 0, maximum: 3, choices: [named("i-ham", "Jambon"), named("i-olives", "Olives"), named("i-merguez", "Merguez"), named("i-egg", "Œuf")]),
            group("extras", minimum: 0, maximum: 3, choices: [
                named("x-olives", "Olives", delta: 100, prices: ["29": 100, "40": 200, "40x60": 300]),
                named("x-merguez", "Merguez", delta: 200), named("x-snails", "Escargots", delta: 300)
            ])
        ])
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["small", "x-olives"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: special, choiceIDs: ["large", "i-ham", "i-egg", "x-merguez"]))
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["small", "i-ham", "i-merguez", "i-egg", "x-olives"]).unitPriceCents, 1_150)
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["small", "x-snails"]).unitPriceCents, 1_350)
        XCTAssertEqual(try CatalogPricing.quote(product: special, choiceIDs: ["small", "i-olives", "x-olives"]).unitPriceCents, 1_150)
    }

    func testInvalidPricesDuplicateAndUnknownChoicesAreRejected() throws {
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(base: 10.5), choiceIDs: []))
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(base: -.infinity), choiceIDs: []))
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(groups: [formats]), choiceIDs: ["small", "small"]))
        XCTAssertThrowsError(try CatalogPricing.quote(product: product(groups: [formats]), choiceIDs: ["removed"]))
        let oldAPI = product(groups: [group("legacy", choices: [choice("legacy-choice", delta: 50)])])
        let decoded = try JSONDecoder().decode(ProductDto.self, from: JSONEncoder().encode(oldAPI))
        XCTAssertNil(decoded.optionGroups.first?.kind)
        XCTAssertEqual(try CatalogPricing.quote(product: decoded, choiceIDs: ["legacy-choice"]).unitPriceCents, 1_050)
    }

    func testUpToFiftyDistinctChoicesPerLineAreSupported() throws {
        let choices = (1...51).map { choice("choice-\($0)") }
        let dish = product(groups: [group("extras", maximum: 51, choices: choices)])
        XCTAssertNoThrow(try CatalogPricing.quote(product: dish, choiceIDs: Array(choices.prefix(50)).map(\.id)))
        XCTAssertThrowsError(try CatalogPricing.quote(product: dish, choiceIDs: choices.map(\.id)))
    }

    func testStoredCartsAreRepricedAndRemovedChoicesOrProductsBlockCheckout() throws {
        let configuration = ModelConfiguration(isStoredInMemoryOnly: true)
        let container = try ModelContainer(for: CartItem.self, configurations: configuration)
        let context = ModelContext(container)
        let dish = product(groups: [formats, group("extra", choices: [choice("extra-meat", prices: ["29": 200, "40": 400])])])
        let current = CartItem(restaurantId: "one", productId: dish.id, productName: "Old name", imageUrl: nil,
                               basePriceCents: 1, choices: [
                                CartChoice(choiceId: "large", groupName: "Old", name: "Old", priceDeltaCents: 0),
                                CartChoice(choiceId: "extra-meat", groupName: "Old", name: "Old", priceDeltaCents: 1)
                               ], quantity: 2)
        let unknown = CartItem(restaurantId: "two", productId: dish.id, productName: "Old", imageUrl: nil,
                               basePriceCents: 1, choices: [CartChoice(choiceId: "removed", groupName: "Old", name: "Old", priceDeltaCents: 1)], quantity: 1)
        let removed = CartItem(restaurantId: "two", productId: "retired", productName: "Removed", imageUrl: nil,
                               basePriceCents: 1, choices: [], quantity: 1)
        let corrupted = CartItem(restaurantId: "two", productId: dish.id, productName: "Corrupted", imageUrl: nil,
                                 basePriceCents: 1, choices: [], quantity: 1)
        corrupted.choicesData = Data([0])
        context.insert(current); context.insert(unknown); context.insert(removed); context.insert(corrupted)
        let model = AppModel()
        let categories = [CategoryDto(id: "fixture", slug: "fixture", name: "Fixture", description: nil, sortOrder: 0, products: [dish])]
        XCTAssertFalse(model.isCartItemValidated(current))
        model.selectRestaurant("two")
        XCTAssertTrue(model.acceptCatalogue(categories, restaurantId: "two"))
        model.selectRestaurant("one")
        XCTAssertTrue(model.acceptCatalogue(categories, restaurantId: "one"))
        model.revalidateCart(context: context)
        XCTAssertEqual(current.unitPriceCents, 1_900)
        XCTAssertEqual(current.lineTotalCents, 3_800)
        XCTAssertTrue(model.isCartItemValidated(current))
        XCTAssertFalse(model.isCartItemValidated(unknown))
        XCTAssertFalse(model.isCartItemValidated(removed))
        XCTAssertFalse(model.isCartItemValidated(corrupted))
        XCTAssertNotNil(model.cartValidationErrors[unknown.id])
        XCTAssertNotNil(model.cartValidationErrors[removed.id])
    }

    func testRestaurantChangeClearsMenuRejectsLateResponsesAndValidatesEachCartSeparately() throws {
        let configuration = ModelConfiguration(isStoredInMemoryOnly: true)
        let container = try ModelContainer(for: CartItem.self, configurations: configuration)
        let context = ModelContext(container)
        var forbachDish = product(base: 1_000)
        forbachDish.id = "forbach--fixture"
        let otherDish = product(base: 700)
        let forbachMenu = [CategoryDto(id: "forbach", slug: "forbach", name: "Forbach", description: nil, sortOrder: 0, products: [forbachDish])]
        let otherMenu = [CategoryDto(id: "other", slug: "other", name: "Other", description: nil, sortOrder: 0, products: [otherDish])]
        let forbachLine = CartItem(restaurantId: "forbach", productId: forbachDish.id, productName: "Forbach", imageUrl: nil, basePriceCents: 1, choices: [], quantity: 1)
        let otherLine = CartItem(restaurantId: "other", productId: otherDish.id, productName: "Other", imageUrl: nil, basePriceCents: 1, choices: [], quantity: 1)
        let crossRestaurantLine = CartItem(restaurantId: "other", productId: forbachDish.id, productName: "Wrong restaurant", imageUrl: nil, basePriceCents: 1, choices: [], quantity: 1)
        let legacyForbachLine = CartItem(restaurantId: "forbach", productId: otherDish.id, productName: "Old Forbach menu", imageUrl: nil, basePriceCents: 1, choices: [], quantity: 1)
        for line in [forbachLine, otherLine, crossRestaurantLine, legacyForbachLine] { context.insert(line) }
        let model = AppModel()
        model.selectRestaurant("forbach")
        XCTAssertTrue(model.acceptCatalogue(forbachMenu, restaurantId: "forbach"))
        model.selectRestaurant("other")
        XCTAssertTrue(model.menu.isEmpty)
        XCTAssertFalse(model.hasCurrentCatalogue(for: "other"))
        XCTAssertFalse(model.acceptCatalogue(forbachMenu, restaurantId: "forbach"))
        XCTAssertTrue(model.menu.isEmpty)
        XCTAssertTrue(model.acceptCatalogue(otherMenu, restaurantId: "other"))
        model.revalidateCart(context: context)
        XCTAssertEqual(model.products.map(\.id), [otherDish.id])
        XCTAssertTrue(model.isCartItemValidated(forbachLine))
        XCTAssertTrue(model.isCartItemValidated(otherLine))
        XCTAssertEqual(forbachLine.unitPriceCents, 1_000)
        XCTAssertEqual(otherLine.unitPriceCents, 700)
        XCTAssertFalse(model.isCartItemValidated(crossRestaurantLine))
        XCTAssertFalse(model.isCartItemValidated(legacyForbachLine))
        model.selectRestaurant("forbach")
        XCTAssertTrue(model.menu.isEmpty)
        XCTAssertFalse(model.isCartItemValidated(forbachLine))
        XCTAssertFalse(model.acceptCatalogue(otherMenu, restaurantId: "other"))
        XCTAssertTrue(model.acceptCatalogue(forbachMenu, restaurantId: "forbach"))
    }

    func testBundledPhotosDoNotCollideForSameSlugAcrossCatalogues() {
        XCTAssertEqual(ProductPhotos.asset(for: "forbach--reine", url: nil), "Dish_forbach__reine")
        XCTAssertEqual(ProductPhotos.asset(for: "freyming--reine", url: nil), "Dish_freyming__reine")
        XCTAssertEqual(ProductPhotos.asset(for: nil, url: "https://example.test/assets/img/plats/forbach/reine.jpg"), "Dish_forbach__reine")
        XCTAssertEqual(ProductPhotos.asset(for: nil, url: "assets/img/plats/freyming/reine.jpg"), "Dish_freyming__reine")
        XCTAssertNil(ProductPhotos.asset(for: nil, url: "assets/img/plats/reine.jpg"))
        // The Sucuk (n° 27) has its own picture in both restaurants since the owner sent it on 10 December 2026;
        // the retired Carbo keeps none, and an unknown dish must not borrow one.
        XCTAssertEqual(ProductPhotos.asset(for: "freyming--sucuk", url: nil), "Dish_freyming__sucuk")
        XCTAssertEqual(ProductPhotos.asset(for: "forbach--sucuk", url: nil), "Dish_forbach__sucuk")
        XCTAssertNil(ProductPhotos.asset(for: "forbach--carbo", url: nil))
        XCTAssertNil(ProductPhotos.asset(for: "freyming--plat-inconnu", url: nil))
        XCTAssertEqual(ProductPhotos.asset(for: "freyming--mousse-chocolat", url: nil), "Dish_freyming__mousse_chocolat")
        XCTAssertEqual(Theme.imageName(for: nil, productId: "freyming--lambrusco"), "Dish_freyming__lambrusco")
        XCTAssertEqual(Theme.imageName(for: nil, productId: "freyming--flamm-carbo"), "Dish_freyming__flamm_carbo")
        XCTAssertEqual(Theme.imageName(for: nil, productId: "freyming--salade-parisienne"), "Dish_freyming__salade_parisienne")
        XCTAssertNil(Theme.imageName(for: nil, productId: "freyming--plat-inconnu"))
        XCTAssertNil(ProductPhotos.asset(for: nil, url: "assets/img/plats/other/reine.jpg"))
    }

    /// Owner's schedule of 10 December 2026, as the API sends it; inclusive lower bounds, amount before fee.
    func testDeliveryFeeFollowsTiersWithInclusiveLowerBounds() {
        let tiers = [(0, 500), (2_500, 400), (3_000, 300), (3_500, 200), (4_000, 0)]
            .map { DeliveryFeeTierDto(fromCents: Double($0.0), feeCents: Double($0.1)) }
        for (amount, fee) in [(0, 500), (2_499, 500), (2_500, 400), (2_999, 400), (3_000, 300), (3_499, 300),
                              (3_500, 200), (3_999, 200), (4_000, 0), (12_000, 0)] {
            XCTAssertEqual(DeliveryFee.cents(tiers: tiers, amountCents: amount), fee, "\(amount)")
        }
        XCTAssertEqual(DeliveryFee.schedule(tiers).count, 5)
        XCTAssertTrue(DeliveryFee.schedule(tiers)[0].hasSuffix("pour moins de \(euros(2_500)) de commande"))
        XCTAssertTrue(DeliveryFee.schedule(tiers)[4].hasPrefix("offerte à partir de"))
        // An unusable schedule never yields a guessed fee.
        XCTAssertNil(DeliveryFee.cents(tiers: [], amountCents: 1_000))
        XCTAssertNil(DeliveryFee.cents(tiers: [DeliveryFeeTierDto(fromCents: 100, feeCents: 500)], amountCents: 1_000))
        XCTAssertNil(DeliveryFee.cents(tiers: [tiers[0], tiers[2], tiers[1]], amountCents: 1_000))
        XCTAssertNil(DeliveryFee.cents(tiers: tiers, amountCents: -1))
        XCTAssertTrue(DeliveryFee.schedule([]).isEmpty)
    }

    func testExternalOrderingLinksPointToTheExistingServiceOfEachRestaurant() {
        XCTAssertEqual(ExternalOrdering.url(restaurantId: "forbach")?.absoluteString, "https://ocadre.com/pizzeria-forbach-ocadre/")
        XCTAssertEqual(ExternalOrdering.url(restaurantId: "merlebach")?.absoluteString, "https://ocadre.com/pizzeria-merlebach-ocadre/")
        XCTAssertNil(ExternalOrdering.url(restaurantId: "saint-avold"))
        XCTAssertEqual(ExternalOrdering.label, "Commander sur ocadre.com")
    }
}
