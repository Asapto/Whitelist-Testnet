import SwiftUI
import SwiftData
import Observation

func euros(_ cents: Int) -> String {
    let f = NumberFormatter()
    f.numberStyle = .currency
    f.locale = Locale(identifier: "fr_FR")
    f.currencyCode = "EUR"
    return f.string(from: NSNumber(value: Double(cents) / 100)) ?? "\(cents / 100) €"
}
func euros(_ cents: Double) -> String {
    guard let value = Int(exactly: cents), value >= 0 else { return "Tarif indisponible" }
    return euros(value)
}

func errorMessage(_ error: Error) -> String {
    if let error = error as? CatalogPricingError { return error.localizedDescription }
    if let e = error as? APIError {
        switch e {
        case .noBaseURL: return "Aucun serveur n'est configuré."
        case .http(let status, let message):
            if status == 503 { return "Le paiement en ligne n'est pas encore disponible. Réessayez plus tard." }
            return message ?? "Erreur serveur (\(status))."
        default: return "Une erreur est survenue."
        }
    }
    return "Connexion impossible. Vérifiez votre réseau."
}

struct CartChoice: Codable, Hashable {
    var choiceId: String
    var groupName: String
    var name: String
    var priceDeltaCents: Int
}

@Model
final class CartItem {
    var id: UUID
    var restaurantId: String
    var productId: String
    var productName: String
    var imageUrl: String?
    var basePriceCents: Int
    var choicesData: Data
    var quantity: Int
    var createdAt: Date

    init(restaurantId: String, productId: String, productName: String, imageUrl: String?, basePriceCents: Int, choices: [CartChoice], quantity: Int) {
        id = UUID()
        self.restaurantId = restaurantId
        self.productId = productId
        self.productName = productName
        self.imageUrl = imageUrl
        self.basePriceCents = basePriceCents
        choicesData = (try? JSONEncoder().encode(choices)) ?? Data()
        self.quantity = quantity
        createdAt = Date()
    }
    var decodedChoices: [CartChoice]? { try? JSONDecoder().decode([CartChoice].self, from: choicesData) }
    var choices: [CartChoice] { decodedChoices ?? [] }
    /// Choices store effective deltas after validation against the current catalogue.
    var unitPriceCents: Int { basePriceCents + choices.reduce(0) { $0 + $1.priceDeltaCents } }
    var lineTotalCents: Int { unitPriceCents * quantity }

    func apply(_ quote: ProductQuote, product: ProductDto) throws {
        let data = try JSONEncoder().encode(quote.choices)
        if productName != product.name { productName = product.name }
        if imageUrl != product.imageUrl { imageUrl = product.imageUrl }
        if basePriceCents != quote.basePriceCents { basePriceCents = quote.basePriceCents }
        if choices != quote.choices { choicesData = data }
    }
}

struct CartReviewState: Equatable {
    let id: UUID
    let restaurantId: String
    let productId: String
    let quantity: Int
    let basePriceCents: Int
    let choices: [CartChoice]

    init(_ item: CartItem) {
        id = item.id
        restaurantId = item.restaurantId
        productId = item.productId
        quantity = item.quantity
        basePriceCents = item.basePriceCents
        choices = item.choices
    }
}

@Observable
@MainActor
final class AppModel {
    static let shared = AppModel()
    var menu: [CategoryDto] = []
    var restaurants: [RestaurantDto] = []
    var settings: CatalogSettings?
    var user: UserDto?
    var favoriteIds: Set<String> = []
    var loading = false
    var error: String?
    var catalogIsCurrent = false
    private(set) var activeRestaurantId = ""
    private(set) var catalogues: [String: [CategoryDto]] = [:]
    var cartValidationErrors: [UUID: String] = [:]
    var cartValidationFailure: String?
    @ObservationIgnored private var cartContext: ModelContext?
    @ObservationIgnored private var catalogueRequestId = UUID()
    @ObservationIgnored private var validatedCartRevisions: [UUID: CartReviewState] = [:]

    var products: [ProductDto] { menu.flatMap { $0.products } }
    var featured: [ProductDto] { products.filter { $0.isFeatured } }
    var isLoggedIn: Bool { user != nil }

    /// Clear the visible catalogue synchronously, before AppStorage changes the displayed restaurant.
    func selectRestaurant(_ restaurantId: String) {
        guard activeRestaurantId != restaurantId else { return }
        activeRestaurantId = restaurantId
        catalogueRequestId = UUID()
        menu = []
        catalogIsCurrent = false
        error = nil
    }

    func hasCurrentCatalogue(for restaurantId: String) -> Bool {
        !restaurantId.isEmpty && activeRestaurantId == restaurantId && catalogIsCurrent
    }

    /// A response for another restaurant can never replace the visible menu.
    @discardableResult
    func acceptCatalogue(_ categories: [CategoryDto], restaurantId: String) -> Bool {
        guard restaurantId == activeRestaurantId, !restaurantId.isEmpty else { return false }
        catalogues[restaurantId] = categories
        validatedCartRevisions = validatedCartRevisions.filter { $0.value.restaurantId != restaurantId }
        menu = categories
        catalogIsCurrent = true
        return true
    }

