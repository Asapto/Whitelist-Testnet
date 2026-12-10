import Foundation

/// Fallback for schema fragments the generator cannot type precisely.
enum JSONValue: Codable, Hashable {
    case string(String)
    case number(Double)
    case bool(Bool)
    case object([String: JSONValue])
    case array([JSONValue])
    case null

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() { self = .null }
        else if let value = try? container.decode(Bool.self) { self = .bool(value) }
        else if let value = try? container.decode(Double.self) { self = .number(value) }
        else if let value = try? container.decode(String.self) { self = .string(value) }
        else if let value = try? container.decode([String: JSONValue].self) { self = .object(value) }
        else if let value = try? container.decode([JSONValue].self) { self = .array(value) }
        else { throw DecodingError.dataCorruptedError(in: container, debugDescription: "Unsupported JSON value") }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .string(let value): try container.encode(value)
        case .number(let value): try container.encode(value)
        case .bool(let value): try container.encode(value)
        case .object(let value): try container.encode(value)
        case .array(let value): try container.encode(value)
        case .null: try container.encodeNil()
        }
    }
}


struct AddressDto: Codable, Hashable {
    var id: String
    var label: String
    var street: String
    var postalCode: String
    var city: String
    var instructions: String?
    var isDefault: Bool
    var createdAt: String
}

struct AddressListDto: Codable, Hashable {
    var items: [AddressDto]
}

struct AuthResponseDto: Codable, Hashable {
    var token: String
    var user: AuthUserDto
}

struct AuthUserDto: Codable, Hashable {
    var id: String
    var email: String
    var name: String
}

struct CategoryDto: Codable, Hashable {
    var id: String
    var slug: String
    var name: String
    var description: String?
    var sortOrder: Double
    var products: [ProductDto]
}

struct CheckoutResponseDto: Codable, Hashable {
    var checkoutUrl: String
}

struct CreateAddressDto: Codable, Hashable {
    var label: String
    var street: String
    var postalCode: String
    var city: String
    var instructions: String?
    var isDefault: Bool?
}

struct CreateOrderDto: Codable, Hashable {
    var restaurantId: String
    var mode: String
    var slotStart: String
    var addressId: String?
    var contactPhone: String
    var note: String?
    var items: [OrderItemInputDto]
    var clientRequestId: String? = nil
}

struct DeliveryAddressDto: Codable, Hashable {
    var street: String
    var postalCode: String
    var city: String
    var instructions: String?
}

struct FavoriteToggleDto: Codable, Hashable {
    var productId: String
    var isFavorite: Bool
}

struct FavoritesDto: Codable, Hashable {
    var productIds: [String]
}

struct LoginDto: Codable, Hashable {
    var email: String
    var password: String
}

struct MeResponseDto: Codable, Hashable {
    var user: UserDto
}

struct MenuDto: Codable, Hashable {
    var categories: [CategoryDto]
}

struct OpeningHoursDto: Codable, Hashable {
    var dayOfWeek: Double
    var opensAt: String
    var closesAt: String
}

struct OptionChoiceDto: Codable, Hashable {
    var id: String
    var name: String
    var priceDeltaCents: Double
    var isDefault: Bool
    var sortOrder: Double
    var formatKey: String? = nil
    var priceDeltaByFormat: [String: Int]? = nil
}

struct OptionGroupDto: Codable, Hashable {
    var id: String
    var name: String
    var isRequired: Bool
    var minChoices: Double
    var maxChoices: Double
    var sortOrder: Double
    var choices: [OptionChoiceDto]
    var kind: String? = nil
}

struct OrderDto: Codable, Hashable {
    var id: String
    var orderNumber: Double
    var status: String
    var paymentStatus: String
    var mode: String
    var restaurant: OrderRestaurantDto
    var slotStart: String
    var slotEnd: String
    var deliveryAddress: JSONValue?
    var contactPhone: String
    var customerName: String
    var note: String?
    var items: [OrderItemDto]
    var subtotalCents: Double
    var supplementsCents: Double
    var deliveryFeeCents: Double
    var totalCents: Double
    var createdAt: String
    var updatedAt: String
}

