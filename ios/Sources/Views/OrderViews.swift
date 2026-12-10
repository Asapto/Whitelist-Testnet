import SwiftUI
import SwiftData
import AuthenticationServices

func statusLabel(_ s: String) -> String {
    switch s {
    case "PENDING": return "En attente"
    case "CONFIRMED": return "Confirmée"
    case "PREPARING": return "En préparation"
    case "READY": return "Prête"
    case "OUT_FOR_DELIVERY": return "En livraison"
    case "COMPLETED": return "Terminée"
    case "CANCELLED": return "Annulée"
    default: return s
    }
}
func paymentLabel(_ s: String) -> String {
    switch s {
    case "paid": return "Payée"
    case "pending": return "Paiement en attente"
    case "expired": return "Paiement expiré"
    case "disputed": return "Paiement contesté"
    case "refunded": return "Remboursée"
    default: return s
    }
}
func dateFromISO(_ iso: String) -> Date? {
    let p = ISO8601DateFormatter()
    p.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let plain = ISO8601DateFormatter()
    return p.date(from: iso) ?? plain.date(from: iso)
}
func dateLabel(_ iso: String) -> String {
    guard let d = dateFromISO(iso) else { return iso }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "fr_FR")
    formatter.timeZone = TimeZone(identifier: "Europe/Paris")
    formatter.dateFormat = "EEE d MMM 'à' HH:mm"
    return formatter.string(from: d)
}

struct Badge: View {
    let text: String
    var color: Color = Theme.charcoal
    var body: some View {
        Text(text).font(.caption.bold()).padding(.horizontal, 8).padding(.vertical, 4)
            .foregroundStyle(color)
            .background(RoundedRectangle(cornerRadius: Theme.smallRadius).fill(color.opacity(0.08)))
            .overlay(RoundedRectangle(cornerRadius: Theme.smallRadius).strokeBorder(color.opacity(0.35), lineWidth: 1))
    }
}

struct OrdersView: View {
    @Environment(AppModel.self) private var model
    @State private var orders: [OrderSummaryDto] = []
    @State private var loading = false
    @State private var error: String?

    var body: some View {
        Group {
            if !model.isLoggedIn {
                ContentUnavailableView("Connectez-vous", systemImage: "receipt", description: Text("Vos commandes apparaîtront ici."))
            } else if loading && orders.isEmpty || error != nil && orders.isEmpty {
                StateView(loading: loading, error: error) { await load() }
            } else if orders.isEmpty {
                ContentUnavailableView("Aucune commande", systemImage: "receipt", description: Text("Votre première pizza carrée vous attend."))
            } else {
                List(orders, id: \.id) { o in
                    NavigationLink { OrderDetailView(orderId: o.id, autoPay: false) } label: {
                        HStack(spacing: 12) {
                            SquareImage(url: o.firstItemImageUrl).frame(width: 56)
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Commande n°\(Int(o.orderNumber))").font(.headline)
                                Text(dateLabel(o.slotStart)).font(.caption).foregroundStyle(.secondary)
                                HStack { Badge(text: statusLabel(o.status)); Badge(text: paymentLabel(o.paymentStatus), color: o.paymentStatus == "paid" ? Theme.successInk : Theme.tomato) }
                            }
                            Spacer()
                            Text(euros(o.totalCents)).bold()
                        }
                    }
                }
            }
        }
        .navigationTitle("COMMANDES")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .refreshable { await load() }
        .task(id: model.isLoggedIn) { await load() }
    }

    private func load() async {
        guard model.isLoggedIn else { return }
        loading = true
        do { orders = try await APIClient.shared.list().items; error = nil } catch { self.error = errorMessage(error) }
        loading = false
    }
}