    func load(restaurantId: String? = nil, context: ModelContext? = nil) async {
        if let context { cartContext = context }
        let target = restaurantId ?? activeRestaurantId
        selectRestaurant(target)
        let requestId = UUID()
        catalogueRequestId = requestId
        loading = true
        catalogIsCurrent = false
        menu = []
        catalogues.removeValue(forKey: target)
        validatedCartRevisions = [:]
        error = nil
        do {
            let loadedRestaurants = try await APIClient.shared.restaurants().items
            guard catalogueRequestId == requestId, !Task.isCancelled else { return }
            restaurants = loadedRestaurants.filter { ["forbach", "merlebach"].contains($0.id) && $0.isActive != false }
            if !target.isEmpty && restaurants.contains(where: { $0.id == target }) {
                let categories = try await APIClient.shared.menu(restaurantId: target).categories
                guard catalogueRequestId == requestId, !Task.isCancelled else { return }
                acceptCatalogue(categories, restaurantId: target)
            }
            // Restore every saved restaurant cart using its own API catalogue.
            if let cartContext {
                let items = try cartContext.fetch(FetchDescriptor<CartItem>())
                let activeIds = Set(restaurants.map(\.id))
                let otherRestaurants = Set(items.map(\.restaurantId)).intersection(activeIds).subtracting([target])
                catalogues = catalogues.filter { activeIds.contains($0.key) }
                for id in otherRestaurants {
                    guard catalogueRequestId == requestId, !Task.isCancelled else { return }
                    do {
                        let categories = try await APIClient.shared.menu(restaurantId: id).categories
                        guard catalogueRequestId == requestId, !Task.isCancelled else { return }
                        catalogues[id] = categories
                    } catch {
                        guard catalogueRequestId == requestId, !Task.isCancelled else { return }
                        catalogues.removeValue(forKey: id)
                    }
                }
                revalidateCart(context: cartContext)
            }
        } catch {
            guard catalogueRequestId == requestId, !Task.isCancelled else { return }
            self.error = errorMessage(error)
            if cartContext != nil { cartValidationFailure = "Impossible de vérifier le panier enregistré. Réessayez." }
        }
        guard catalogueRequestId == requestId, !Task.isCancelled else { return }
        loading = false
        settings = try? await APIClient.shared.settings()
        await refreshUser()
    }

    func isCartItemValidated(_ item: CartItem) -> Bool {
        if item.restaurantId == activeRestaurantId && !catalogIsCurrent { return false }
        return cartValidationFailure == nil && catalogues[item.restaurantId] != nil
            && cartValidationErrors[item.id] == nil && validatedCartRevisions[item.id] == CartReviewState(item)
    }

    /// Validate every stored restaurant cart after catalogue load; stale snapshots are never trusted.
    func revalidateCart(context: ModelContext) {
        var issues: [UUID: String] = [:]
        var revisions: [UUID: CartReviewState] = [:]
        cartValidationFailure = nil
        do {
            let items = try context.fetch(FetchDescriptor<CartItem>())
            for item in items {
                do {
                    guard (1...20).contains(item.quantity), let storedChoices = item.decodedChoices else {
                        throw CatalogPricingError.invalidCart
                    }
                    guard let catalogue = catalogues[item.restaurantId] else { throw CatalogPricingError.wrongRestaurant }
                    guard let product = catalogue.flatMap(\.products).first(where: { $0.id == item.productId }) else {
                        throw CatalogPricingError.unavailable
                    }
                    let quote = try CatalogPricing.quote(product: product, choiceIDs: storedChoices.map(\.choiceId))
                    try item.apply(quote, product: product)
                    revisions[item.id] = CartReviewState(item)
                } catch { issues[item.id] = errorMessage(error) }
            }
            try context.save()
        } catch {
            cartValidationFailure = "Impossible de vérifier le panier enregistré. Réessayez."
        }
        cartValidationErrors = issues
        validatedCartRevisions = revisions
    }

    /// Checkout must obtain a fresh catalogue even when the cart was validated on restoration.
    func refreshCartForCheckout(context: ModelContext, restaurantId: String) async throws {
        guard restaurantId == activeRestaurantId, !restaurantId.isEmpty else { throw CatalogPricingError.wrongRestaurant }
        let requestId = UUID()
        catalogueRequestId = requestId
        loading = false
        catalogIsCurrent = false
        catalogues.removeValue(forKey: restaurantId)
        let categories = try await APIClient.shared.menu(restaurantId: restaurantId).categories
        guard catalogueRequestId == requestId, !Task.isCancelled,
              acceptCatalogue(categories, restaurantId: restaurantId) else { throw CatalogPricingError.wrongRestaurant }
        revalidateCart(context: context)
        guard cartValidationFailure == nil else { throw CatalogPricingError.invalidCart }
    }

    func refreshUser() async {
        guard APIClient.shared.authToken != nil else { user = nil; return }
        do {
            user = try await APIClient.shared.me().user
            favoriteIds = Set(try await APIClient.shared.favorites().productIds)
        } catch let APIError.http(status, _) where status == 401 {
            APIClient.shared.authToken = nil
            user = nil
        } catch {}
    }

    func logout(context: ModelContext) {
        APIClient.shared.authToken = nil
        user = nil
        favoriteIds = []
        try? context.delete(model: CartItem.self)
    }

    func toggleFavorite(_ id: String) async {
        guard isLoggedIn else { return }
        let was = favoriteIds.contains(id)
        if was { favoriteIds.remove(id) } else { favoriteIds.insert(id) }
        do {
            if was { _ = try await APIClient.shared.delFav(productId: id) } else { _ = try await APIClient.shared.addFav(productId: id) }
        } catch {
            if was { favoriteIds.insert(id) } else { favoriteIds.remove(id) }
        }
    }
}
