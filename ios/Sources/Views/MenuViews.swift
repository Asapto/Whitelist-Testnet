import SwiftUI
import SwiftData

struct RestaurantPickerView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    var onPick: (() -> Void)? = nil

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                WhitelistHero()
                Text("Votre restaurant.")
                    .font(Theme.heading(.largeTitle)).textCase(.uppercase).tracking(-1.2)
                    .foregroundStyle(Theme.cream).padding(.top, 12)
                Text("Choisissez votre adresse O'Cadre pour découvrir la carte et les créneaux.")
                    .foregroundStyle(Theme.onDarkMuted)
                Label("Livraison : rayon indicatif de 15 km autour de Forbach et Freyming. À confirmer auprès du restaurant pour votre adresse.", systemImage: "info.circle")
                    .font(.caption).foregroundStyle(Theme.onDarkMuted)
                    .fixedSize(horizontal: false, vertical: true)
                StateView(loading: model.loading && model.restaurants.isEmpty, error: model.restaurants.isEmpty ? model.error : nil, onDark: true) { await model.load() }
                ForEach(model.restaurants, id: \.id) { r in
                    Button {
                        model.selectRestaurant(r.id)
                        restaurantId = r.id
                        onPick?()
                    } label: { card(r) }
                    .buttonStyle(.plain)
                    .sensoryFeedback(.selection, trigger: restaurantId)
                }
            }
            .padding()
        }
        .background(Theme.sol.ignoresSafeArea())
    }

    private func card(_ r: RestaurantDto) -> some View {
        HStack(spacing: 14) {
            SquareImage(url: r.imageUrl, fallback: "WhitelistRestaurant").frame(width: 84)
            VStack(alignment: .leading, spacing: 4) {
                Text(r.name).font(.headline).foregroundStyle(Theme.charcoal)
                Text("\(r.street), \(r.postalCode) \(r.city)").font(.subheadline).foregroundStyle(.secondary)
                Text(r.phone).font(.subheadline).foregroundStyle(.secondary)
                Text(r.isOpenNow ? "Ouvert" : "Fermé · ouvre \(r.nextOpeningLabel ?? "bientôt")")
                    .font(.caption.bold())
                    .foregroundStyle(r.isOpenNow ? Color(red: 0.12, green: 0.39, blue: 0.22) : Theme.tomato)
            }
            Spacer()
            Image(systemName: restaurantId == r.id ? "checkmark.circle.fill" : "chevron.right")
                .foregroundStyle(Theme.red)
        }
        .padding()
        .background(RoundedRectangle(cornerRadius: Theme.radius).fill(Theme.paper))
        .overlay(RoundedRectangle(cornerRadius: Theme.radius).strokeBorder(Theme.line, lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}

struct MenuView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    @Namespace private var ns
    @State private var path: [String] = []

    var body: some View {
        NavigationStack(path: $path) { content }
    }

    private var content: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if let r = model.restaurants.first(where: { $0.id == restaurantId }) {
                    Label("\(r.name) · \(r.isOpenNow ? "Ouvert" : "Fermé")", systemImage: "mappin.and.ellipse")
                        .font(.subheadline).foregroundStyle(Theme.onDarkMuted)
                }
                WhitelistHero(compact: true)
                Text("Visuels d’illustration. Les compositions et boissons au choix peuvent varier.")
                    .font(.caption).foregroundStyle(Theme.onDarkMuted)
                if model.settings?.tarifsValides == false {
                    Label("Tarifs indicatifs, en attente de validation par le restaurant.", systemImage: "info.circle")
                        .font(.subheadline).foregroundStyle(Theme.onDarkMuted)
                }
                if model.settings?.ordersEnabled == false {
                    Text("Les commandes en ligne ne sont pas encore ouvertes.")
                        .font(.subheadline).foregroundStyle(Theme.accent)
                    if let link = ExternalOrdering.url(restaurantId: restaurantId) {
                        Link(ExternalOrdering.label, destination: link).font(.subheadline.bold()).foregroundStyle(Theme.accent)
                        Text(ExternalOrdering.note).font(.caption).foregroundStyle(Theme.onDarkMuted)
                    }
                }
                StateView(loading: model.loading && model.menu.isEmpty, error: model.menu.isEmpty ? model.error : nil, onDark: true) { await model.load() }
                if !model.featured.isEmpty {
                    Text("À l'honneur").font(Theme.heading(.title)).textCase(.uppercase).tracking(-0.7)
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 14) {
                            ForEach(model.featured, id: \.id) { p in
                                NavigationLink(value: p.id) { ProductCard(product: p, size: 240) }
                                    .buttonStyle(.plain)
                                    .matchedTransitionSource(id: p.id, in: ns)
                            }
                        }
                    }
                }
                ForEach(model.menu, id: \.id) { c in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(c.name).font(Theme.heading(.title2)).textCase(.uppercase).tracking(-0.5)
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 12) {
                                ForEach(c.products, id: \.id) { p in
                                    NavigationLink(value: p.id) { ProductCard(product: p, size: 150) }
                                        .buttonStyle(.plain)
                                        .matchedTransitionSource(id: p.id, in: ns)
                                }
                            }
                        }
                    }
                }
            }
            .padding()
            .padding(.bottom, 60)
        }
        .foregroundStyle(Theme.cream)
        .background(Theme.sol.ignoresSafeArea())
        .navigationTitle("LA CARTE")
        .refreshable { await model.load(restaurantId: restaurantId) }
        .navigationDestination(for: String.self) { id in
            if let p = model.products.first(where: { $0.id == id }) {
                ProductDetailView(product: p).navigationTransition(.zoom(sourceID: id, in: ns))
            }
        }
    }
}

