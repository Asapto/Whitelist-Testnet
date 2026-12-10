import SwiftUI
import SwiftData

struct AuthView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var signup = false
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        Form {
            Picker("", selection: $signup) { Text("Connexion").tag(false); Text("Inscription").tag(true) }.pickerStyle(.segmented)
            if signup { TextField("Nom", text: $name).textContentType(.name) }
            TextField("E-mail", text: $email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never)
            SecureField("Mot de passe (8 caractères min.)", text: $password).textContentType(signup ? .newPassword : .password)
            if let error { Text(error).foregroundStyle(Theme.tomato) }
            Button { submit() } label: { HStack { Spacer(); if busy { ProgressView() } else { Text(signup ? "Créer mon compte" : "Se connecter").bold() }; Spacer() } }
                .buttonStyle(WhitelistPrimaryButton())
                .disabled(busy || email.isEmpty || password.isEmpty)
        }
        .navigationTitle(signup ? "INSCRIPTION" : "CONNEXION")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
    }

    private func submit() {
        busy = true
        error = nil
        Task {
            do {
                let r = signup ? try await APIClient.shared.signup(body: SignupDto(email: email, password: password, name: name))
                               : try await APIClient.shared.login(body: LoginDto(email: email, password: password))
                if let previousUser = UserDefaults.standard.string(forKey: "lastUserId"), previousUser != r.user.id {
                    try? context.delete(model: CartItem.self)
                }
                UserDefaults.standard.set(r.user.id, forKey: "lastUserId")
                APIClient.shared.authToken = r.token
                await model.refreshUser()
                dismiss()
            } catch { self.error = errorMessage(error) }
            busy = false
        }
    }
}

struct ProfileView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.modelContext) private var context
    @State private var showAuth = false
    @State private var showPicker = false
    @State private var phone = ""
    @State private var message: String?

    var body: some View {
        List {
            if let u = model.user {
                Section("Mon compte") {
                    Text(u.name).font(.headline)
                    Text(u.email).foregroundStyle(.secondary)
                    HStack {
                        TextField("Téléphone", text: $phone).keyboardType(.phonePad)
                        Button("Enregistrer") { savePhone() }
                    }
                    if let message { Text(message).font(.caption) }
                }
                Section {
                    NavigationLink("Mes adresses") { AddressesView() }
                    NavigationLink("Mes favoris") { FavoritesView() }
                    NavigationLink("Mes commandes") { OrdersView() }
                    if u.isAdmin { NavigationLink("Commandes du restaurant") { AdminOrdersView() } }
                }
            } else {
                Section { Button("Se connecter / Créer un compte") { showAuth = true } }
            }
            Section("Restaurant") {
                Button("Changer de restaurant") { showPicker = true }
            }
            if model.isLoggedIn {
                Section { Button("Se déconnecter", role: .destructive) { model.logout(context: context) } }
            }
        }
        .navigationTitle("MON COMPTE")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .onAppear { phone = model.user?.phone ?? "" }
        .sheet(isPresented: $showAuth) { NavigationStack { AuthView() } }
        .sheet(isPresented: $showPicker) { RestaurantPickerView(onPick: { showPicker = false }) }
    }

    private func savePhone() {
        Task {
            do { model.user = try await APIClient.shared.profile(body: UpdateProfileDto(name: nil, phone: phone)).user; message = "Enregistré." }
            catch { message = errorMessage(error) }
        }
    }
}

struct AddressesView: View {
    @State private var items: [AddressDto] = []
    @State private var showAdd = false
    @State private var error: String?
    var body: some View {
        List {
            if items.isEmpty { Text("Aucune adresse enregistrée.").foregroundStyle(.secondary) }
            ForEach(items, id: \.id) { a in
                VStack(alignment: .leading) {
                    Text(a.label + (a.isDefault ? " · par défaut" : "")).font(.headline)
                    Text("\(a.street), \(a.postalCode) \(a.city)").font(.subheadline)
                }
            }
            .onDelete { idx in
                let ids = idx.map { items[$0].id }
                Task { for id in ids { _ = try? await APIClient.shared.delAddress(id: id) }; await load() }
            }
            if let error { Text(error).foregroundStyle(Theme.tomato) }
        }
        .navigationTitle("ADRESSES")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .toolbar { Button { showAdd = true } label: { Image(systemName: "plus") }.accessibilityLabel("Ajouter une adresse") }
        .sheet(isPresented: $showAdd, onDismiss: { Task { await load() } }) { NavigationStack { AddressFormView() } }
        .task { await load() }
        .refreshable { await load() }
    }
    private func load() async {
        do { items = try await APIClient.shared.addresses().items; error = nil } catch { self.error = errorMessage(error) }
    }
}

