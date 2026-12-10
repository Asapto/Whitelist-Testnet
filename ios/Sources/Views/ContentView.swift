import SwiftUI
import SwiftData

struct ContentView: View {
    @Environment(\.modelContext) private var context
    @State private var model = AppModel.shared
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    @Query private var cart: [CartItem]
    @State private var showCart = false
    @State private var unavailableRestaurant = false

    var body: some View {
        Group {
            if restaurantId.isEmpty {
                RestaurantPickerView()
            } else {
                TabView {
                    MenuView()
                        .tabItem { Label("Carte", systemImage: "menucard") }
                    NavigationStack { FavoritesView() }
                        .tabItem { Label("Favoris", systemImage: "heart") }
                    NavigationStack { OrdersView() }
                        .tabItem { Label("Commandes", systemImage: "receipt") }
                    NavigationStack { ProfileView() }
                        .tabItem { Label("Profil", systemImage: "person") }
                }
                .id(restaurantId)
                .overlay(alignment: .bottomTrailing) {
                    if cart.contains(where: { $0.restaurantId == restaurantId }) { cartButton }
                }
                .sheet(isPresented: $showCart) { NavigationStack { CartView() } }
            }
        }
        .environment(model)
        .task(id: restaurantId) {
            guard restaurantId.isEmpty || ["forbach", "merlebach"].contains(restaurantId) else {
                model.selectRestaurant("")
                showCart = false
                restaurantId = ""
                unavailableRestaurant = true
                return
            }
            await model.load(restaurantId: restaurantId, context: context)
            if !restaurantId.isEmpty, !model.restaurants.isEmpty,
               !model.restaurants.contains(where: { $0.id == restaurantId }) {
                restaurantId = ""
                showCart = false
                unavailableRestaurant = true
            }
        }
        .alert("Restaurant indisponible", isPresented: $unavailableRestaurant) {
            Button("Choisir mon restaurant", role: .cancel) { }
        } message: {
            Text("Choisissez Forbach ou Freyming. Le panier de l’ancien restaurant n’a pas été transféré.")
        }
    }

    private var cartButton: some View {
        let currentCart = cart.filter { $0.restaurantId == restaurantId }
        let count = currentCart.reduce(0) { $0 + min(20, max(0, $1.quantity)) }
        let validated = model.hasCurrentCatalogue(for: restaurantId) && currentCart.allSatisfy { model.isCartItemValidated($0) }
        let total = validated ? currentCart.reduce(0) { $0 + $1.lineTotalCents } : 0
        return Button { showCart = true } label: {
            HStack(spacing: 8) {
                Image(systemName: "bag.fill")
                Text(validated ? "\(count) · \(euros(total))" : "\(count) · Vérifier le panier").font(.headline)
            }
            .foregroundStyle(.white)
            .padding(.horizontal, 16).padding(.vertical, 12)
            .background(RoundedRectangle(cornerRadius: Theme.smallRadius).fill(Theme.red))
        }
        .padding(.trailing, 16).padding(.bottom, 64)
        .accessibilityLabel(validated ? "Panier : \(count) articles, \(euros(total))" : "Panier : \(count) articles, à vérifier")
        .sensoryFeedback(.impact(weight: .light), trigger: count)
    }
}

struct SquareImage: View {
    let url: String?
    var productId: String? = nil
    var fallback = "WhitelistPizza"

    var body: some View {
        Theme.paper
            .aspectRatio(1, contentMode: .fit)
            .overlay {
                if let name = Theme.imageName(for: url, productId: productId) {
                    Image(name).resizable().scaledToFill()
                } else if productId != nil && (url ?? "").isEmpty {
                    // A dish without a photo of its own: neutral frame, never another dish's picture.
                    CadreMark().frame(width: 38, height: 38)
                } else {
                    AsyncImage(url: AppConfig.imageURL(url)) { phase in
                        if let image = phase.image {
                            image.resizable().scaledToFill()
                        } else {
                            Image(fallback).resizable().scaledToFill()
                        }
                    }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: Theme.radius))
            .accessibilityHidden(true)
    }
}

struct StateView: View {
    let loading: Bool
    let error: String?
    var onDark = false
    let retry: () async -> Void
    var body: some View {
        if loading {
            ProgressView("Chargement…").frame(maxWidth: .infinity, minHeight: 200)
                .foregroundStyle(onDark ? Theme.cream : Theme.ink)
                .tint(onDark ? Theme.accent : Theme.redInk)
        } else if let error {
            ContentUnavailableView {
                Label("Connexion indisponible", systemImage: "wifi.exclamationmark")
                    .foregroundStyle(onDark ? Theme.cream : Theme.ink)
            } description: { Text(error).foregroundStyle(onDark ? Theme.onDarkMuted : Theme.muted) } actions: {
                Button("Réessayer") { Task { await retry() } }.buttonStyle(.borderedProminent)
                    .tint(Theme.redInk)
            }
        }
    }
}