struct ProductCard: View {
    @Environment(AppModel.self) private var model
    let product: ProductDto
    let size: CGFloat
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            SquareImage(url: product.imageUrl, productId: product.id)
                .frame(width: size, height: size)
                .overlay(alignment: .topTrailing) {
                    if model.isLoggedIn {
                        Button { Task { await model.toggleFavorite(product.id) } } label: {
                            Image(systemName: model.favoriteIds.contains(product.id) ? "heart.fill" : "heart")
                                .foregroundStyle(Theme.tomato)
                                .padding(10).background(RoundedRectangle(cornerRadius: Theme.smallRadius).fill(Theme.paper))
                        }
                        .padding(6)
                        .accessibilityLabel(model.favoriteIds.contains(product.id) ? "Retirer des favoris" : "Ajouter aux favoris")
                        .sensoryFeedback(.selection, trigger: model.favoriteIds.contains(product.id))
                    }
                }
            Text(product.name).font(.headline).foregroundStyle(Theme.charcoal).lineLimit(2)
                .padding(.horizontal, 12)
            Text(CatalogPricing.priceLabel(for: product)).font(.subheadline.bold()).foregroundStyle(Theme.tomato)
                .padding(.horizontal, 12).padding(.bottom, 14)
        }
        .frame(width: size)
        .background(Theme.paper, in: RoundedRectangle(cornerRadius: Theme.radius))
        .overlay(RoundedRectangle(cornerRadius: Theme.radius).strokeBorder(Theme.line, lineWidth: 1))
        .accessibilityElement(children: .contain)
        .accessibilityLabel("\(product.name), \(CatalogPricing.priceLabel(for: product))")
    }
}

struct FavoritesView: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let favs = model.products.filter { model.favoriteIds.contains($0.id) }
        Group {
            if !model.isLoggedIn {
                ContentUnavailableView {
                    Label("Connectez-vous", systemImage: "heart").foregroundStyle(Theme.cream)
                } description: {
                    Text("Connectez-vous depuis l'onglet Profil pour retrouver vos favoris.").foregroundStyle(Theme.onDarkMuted)
                }
            } else if favs.isEmpty {
                ContentUnavailableView {
                    Label("Aucun favori", systemImage: "heart").foregroundStyle(Theme.cream)
                } description: {
                    Text("Touchez le cœur d'un produit pour l'ajouter ici.").foregroundStyle(Theme.onDarkMuted)
                }
            } else {
                ScrollView {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 150))], spacing: 16) {
                        ForEach(favs, id: \.id) { p in
                            NavigationLink { ProductDetailView(product: p) } label: { ProductCard(product: p, size: 160) }.buttonStyle(.plain)
                        }
                    }.padding()
                }
            }
        }
        .background(Theme.sol.ignoresSafeArea())
        .navigationTitle("FAVORIS")
        .refreshable { await model.refreshUser() }
    }
}

