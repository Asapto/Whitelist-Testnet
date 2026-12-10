import Foundation

struct CatalogSettings: Codable, Equatable {
    var tarifsValides: Bool
    var ordersEnabled: Bool
    var paymentsEnabled: Bool
}

extension APIClient {
    func settings() async throws -> CatalogSettings {
        try await request(path: "/api/settings", method: "GET")
    }
}
