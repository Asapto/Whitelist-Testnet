import Foundation

/// A quote always comes from the current API catalogue, including persisted cart choices.
struct ProductQuote {
    let basePriceCents: Int
    let choices: [CartChoice]
    let unitPriceCents: Int
}

enum CatalogPricingError: LocalizedError {
    case unavailable
    case invalidCatalogue
    case unknownChoice
    case choiceCount(String, Int, Int)
    case missingFormat
    case unavailableFormat(String)
    case includedFirst(String, String)
    case invalidCart
    case wrongRestaurant

    var errorDescription: String? {
        switch self {
        case .unavailable: return "Ce plat n’est plus disponible. Retirez-le du panier."
        case .invalidCatalogue: return "Le tarif de ce plat est indisponible. Actualisez la carte."
        case .unknownChoice: return "Les options de ce plat ont changé. Vérifiez sa composition."
        case .choiceCount(let group, let minimum, let maximum):
            if minimum == maximum { return "\(group) : choisissez \(minimum) option\(minimum > 1 ? "s" : "")." }
            return "\(group) : choisissez entre \(minimum) et \(maximum) options."
        case .missingFormat: return "Choisissez un format pour calculer les suppléments."
        case .unavailableFormat(let choice): return "\(choice) n’est pas disponible dans ce format."
        case .includedFirst(let choice, let group):
            return "\(choice) fait partie des ingrédients inclus encore disponibles : choisissez-le dans « \(group) » avant de prendre un supplément."
        case .invalidCart: return "Vérifiez les quantités et les options du panier."
        case .wrongRestaurant: return "Le restaurant a changé. Rechargez sa carte avant de commander."
        }
    }
}

enum CatalogPricing {
    static func cents(_ value: Double) throws -> Int {
        guard let cents = Int(exactly: value), cents >= 0 else { throw CatalogPricingError.invalidCatalogue }
        return cents
    }

    /// A format map replaces the fixed delta. A missing key never falls back to it.
    static func effectiveChoicePrice(_ choice: OptionChoiceDto, selectedFormat: String?) throws -> Int {
        if let prices = choice.priceDeltaByFormat {
            guard let format = selectedFormat, !format.isEmpty else { throw CatalogPricingError.missingFormat }
            guard let price = prices[format], price >= 0 else { throw CatalogPricingError.unavailableFormat(choice.name) }
            return price
        }
        return try cents(choice.priceDeltaCents)
    }

    static func selectedFormat(in product: ProductDto, choiceIDs: Set<String>) -> String? {
        let formats = product.optionGroups.filter { ($0.kind ?? "standard") == "format" }
            .flatMap(\.choices).filter { choiceIDs.contains($0.id) }
        guard formats.count == 1, let key = formats.first?.formatKey, !key.isEmpty else { return nil }
        return key
    }

    private static func bounds(_ group: OptionGroupDto) throws -> (minimum: Int, maximum: Int) {
        guard let minimum = Int(exactly: group.minChoices), let maximum = Int(exactly: group.maxChoices),
              minimum >= 0, maximum >= minimum, maximum <= group.choices.count,
              ["standard", "format"].contains(group.kind ?? "standard") else { throw CatalogPricingError.invalidCatalogue }
        if group.kind == "format" {
            guard group.isRequired, minimum == 1, maximum == 1,
                  group.choices.allSatisfy({ !($0.formatKey ?? "").isEmpty }),
                  Set(group.choices.compactMap(\.formatKey)).count == group.choices.count else {
                throw CatalogPricingError.invalidCatalogue
            }
        }
        return (max(minimum, group.isRequired ? 1 : 0), maximum)
    }

    /// A multi-choice group, capped below its list, whose choices are all free: « jusqu’à N ingrédients inclus ».
    static func isIncludedGroup(_ group: OptionGroupDto) -> Bool {
        (group.kind ?? "standard") == "standard" && group.maxChoices > 1 && Int(exactly: group.maxChoices).map { $0 < group.choices.count } == true
            && group.choices.allSatisfy { $0.priceDeltaCents == 0 && $0.priceDeltaByFormat == nil }
    }

    private static func normalized(_ name: String) -> String {
        name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(with: Locale(identifier: "fr"))
    }

    static func quote(product: ProductDto, choiceIDs: [String]) throws -> ProductQuote {
        guard product.isAvailable else { throw CatalogPricingError.unavailable }
        let selected = Set(choiceIDs)
        guard choiceIDs.count <= 50, selected.count == choiceIDs.count else { throw CatalogPricingError.invalidCart }
        let catalogueChoices = product.optionGroups.flatMap(\.choices)
        let allowedIDs = Set(catalogueChoices.map(\.id))
        guard allowedIDs.count == catalogueChoices.count,
              Set(product.optionGroups.map(\.id)).count == product.optionGroups.count,
              product.optionGroups.filter({ $0.kind == "format" }).count <= 1 else { throw CatalogPricingError.invalidCatalogue }
        guard selected.isSubset(of: allowedIDs) else { throw CatalogPricingError.unknownChoice }
        let format = selectedFormat(in: product, choiceIDs: selected)
        var choices: [CartChoice] = []
        let base = try cents(product.basePriceCents)
        var unit = base
        for group in product.optionGroups {
            let bounds = try bounds(group)
            let chosen = group.choices.filter { selected.contains($0.id) }
            guard chosen.count >= bounds.minimum && chosen.count <= bounds.maximum else {
                throw CatalogPricingError.choiceCount(group.name, bounds.minimum, bounds.maximum)
            }
            for choice in chosen {
                let delta = try effectiveChoicePrice(choice, selectedFormat: format)
                let sum = unit.addingReportingOverflow(delta)
                guard !sum.overflow else { throw CatalogPricingError.invalidCatalogue }
                unit = sum.partialValue
                choices.append(CartChoice(choiceId: choice.id, groupName: group.name, name: choice.name, priceDeltaCents: delta))
            }
        }
        // « Jusqu’à N inclus, au-delà en supplément » : same rule as the server (product-options.ts). While a free
        // included slot is left, the same ingredient may not be charged in another group.
        for included in product.optionGroups where isIncludedGroup(included) {
            let taken = included.choices.filter { selected.contains($0.id) }.count
            guard let maximum = Int(exactly: included.maxChoices), taken < maximum else { continue }
            let free = Set(included.choices.filter { !selected.contains($0.id) }.map { normalized($0.name) })
            if let charged = choices.first(where: { $0.groupName != included.name && $0.priceDeltaCents > 0 && free.contains(normalized($0.name)) }) {
                throw CatalogPricingError.includedFirst(charged.name, included.name)
            }
        }
        guard !unit.multipliedReportingOverflow(by: 20).overflow else { throw CatalogPricingError.invalidCatalogue }
        return ProductQuote(basePriceCents: base, choices: choices, unitPriceCents: unit)
    }