struct ProductDetailView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    let product: ProductDto
    var cartItem: CartItem? = nil
    @State private var selected: Set<String> = []
    @State private var quantity = 1
    @State private var added = 0
    @State private var saveError: String?

    private var format: String? { CatalogPricing.selectedFormat(in: product, choiceIDs: selected) }
    private var quote: ProductQuote? { try? CatalogPricing.quote(product: product, choiceIDs: Array(selected)) }
    private var choiceError: String? {
        do { _ = try CatalogPricing.quote(product: product, choiceIDs: Array(selected)); return nil }
        catch { return errorMessage(error) }
    }
    private var buttonLabel: String {
        guard let quote else { return "Compléter les options" }
        return (cartItem == nil ? "Ajouter au panier — " : "Mettre à jour — ") + euros(quote.unitPriceCents * quantity)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                SquareImage(url: product.imageUrl, productId: product.id).frame(maxWidth: 320).frame(maxWidth: .infinity)
                HStack {
                    Text(product.name).font(Theme.heading(.largeTitle)).textCase(.uppercase).tracking(-1)
                    Spacer()
                    if model.isLoggedIn {
                        Button { Task { await model.toggleFavorite(product.id) } } label: {
                            Image(systemName: model.favoriteIds.contains(product.id) ? "heart.fill" : "heart").font(.title2)
                        }
                        .accessibilityLabel("Favori")
                        .sensoryFeedback(.selection, trigger: model.favoriteIds.contains(product.id))
                    }
                }
                Text(product.description).foregroundStyle(.secondary)
                Text("Prix de base : \(euros(product.basePriceCents))").font(.subheadline.bold())
                if let formats = product.priceFormats, !formats.isEmpty {
                    Text(formats.map { "\($0.name) : \(euros($0.priceCents))" }.joined(separator: " · "))
                        .font(.caption).foregroundStyle(.secondary)
                }
                Text("Ingrédients : " + product.ingredients.joined(separator: ", ")).font(.subheadline)
                if !product.allergens.isEmpty {
                    Text("Allergènes : " + product.allergens.map { $0.replacingOccurrences(of: "_", with: " ") }.joined(separator: ", "))
                        .font(.caption).padding(12)
                        .background(RoundedRectangle(cornerRadius: Theme.smallRadius).fill(Theme.line))
                }
                ForEach(product.optionGroups, id: \.id) { g in groupView(g) }
                Stepper("Quantité : \(quantity)", value: $quantity, in: 1...20)
                Button(action: add) {
                    Text(buttonLabel)
                }
                .buttonStyle(WhitelistPrimaryButton())
                .disabled(!model.hasCurrentCatalogue(for: restaurantId) || quote == nil)
                .sensoryFeedback(.success, trigger: added)
                if let choiceError {
                    Text(choiceError)
                        .font(.caption).foregroundStyle(Theme.redInk)
                }
                if let saveError { Text(saveError).font(.caption).foregroundStyle(Theme.redInk) }
            }
            .padding()
        }
        .foregroundStyle(Theme.ink)
        .background(Theme.paper.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            if selected.isEmpty {
                if let cartItem {
                    let allowed = Set(product.optionGroups.flatMap(\.choices).map(\.id))
                    selected = Set(cartItem.choices.map(\.choiceId)).intersection(allowed)
                    quantity = min(20, max(1, cartItem.quantity))
                } else {
                    selected = Set(product.optionGroups.flatMap(\.choices).filter(\.isDefault).map(\.id))
                }
            }
        }
    }

    private func groupView(_ g: OptionGroupDto) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(g.name).font(.headline)
            if let minimum = Int(exactly: g.minChoices), let maximum = Int(exactly: g.maxChoices) {
                let requiredMinimum = max(minimum, g.isRequired ? 1 : 0)
                Text(requiredMinimum == maximum ? "\(requiredMinimum) choix requis" : "\(requiredMinimum) à \(maximum) choix")
                    .font(.caption).foregroundStyle(.secondary)
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(g.choices, id: \.id) { c in
                        let on = selected.contains(c.id)
                        Button { toggle(c, in: g) } label: {
                            Text(choiceLabel(c))
                                .font(.subheadline)
                                .padding(.horizontal, 12).padding(.vertical, 8)
                                .foregroundStyle(on ? .white : Theme.charcoal)
                                .background(RoundedRectangle(cornerRadius: Theme.smallRadius).fill(on ? Theme.tomato : Theme.paper))
                                .overlay(RoundedRectangle(cornerRadius: Theme.smallRadius).strokeBorder(on ? Theme.redInk : Theme.line, lineWidth: 1))
                        }
                        .accessibilityAddTraits(on ? .isSelected : [])
                    }
                }
            }
        }
        .sensoryFeedback(.selection, trigger: selected)
    }

    private func toggle(_ c: OptionChoiceDto, in g: OptionGroupDto) {
        guard let maximum = Int(exactly: g.maxChoices), maximum > 0 else { return }
        let ids = Set(g.choices.map { $0.id })
        withAnimation(reduceMotion ? nil : .snappy) {
            if g.maxChoices <= 1 {
                if selected.contains(c.id) && !g.isRequired { selected.remove(c.id); return }
                selected.subtract(ids); selected.insert(c.id)
            } else if selected.contains(c.id) {
                selected.remove(c.id)
            } else if selected.intersection(ids).count < maximum {
                selected.insert(c.id)
            }
        }
    }

    private func add() {
        guard model.hasCurrentCatalogue(for: restaurantId),
              let current = model.products.first(where: { $0.id == product.id }) else { return }
        do {
            let quote = try CatalogPricing.quote(product: current, choiceIDs: Array(selected))
            if let cartItem {
                guard cartItem.restaurantId == restaurantId else { throw CatalogPricingError.invalidCart }
                try cartItem.apply(quote, product: current)
                cartItem.quantity = quantity
            } else {
                context.insert(CartItem(restaurantId: restaurantId, productId: current.id, productName: current.name,
                                        imageUrl: current.imageUrl, basePriceCents: quote.basePriceCents,
                                        choices: quote.choices, quantity: quantity))
            }
            try context.save()
            model.revalidateCart(context: context)
            added += 1
            dismiss()
        } catch { saveError = errorMessage(error) }
    }

    private func choiceLabel(_ choice: OptionChoiceDto) -> String {
        guard let delta = try? CatalogPricing.effectiveChoicePrice(choice, selectedFormat: format) else {
            return choice.name + (format == nil ? " · choisir un format" : " · indisponible")
        }
        return choice.name + (delta > 0 ? " +\(euros(delta))" : "")
    }
}