struct OrderDetailView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.modelContext) private var context
    @Query private var storedCart: [CartItem]
    let orderId: String
    let autoPay: Bool
    @State private var order: OrderDto?
    @State private var error: String?
    @State private var paying = false
    @State private var didAutoPay = false

    private var awaitingPayment: Bool { ["pending", "expired"].contains(order?.paymentStatus ?? "") && order?.status != "CANCELLED" }
    private var canPay: Bool { awaitingPayment && model.settings?.paymentsEnabled == true }

    var body: some View {
        List {
            if let o = order {
                Section {
                    Text("Commande n°\(Int(o.orderNumber))").font(Theme.heading(.title2))
                    HStack { Badge(text: statusLabel(o.status)); Badge(text: paymentLabel(o.paymentStatus), color: o.paymentStatus == "paid" ? Theme.successInk : Theme.tomato) }
                    Text("\(o.mode == "DELIVERY" ? "Livraison" : "À emporter") · \(dateLabel(o.slotStart))")
                    Text("\(o.restaurant.name) · \(o.restaurant.phone)").font(.subheadline).foregroundStyle(.secondary)
                    if let a = o.addressLine { Text(a).font(.subheadline) }
                }
                if canPay {
                    Section {
                        Button { Task { await pay() } } label: {
                            HStack { Spacer(); if paying { ProgressView() } else { Text("Payer \(euros(o.totalCents)) par carte").bold() }; Spacer() }
                        }.buttonStyle(WhitelistPrimaryButton()).disabled(paying)
                    }
                } else if awaitingPayment {
                    Section {
                        Text("Le paiement en ligne n'est pas encore disponible.")
                            .font(.subheadline).foregroundStyle(Theme.muted)
                    }
                }
                Section("Articles") {
                    ForEach(o.items, id: \.id) { i in
                        VStack(alignment: .leading) {
                            HStack { Text("\(Int(i.quantity))× \(i.productName)").font(.headline); Spacer(); Text(euros(i.lineTotalCents)) }
                            if !i.choices.isEmpty { Text(i.choices.map { $0.choiceName }.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary) }
                        }
                    }
                }
                Section {
                    HStack { Text("Sous-total"); Spacer(); Text(euros(o.subtotalCents)) }
                    HStack { Text("Suppléments"); Spacer(); Text(euros(o.supplementsCents)) }
                    if o.deliveryFeeCents > 0 { HStack { Text("Livraison"); Spacer(); Text(euros(o.deliveryFeeCents)) } }
                    HStack { Text("Total").bold(); Spacer(); Text(euros(o.totalCents)).bold() }
                }
            } else if error == nil {
                ProgressView()
            }
            if let error { Text(error).foregroundStyle(Theme.tomato) }
        }
        .navigationTitle("COMMANDE")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .refreshable { await load() }
        .task {
            await load()
            if autoPay && !didAutoPay && canPay { didAutoPay = true; await pay() }
        }
    }

    private func load() async {
        do { order = try await APIClient.shared.get(id: orderId) } catch { self.error = errorMessage(error) }
    }

    private func isPaid() async throws -> Bool {
        let refreshed = try await APIClient.shared.get(id: orderId)
        return refreshed.paymentStatus == "paid"
    }

    private func pay() async {
        guard !paying else { return }
        paying = true
        error = nil
        do {
            let result = try await StripeCheckout.start(using: webAuthenticationSession, isPaid: isPaid) {
                let r = try await APIClient.shared.checkout(id: orderId)
                guard let url = URL(string: r.checkoutUrl) else { throw APIError.invalidURL }
                return url
            }
            var paid = result == .paid
            if result == .paid || result == .pending { paid = await StripeCheckout.waitForOrderPaid(isPaid: isPaid) }
            if paid, let order, let submittedAt = dateFromISO(order.createdAt) {
                for item in storedCart where item.restaurantId == order.restaurant.id && item.createdAt <= submittedAt {
                    context.delete(item)
                }
            }
            await load()
        } catch {
            self.error = errorMessage(error)
        }
        paying = false
    }
}
