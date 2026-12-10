import Foundation

extension APIClient {
    func getHello() async throws -> String {
        try await request(path: "/api", method: "GET")
    }

    func addresses() async throws -> AddressListDto {
        try await request(path: "/api/addresses", method: "GET")
    }

    func addAddress(body: CreateAddressDto) async throws -> AddressDto {
        try await request(path: "/api/addresses", method: "POST", body: body)
    }

    func editAddress(id: String, body: UpdateAddressDto) async throws -> AddressDto {
        try await request(path: "/api/addresses/\(id)", method: "PATCH", body: body)
    }

    func delAddress(id: String) async throws -> SuccessDto {
        try await request(path: "/api/addresses/\(id)", method: "DELETE")
    }

    func list(restaurantId: String, date: String? = nil) async throws -> OrderListDto {
        try await request(path: "/api/admin/orders", method: "GET", query: ["restaurantId": restaurantId, "date": date])
    }

    func status(id: String, body: UpdateStatusDto) async throws -> OrderDto {
        try await request(path: "/api/admin/orders/\(id)/status", method: "PATCH", body: body)
    }

    func login(body: LoginDto) async throws -> AuthResponseDto {
        try await request(path: "/api/auth/login", method: "POST", body: body)
    }

    func me() async throws -> MeResponseDto {
        try await request(path: "/api/auth/me", method: "GET")
    }

    func favorites() async throws -> FavoritesDto {
        try await request(path: "/api/favorites", method: "GET")
    }

    func addFav(productId: String) async throws -> FavoriteToggleDto {
        try await request(path: "/api/favorites/\(productId)", method: "PUT")
    }

    func delFav(productId: String) async throws -> FavoriteToggleDto {
        try await request(path: "/api/favorites/\(productId)", method: "DELETE")
    }

    func menu(restaurantId: String? = nil) async throws -> MenuDto {
        try await request(path: "/api/menu", method: "GET", query: ["restaurantId": restaurantId])
    }

    func list() async throws -> OrderSummaryListDto {
        try await request(path: "/api/orders", method: "GET")
    }

    func create(body: CreateOrderDto) async throws -> OrderDto {
        try await request(path: "/api/orders", method: "POST", body: body)
    }

    func get(id: String) async throws -> OrderDto {
        try await request(path: "/api/orders/\(id)", method: "GET")
    }

    func checkout(id: String) async throws -> CheckoutResponseDto {
        try await request(path: "/api/orders/\(id)/checkout", method: "POST", query: ["client": "ios"])
    }

    func handle(cancelled: JSONValue? = nil, order: JSONValue? = nil, sessionId: JSONValue? = nil) async throws {
        try await requestVoid(path: "/api/payments/return", method: "GET", query: ["cancelled": cancelled.map { String(describing: $0) }, "order": order.map { String(describing: $0) }, "session_id": sessionId.map { String(describing: $0) }])
    }

    func profile(body: UpdateProfileDto) async throws -> MeResponseDto {
        try await request(path: "/api/profile", method: "PATCH", body: body)
    }

    func restaurants() async throws -> RestaurantListDto {
        try await request(path: "/api/restaurants", method: "GET")
    }

    func slots(id: String, mode: String, date: String) async throws -> SlotListDto {
        try await request(path: "/api/restaurants/\(id)/slots", method: "GET", query: ["mode": mode, "date": date])
    }

    func signup(body: SignupDto) async throws -> AuthResponseDto {
        try await request(path: "/api/signup", method: "POST", body: body)
    }

    func handle() async throws {
        try await requestVoid(path: "/api/webhooks/stripe", method: "POST")
    }

    func status() async throws {
        try await requestVoid(path: "/api/webhooks/stripe/status", method: "GET")
    }
}
