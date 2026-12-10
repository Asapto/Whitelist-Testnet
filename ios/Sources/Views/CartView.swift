import SwiftUI
import SwiftData
import CryptoKit

struct CartView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    @AppStorage("ocadre.pendingOrderFingerprint") private var pendingOrderFingerprint = ""
    @AppStorage("ocadre.pendingOrderRequestId") private var pendingOrderRequestId = ""
    @Query(sort: \CartItem.createdAt) private var storedCart: [CartItem]
    @State private var mode = "PICKUP"
    @State private var dayOffset = 0
    @State private var slots: [SlotDto] = []
    @State private var slotsLoading = false
    @State private var slotStart: String?
    @State private var addresses: [AddressDto] = []
    @State private var addressId: String?
    @State private var phone = ""
    @State private var note = ""
    @State private var submitting = false
    @State private var error: String?
    @State private var createdOrder: OrderDto?
    @State private var showAuth = false
    @State private var showAddAddress = false
    @FocusState private var focus: Int?

    private var restaurant: RestaurantDto? { model.restaurants.first { $0.id == restaurantId } }
    private var cart: [CartItem] { storedCart.filter { $0.restaurantId == restaurantId } }
    private var validatedItems: [CartItem] { cart.filter { model.isCartItemValidated($0) } }
    private var cartIsValidated: Bool { model.hasCurrentCatalogue(for: restaurantId) && cart.allSatisfy { model.isCartItemValidated($0) } }
    private var subtotal: Int { validatedItems.reduce(0) { $0 + $1.basePriceCents * $1.quantity } }
    private var supplements: Int { validatedItems.reduce(0) { $0 + ($1.unitPriceCents - $1.basePriceCents) * $1.quantity } }
    private var minimumDelivery: Int { Int(restaurant?.minimumDeliveryCents ?? 0) }
    private var feeTiers: [DeliveryFeeTierDto] { restaurant?.deliveryFeeTiers ?? [] }
    /// Fee read on the subtotal of the dishes, options and supplements included, before any fee (same rule as the server).
    private var tieredFee: Int? { DeliveryFee.cents(tiers: feeTiers, amountCents: subtotal + supplements) }
    private var deliveryMinimumReached: Bool { mode != "DELIVERY" || subtotal + supplements >= minimumDelivery }
    private var deliveryAddressAvailable: Bool {
        guard mode == "DELIVERY" else { return true }
        guard let address = addresses.first(where: { $0.id == addressId }), let restaurant else { return false }
        return restaurant.deliveryPostalCodes.contains(address.postalCode)
    }
    private var fee: Int {
        guard mode == "DELIVERY" else { return 0 }
        return tieredFee ?? 0
    }
    private var total: Int { subtotal + supplements + fee }

    var body: some View {
        Form {
            if cart.isEmpty {
                ContentUnavailableView("Panier vide", systemImage: "bag", description: Text("Ajoutez des produits depuis la carte."))
            }
            Section("Votre commande") {
                ForEach(cart) { item in
                    VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 12) {
                        SquareImage(url: item.imageUrl, productId: item.productId).frame(width: 56)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.productName).font(.headline)
                            if !item.choices.isEmpty {
                                Text(item.choices.map { $0.name }.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary)
                            }
                            Stepper(model.isCartItemValidated(item) ? "×\(item.quantity) · \(euros(item.lineTotalCents))" : "Quantité : \(item.quantity)", value: Binding(get: { item.quantity }, set: { item.quantity = $0; model.revalidateCart(context: context) }), in: 1...20)
                                .font(.subheadline)
                        }
                    }
                    if let issue = model.cartValidationErrors[item.id] {
                        Text(issue).font(.caption).foregroundStyle(Theme.redInk)
                    }
                    if let product = model.products.first(where: { $0.id == item.productId }), product.isAvailable {
                        NavigationLink("Modifier le format et les options") { ProductDetailView(product: product, cartItem: item) }
                            .font(.caption)
                    }
                    }
                }
                .onDelete { idx in idx.forEach { context.delete(cart[$0]) } }
            }
            Section("Mode") {
                Picker("Mode", selection: $mode) {
                    Text("À emporter").tag("PICKUP")
                    if restaurant?.deliveryEnabled ?? true { Text("Livraison").tag("DELIVERY") }
                }.pickerStyle(.segmented)
                if mode == "DELIVERY" {
                    if !model.isLoggedIn {
                        Button("Se connecter pour choisir une adresse") { showAuth = true }
                    } else {
                        Picker("Adresse", selection: $addressId) {
                            Text("Choisir…").tag(String?.none)
                            ForEach(addresses, id: \.id) { a in Text("\(a.label) — \(a.street), \(a.city)").tag(Optional(a.id)) }
                        }
                        Button("Ajouter une adresse") { showAddAddress = true }
                        if let codes = restaurant?.deliveryPostalCodes {
                            Text("Livraison : " + codes.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            Section("Créneau") {
                Picker("Jour", selection: $dayOffset) {
                    Text("Aujourd'hui").tag(0)
                    Text("Demain").tag(1)
                }.pickerStyle(.segmented)
                if slotsLoading {
                    ProgressView()
                } else if slots.filter(\.available).isEmpty {
                    Text("Aucun créneau disponible ce jour-là.").foregroundStyle(.secondary)
                } else {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(slots, id: \.start) { s in
                                Button(s.label) { slotStart = s.start }
                                    .buttonStyle(.bordered)
                                    .tint(slotStart == s.start ? Theme.tomato : Theme.charcoal)
                                    .disabled(!s.available)
                                    .accessibilityLabel("Créneau \(s.label)\(s.available ? "" : ", complet")")
                            }
                        }
                    }
                }
            }
            Section("Contact") {
                TextField("Téléphone", text: $phone).keyboardType(.phonePad).focused($focus, equals: 1)
                TextField("Note (facultatif)", text: $note, axis: .vertical).focused($focus, equals: 2)
            }
            Section("Récapitulatif") {
                if cartIsValidated {
                row("Sous-total", subtotal)
                row("Suppléments", supplements)
                if mode == "DELIVERY", tieredFee != nil { row("Frais de livraison", fee) }
                if mode == "DELIVERY", minimumDelivery > 0 {
                    Text("Minimum de livraison : \(euros(minimumDelivery))")
                        .font(.caption).foregroundStyle(deliveryMinimumReached ? Theme.muted : Theme.redInk)
                }
                if mode == "DELIVERY" {
                    if tieredFee == nil {
                        Text("Frais de livraison indisponibles pour ce restaurant. Actualisez la carte.")
                            .font(.caption).foregroundStyle(Theme.redInk)
                    } else {
                        Text("Livraison : " + DeliveryFee.schedule(feeTiers).joined(separator: " ; ") + ". Frais calculés sur le montant des plats, avant frais.")
                            .font(.caption).foregroundStyle(Theme.muted)
                    }
                }
                row("Total", total).bold()
                } else {
                    Text(model.cartValidationFailure ?? (model.catalogIsCurrent
                         ? "Vérifiez ou retirez les plats signalés pour recalculer le total."
                         : "Actualisez la carte pour vérifier les tarifs du panier enregistré."))
                        .font(.subheadline).foregroundStyle(Theme.redInk)
                    Button("Actualiser la carte") { Task { await model.load(restaurantId: restaurantId, context: context) } }
                }
            }
            if model.settings?.ordersEnabled != true {
                Text(model.settings == nil ? "Impossible de vérifier l'ouverture des commandes. Actualisez la carte." : "Les commandes en ligne ne sont pas encore ouvertes.")
                    .font(.subheadline).foregroundStyle(Theme.redInk)
                if let link = ExternalOrdering.url(restaurantId: restaurantId) {
                    Link(ExternalOrdering.label, destination: link).font(.subheadline.bold())
                    Text(ExternalOrdering.note).font(.caption).foregroundStyle(Theme.muted)
                }
            }
            if mode == "DELIVERY", model.isLoggedIn, addressId != nil, !deliveryAddressAvailable {
                Text("Cette adresse est en dehors de la zone de livraison du restaurant.")
                    .font(.subheadline).foregroundStyle(Theme.redInk)
            }
            if let error { Text(error).foregroundStyle(Theme.tomato) }
            Button(action: submit) {
                HStack { Spacer(); if submitting { ProgressView() } else { Text(cartIsValidated ? "Commander — \(euros(total))" : "Vérifier le panier").bold() }; Spacer() }
            }
            .buttonStyle(WhitelistPrimaryButton())
            .disabled(cart.isEmpty || !cartIsValidated || submitting || slotsLoading || slotStart == nil || model.settings?.ordersEnabled != true
                      || !deliveryMinimumReached || (model.isLoggedIn && !deliveryAddressAvailable))
        }
        .navigationTitle("PANIER")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .disabled(submitting)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
        .task(id: "\(restaurantId)-\(mode)-\(dayOffset)") { await loadSlots() }
        .task(id: model.user?.id) { await loadAccount() }
        .task { model.revalidateCart(context: context) }
        .onChange(of: storedCart.map { CartReviewState($0) }) { _, _ in model.revalidateCart(context: context) }
        .sheet(isPresented: $showAuth) { NavigationStack { AuthView() } }
        .sheet(isPresented: $showAddAddress, onDismiss: { Task { await loadAccount() } }) { NavigationStack { AddressFormView() } }
        .navigationDestination(item: $createdOrder) { o in OrderDetailView(orderId: o.id, autoPay: true) }
    }

    private func row(_ title: String, _ cents: Int) -> some View {
        HStack { Text(title); Spacer(); Text(euros(cents)) }
    }

    private func loadSlots() async {
        guard !restaurantId.isEmpty else { return }
        slotsLoading = true
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = TimeZone(identifier: "Europe/Paris")
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
        let day = calendar.date(byAdding: .day, value: dayOffset, to: Date()) ?? Date()
        let date = f.string(from: day)
        slots = (try? await APIClient.shared.slots(id: restaurantId, mode: mode, date: date).slots) ?? []
        if !slots.contains(where: { $0.start == slotStart && $0.available }) { slotStart = slots.first(where: \.available)?.start }
        slotsLoading = false
    }

    private func loadAccount() async {
        guard let userId = model.user?.id else {
            addresses = []; addressId = nil; phone = ""; note = ""
            return
        }
        if phone.isEmpty { phone = model.user?.phone ?? "" }
        let loaded = (try? await APIClient.shared.addresses().items) ?? []
        guard !Task.isCancelled, model.user?.id == userId else { return }
        addresses = loaded
        if addressId == nil { addressId = addresses.first(where: \.isDefault)?.id }
    }

    private func submit() {
        guard !submitting, !cart.isEmpty, cart.count <= 50, cartIsValidated else { return }
        guard model.isLoggedIn else { showAuth = true; return }
        guard model.settings?.ordersEnabled == true, deliveryMinimumReached, deliveryAddressAvailable, mode != "DELIVERY" || tieredFee != nil else { return }
        guard let slotStart else { return }
        let contactPhone = phone.trimmingCharacters(in: .whitespacesAndNewlines)
        guard contactPhone.range(of: "^(\\+33|0)[1-9](\\s?\\d{2}){4}$", options: .regularExpression) != nil else {
            error = "Indiquez un numéro de téléphone français valide."
            return
        }
        guard note.count <= 300 else { error = "Limitez vos précisions à 300 caractères."; return }
        guard cart.allSatisfy({ (1...20).contains($0.quantity) && $0.choices.count <= 50 && Set($0.choices.map(\.choiceId)).count == $0.choices.count }) else {
            error = "Vérifiez les quantités et les options de votre panier."
            return
        }
        let userId = model.user?.id ?? ""
        let reviewedItems = cart.map { CartReviewState($0) }
        let reviewedRestaurantId = restaurantId
        submitting = true
        error = nil
        Task {
            defer { submitting = false }
            do {
                try await model.refreshCartForCheckout(context: context, restaurantId: reviewedRestaurantId)
                guard restaurantId == reviewedRestaurantId else { throw CatalogPricingError.wrongRestaurant }
                guard cartIsValidated, !cart.isEmpty else {
                    error = "La carte a changé. Vérifiez ou retirez les plats signalés avant de commander."
                    return
                }
                guard cart.map({ CartReviewState($0) }) == reviewedItems else {
                    error = "Les tarifs ou les options du panier ont été actualisés. Vérifiez le total puis confirmez."
                    return
                }
                guard model.settings?.ordersEnabled == true, deliveryMinimumReached, deliveryAddressAvailable, mode != "DELIVERY" || tieredFee != nil else { return }
                var body = CreateOrderDto(restaurantId: restaurantId, mode: mode, slotStart: slotStart, addressId: mode == "DELIVERY" ? addressId : nil,
                                          contactPhone: contactPhone, note: note.isEmpty ? nil : note,
                                          items: cart.map { OrderItemInputDto(productId: $0.productId, quantity: Double($0.quantity), choiceIds: $0.choices.map(\.choiceId)) })
                let encoder = JSONEncoder()
                encoder.outputFormatting = [.sortedKeys]
                var fingerprintData = Data(userId.utf8)
                fingerprintData.append(try encoder.encode(body))
                let fingerprint = SHA256.hash(data: fingerprintData).map { String(format: "%02x", $0) }.joined()
                let validRequestId = pendingOrderRequestId.range(of: "^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-4[0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$", options: .regularExpression) != nil
                if pendingOrderFingerprint != fingerprint || !validRequestId {
                    pendingOrderFingerprint = fingerprint
                    pendingOrderRequestId = UUID().uuidString
                }
                body.clientRequestId = pendingOrderRequestId
                guard model.user?.id == userId else { submitting = false; return }
                let order = try await APIClient.shared.create(body: body)
                pendingOrderFingerprint = ""; pendingOrderRequestId = ""
                guard model.user?.id == userId else { submitting = false; return }
                createdOrder = order
            } catch {
                self.error = errorMessage(error)
            }
            submitting = false
        }
    }
}

extension OrderDto {
    /// Delivery address as one line ("rue, CP ville"), nil for pickup.
    var addressLine: String? {
        guard case .object(let o)? = deliveryAddress else { return nil }
        func str(_ k: String) -> String { if case .string(let v)? = o[k] { return v }; return "" }
        return "\(str("street")), \(str("postalCode")) \(str("city"))"
    }
}