struct AddressFormView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var label = "Maison"
    @State private var street = ""
    @State private var postalCode = ""
    @State private var city = ""
    @State private var instructions = ""
    @State private var error: String?
    var body: some View {
        Form {
            TextField("Libellé", text: $label)
            TextField("Rue", text: $street).textContentType(.streetAddressLine1)
            TextField("Code postal", text: $postalCode).keyboardType(.numberPad)
            TextField("Ville", text: $city)
            TextField("Instructions (facultatif)", text: $instructions)
            if let error { Text(error).foregroundStyle(Theme.tomato) }
        }
        .navigationTitle("NOUVELLE ADRESSE")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } }
            ToolbarItem(placement: .confirmationAction) {
                Button("Enregistrer") {
                    Task {
                        do {
                            _ = try await APIClient.shared.addAddress(body: CreateAddressDto(label: label, street: street, postalCode: postalCode, city: city, instructions: instructions.isEmpty ? nil : instructions, isDefault: nil))
                            dismiss()
                        } catch { self.error = errorMessage(error) }
                    }
                }.disabled(street.isEmpty || postalCode.count != 5 || city.isEmpty)
            }
        }
    }
}

struct AdminOrdersView: View {
    @Environment(AppModel.self) private var model
    @AppStorage("selectedRestaurantId") private var restaurantId = ""
    @State private var orders: [OrderDto] = []
    @State private var loading = false
    @State private var error: String?

    var body: some View {
        List {
            if loading && orders.isEmpty { ProgressView() }
            if let error { Text(error).foregroundStyle(Theme.tomato) }
            if !loading && orders.isEmpty && error == nil { Text("Aucune commande payée aujourd'hui.").foregroundStyle(.secondary) }
            ForEach(orders, id: \.id) { o in
                VStack(alignment: .leading, spacing: 6) {
                    HStack { Text("n°\(Int(o.orderNumber)) · \(dateLabel(o.slotStart))").font(.headline); Spacer(); Text(euros(o.totalCents)) }
                    HStack { Badge(text: statusLabel(o.status)); Badge(text: paymentLabel(o.paymentStatus), color: o.paymentStatus == "paid" ? Theme.successInk : Theme.tomato) }
                    Text("\(o.customerName) · \(o.contactPhone)").font(.subheadline)
                    if let a = o.addressLine { Text("Livraison : \(a)").font(.subheadline) } else { Text("À emporter").font(.subheadline) }
                    ForEach(o.items, id: \.id) { i in
                        Text("\(Int(i.quantity))× \(i.productName)" + (i.choices.isEmpty ? "" : " (" + i.choices.map { $0.choiceName }.joined(separator: ", ") + ")")).font(.caption)
                    }
                    if o.paymentStatus == "disputed" {
                        Text("Paiement contesté : répondez dans le tableau de bord Stripe, ne préparez pas.").font(.caption).foregroundStyle(Theme.tomato)
                    } else if o.paymentStatus == "paid", let next = nextStatus(o) {
                        Button(next.1) { Task { await update(o.id, next.0) } }.buttonStyle(.borderedProminent)
                    }
                }
            }
        }
        .navigationTitle("COMMANDES DU JOUR")
        .scrollContentBackground(.hidden)
        .background(Theme.paper)
        .task { await load() }
        .refreshable { await load() }
    }

    private func nextStatus(_ o: OrderDto) -> (String, String)? {
        switch o.status {
        case "CONFIRMED": return ("PREPARING", "Lancer la préparation")
        case "PREPARING": return o.mode == "DELIVERY" ? ("OUT_FOR_DELIVERY", "Marquer expédiée") : ("READY", "Marquer prête")
        case "READY", "OUT_FOR_DELIVERY": return ("COMPLETED", "Terminer")
        default: return nil
        }
    }
    private func load() async {
        loading = true
        do { orders = try await APIClient.shared.list(restaurantId: restaurantId).items; error = nil } catch { self.error = errorMessage(error) }
        loading = false
    }
    private func update(_ id: String, _ status: String) async {
        do { _ = try await APIClient.shared.status(id: id, body: UpdateStatusDto(status: status)); await load() } catch { self.error = errorMessage(error) }
    }
}