    /// Includes required sauces and choices; no recipe or menu price is embedded in Swift.
    static func minimumQuote(product: ProductDto) -> ProductQuote? {
        let formats = product.optionGroups.filter { $0.kind == "format" }.flatMap(\.choices)
        let candidates: [OptionChoiceDto?] = formats.isEmpty ? [nil] : formats.map { Optional($0) }
        return candidates.compactMap { formatChoice -> ProductQuote? in
            var selected = formatChoice.map { [$0.id] } ?? []
            do {
                for group in product.optionGroups where group.kind != "format" {
                    let limits = try bounds(group)
                    let priced = group.choices.compactMap { choice -> (id: String, price: Int)? in
                        guard let price = try? effectiveChoicePrice(choice, selectedFormat: formatChoice?.formatKey) else { return nil }
                        return (id: choice.id, price: price)
                    }.sorted { $0.price < $1.price }
                    guard priced.count >= limits.minimum else { return nil }
                    selected.append(contentsOf: priced.prefix(limits.minimum).map(\.id))
                }
                return try quote(product: product, choiceIDs: selected)
            } catch { return nil }
        }.min { $0.unitPriceCents < $1.unitPriceCents }
    }

    static func priceLabel(for product: ProductDto) -> String {
        guard let minimum = minimumQuote(product: product) else { return "Tarif indisponible" }
        let variable = product.optionGroups.flatMap(\.choices).contains {
            $0.priceDeltaCents > 0 || $0.priceDeltaByFormat?.values.contains(where: { $0 > 0 }) == true
        }
        return (variable ? "Dès " : "") + euros(minimum.unitPriceCents)
    }
}

/// Delivery fee by order amount (owner's answers of 10 December 2026). The tier is read on the subtotal of the dishes,
/// options and supplements included, before any fee, with inclusive lower bounds: the same rule as the server
/// (server/src/common/delivery-fee.ts) and the website (web/assets/js/order.js). The schedule itself comes from the API.
enum DeliveryFee {
    /// A schedule is usable when it is non-empty, starts at 0 and has strictly increasing bounds; otherwise no fee is guessed.
    static func isValid(_ tiers: [DeliveryFeeTierDto]) -> Bool {
        guard let first = tiers.first, first.fromCents == 0 else { return false }
        return tiers.allSatisfy { $0.fromCents >= 0 && $0.feeCents >= 0 }
            && zip(tiers, tiers.dropFirst()).allSatisfy { $0.fromCents < $1.fromCents }
    }

    static func cents(tiers: [DeliveryFeeTierDto], amountCents: Int) -> Int? {
        guard isValid(tiers), amountCents >= 0 else { return nil }
        var fee = tiers[0].feeCents
        for tier in tiers where Double(amountCents) >= tier.fromCents { fee = tier.feeCents }
        return Int(fee)
    }

    /// The full schedule in plain words, one line per tier.
    static func schedule(_ tiers: [DeliveryFeeTierDto]) -> [String] {
        guard isValid(tiers) else { return [] }
        return tiers.enumerated().map { index, tier in
            let fee = tier.feeCents > 0 ? euros(tier.feeCents) : "offerte"
            if index + 1 < tiers.count {
                let next = euros(tiers[index + 1].fromCents)
                return index == 0 ? "\(fee) pour moins de \(next) de commande" : "\(fee) de \(euros(tier.fromCents)) à moins de \(next)"
            }
            return "\(fee) à partir de \(euros(tier.fromCents)) de commande"
        }
    }
}

/// The existing ordering service on ocadre.com (owner, 10 December 2026: « la commande en ligne est toujours en service »,
/// « oui ajoute le bouton »). Shown wherever the app says orders are not open here. The cart is not transferred.
/// Addresses are those of web/assets/data/menu.json (secteurs[].espace_client), checked by Scripts/verify-catalogue.cjs.
enum ExternalOrdering {
    static let label = "Commander sur ocadre.com"
    static let note = "Ouvre le site de commande actuel d’O’Cadre (ocadre.com). Le panier préparé ici n’y est pas transféré."
    static let links: [String: String] = [
        "forbach": "https://ocadre.com/pizzeria-forbach-ocadre/",
        "merlebach": "https://ocadre.com/pizzeria-merlebach-ocadre/",
    ]

    static func url(restaurantId: String) -> URL? { links[restaurantId].flatMap(URL.init(string:)) }
}
