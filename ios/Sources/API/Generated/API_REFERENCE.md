# Generated API client reference

All methods live on `APIClient.shared` (Sources/API/Generated — regenerated from the
backend; NEVER edit generated files by hand). Auth: `APIClient.shared.authToken = token`
after login (persisted in the Keychain); requests attach `Authorization: Bearer` automatically.

| Method | HTTP | Path | Returns |
|---|---|---|---|
| `getHello` | `GET` | `/api` | `String` |
| `addresses` | `GET` | `/api/addresses` | `AddressListDto` |
| `addAddress` | `POST` | `/api/addresses` | `AddressDto` |
| `editAddress` | `PATCH` | `/api/addresses/{id}` | `AddressDto` |
| `delAddress` | `DELETE` | `/api/addresses/{id}` | `SuccessDto` |
| `list` | `GET` | `/api/admin/orders` | `OrderListDto` |
| `status` | `PATCH` | `/api/admin/orders/{id}/status` | `OrderDto` |
| `login` | `POST` | `/api/auth/login` | `AuthResponseDto` |
| `me` | `GET` | `/api/auth/me` | `MeResponseDto` |
| `favorites` | `GET` | `/api/favorites` | `FavoritesDto` |
| `addFav` | `PUT` | `/api/favorites/{productId}` | `FavoriteToggleDto` |
| `delFav` | `DELETE` | `/api/favorites/{productId}` | `FavoriteToggleDto` |
| `menu(restaurantId:)` | `GET` | `/api/menu?restaurantId=...` | `MenuDto` |
| `list` | `GET` | `/api/orders` | `OrderSummaryListDto` |
| `create` | `POST` | `/api/orders` | `OrderDto` |
| `get` | `GET` | `/api/orders/{id}` | `OrderDto` |
| `checkout` | `POST` | `/api/orders/{id}/checkout` | `CheckoutResponseDto` |
| `handle` | `GET` | `/api/payments/return` | `Void` |
| `profile` | `PATCH` | `/api/profile` | `MeResponseDto` |
| `restaurants` | `GET` | `/api/restaurants` | `RestaurantListDto` |
| `slots` | `GET` | `/api/restaurants/{id}/slots` | `SlotListDto` |
| `signup` | `POST` | `/api/signup` | `AuthResponseDto` |
| `handle` | `POST` | `/api/webhooks/stripe` | `Void` |
| `status` | `GET` | `/api/webhooks/stripe/status` | `Void` |

## Models

- `AddressDto`
- `AddressListDto`
- `AuthResponseDto`
- `AuthUserDto`
- `CategoryDto`
- `CheckoutResponseDto`
- `CreateAddressDto`
- `CreateOrderDto`
- `DeliveryAddressDto`
- `FavoriteToggleDto`
- `FavoritesDto`
- `LoginDto`
- `MeResponseDto`
- `MenuDto`
- `OpeningHoursDto`
- `OptionChoiceDto`
- `OptionGroupDto`
- `OrderDto`
- `OrderItemChoiceDto`
- `OrderItemDto`
- `OrderItemInputDto`
- `OrderListDto`
- `OrderRestaurantDto`
- `OrderSummaryDto`
- `OrderSummaryListDto`
- `ProductDto`
- `ProductPriceFormatDto`
- `RestaurantDto`
- `RestaurantListDto`
- `SignupDto`
- `SlotDto`
- `SlotListDto`
- `SuccessDto`
- `UpdateAddressDto`
- `UpdateProfileDto`
- `UpdateStatusDto`
- `UserDto`

## Complete catalogue schema additions

The client accepts optional fields to remain compatible with existing API responses:

| Model | Field | Swift type |
|---|---|---|
| `OptionGroupDto` | `kind` | `String?` (`standard` when absent; `format` requires exactly one choice) |
| `OptionChoiceDto` | `formatKey` | `String?` |
| `OptionChoiceDto` | `priceDeltaByFormat` | `[String: Int]?` |
| `ProductDto` | `minimumPriceCents` | `Int?` |
| `ProductDto` | `priceFormats` | `[ProductPriceFormatDto]?` |
| `ProductDto` | `menuNumber` | `Int?` |
| `ProductDto` | `halalOnMenu` | `Bool?` |

`ProductPriceFormatDto` contains `name: String` and `priceCents: Int`. A format map replaces
the fixed choice delta. A format key missing from the map means the choice is not offered in
that format; selecting it must fail validation. Since 10 December 2026 neither published catalogue has
such a gap (calzone and thick dough are priced in 40x60 in both restaurants), but the rule still applies. Cart prices
are refreshed using the current API catalogue after restoration and immediately before
order creation. Keep these optional fields when regenerating the API client.

## Restaurant catalogue isolation

`menu(restaurantId: String? = nil)` supports the restaurant query parameter. The application
always supplies the selected restaurant ID. The API default Forbach catalogue is not used
for other locations. Forbach products use `forbach--<slug>` IDs and image paths under
`assets/img/plats/forbach/`; Freyming products (stable restaurant ID `merlebach`) use `freyming--<slug>`
IDs and image paths under `assets/img/plats/freyming/`. A Freyming dish without a photo of its own has a
null `imageUrl` and no bundled asset. The visible catalogue is cleared on selection, and
each persisted cart is validated against a catalogue fetched for its own restaurant ID.