struct OrderItemChoiceDto: Codable, Hashable {
    var groupName: String
    var choiceName: String
    var priceDeltaCents: Double
}

struct OrderItemDto: Codable, Hashable {
    var id: String
    var productId: String?
    var productName: String
    var imageUrl: String?
    var basePriceCents: Double
    var choices: [OrderItemChoiceDto]
    var unitPriceCents: Double
    var quantity: Double
    var lineTotalCents: Double
}

struct OrderItemInputDto: Codable, Hashable {
    var productId: String
    var quantity: Double
    var choiceIds: [String]
}

struct OrderListDto: Codable, Hashable {
    var items: [OrderDto]
}

struct OrderRestaurantDto: Codable, Hashable {
    var id: String
    var name: String
    var city: String
    var phone: String
}

struct OrderSummaryDto: Codable, Hashable {
    var id: String
    var orderNumber: Double
    var status: String
    var paymentStatus: String
    var mode: String
    var restaurantName: String
    var slotStart: String
    var itemCount: Double
    var totalCents: Double
    var firstItemImageUrl: String?
    var createdAt: String
}

struct OrderSummaryListDto: Codable, Hashable {
    var items: [OrderSummaryDto]
}

struct ProductDto: Codable, Hashable {
    var id: String
    var categoryId: String
    var name: String
    var description: String
    var ingredients: [String]
    var allergens: [String]
    var basePriceCents: Double
    var imageUrl: String?
    var isFeatured: Bool
    var isAvailable: Bool
    var sortOrder: Double
    var optionGroups: [OptionGroupDto]
    var minimumPriceCents: Int? = nil
    var priceFormats: [ProductPriceFormatDto]? = nil
    var menuNumber: Int? = nil
    var halalOnMenu: Bool? = nil
}

struct ProductPriceFormatDto: Codable, Hashable {
    var name: String
    var priceCents: Int
}

/// One step of the delivery-fee schedule: from `fromCents` of order (inclusive lower bound), the fee is `feeCents`.
struct DeliveryFeeTierDto: Codable, Hashable {
    var fromCents: Double
    var feeCents: Double
}

struct RestaurantDto: Codable, Hashable {
    var id: String
    var slug: String
    var name: String
    var street: String
    var postalCode: String
    var city: String
    var phone: String
    var imageUrl: String?
    var deliveryEnabled: Bool
    var deliveryFeeTiers: [DeliveryFeeTierDto]
    var minimumDeliveryCents: Double?
    var deliveryPostalCodes: [String]
    var isOpenForOrders: Bool
    var isActive: Bool? = nil
    var openingHours: [OpeningHoursDto]
    var isOpenNow: Bool
    var nextOpeningLabel: String?
}

struct RestaurantListDto: Codable, Hashable {
    var items: [RestaurantDto]
}

struct SignupDto: Codable, Hashable {
    var email: String
    var password: String
    var name: String
}

struct SlotDto: Codable, Hashable {
    var start: String
    var end: String
    var label: String
    var available: Bool
}

struct SlotListDto: Codable, Hashable {
    var date: String
    var slots: [SlotDto]
}

struct SuccessDto: Codable, Hashable {
    var success: Bool
}

struct UpdateAddressDto: Codable, Hashable {
    var label: String?
    var street: String?
    var postalCode: String?
    var city: String?
    var instructions: String?
    var isDefault: Bool?
}

struct UpdateProfileDto: Codable, Hashable {
    var name: String?
    var phone: String?
}

struct UpdateStatusDto: Codable, Hashable {
    var status: String
}

struct UserDto: Codable, Hashable {
    var id: String
    var email: String
    var name: String
    var phone: String?
    var isAdmin: Bool
    var createdAt: String
}
