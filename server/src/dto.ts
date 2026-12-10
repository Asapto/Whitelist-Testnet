import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, IsOptional, IsIn, IsArray, ValidateNested, IsInt, Min, Max, MaxLength, ArrayMinSize, ArrayMaxSize, ArrayUnique, IsBoolean, IsUUID, IsISO8601, Matches } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { MaxUtf8Bytes, OptionalField } from './common/validation';
const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class SignupDto {
  @ApiProperty() @Transform(trim) @IsEmail({}, { message: 'Adresse e-mail invalide.' }) @MaxLength(254) email: string;
  @ApiProperty() @IsString() @MinLength(8, { message: 'Le mot de passe doit contenir au moins 8 caractères.' }) @MaxUtf8Bytes(72) password: string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) name: string;
}
export class LoginDto {
  @ApiProperty() @Transform(trim) @IsEmail() @MaxLength(254) email: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxUtf8Bytes(72) password: string;
}
export class AuthUserDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
}
export class AuthResponseDto {
  @ApiProperty() token: string;
  @ApiProperty({ type: AuthUserDto }) user: AuthUserDto;
}
export class WebAuthResponseDto {
  @ApiProperty({ type: AuthUserDto }) user: AuthUserDto;
  @ApiProperty() csrfToken: string;
}
export class UserDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty() isAdmin: boolean;
  @ApiProperty() createdAt: string;
}
export class MeResponseDto {
  @ApiProperty({ type: UserDto }) user: UserDto;
}
export class UpdateProfileDto {
  @ApiPropertyOptional() @OptionalField() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @MaxLength(20) @Matches(/^$|^(\+33|0)[1-9](\s?\d{2}){4}$/, { message: 'Numéro de téléphone invalide.' }) phone?: string;
}

export class OpeningHoursDto {
  @ApiProperty() dayOfWeek: number;
  @ApiProperty() opensAt: string;
  @ApiProperty() closesAt: string;
}
export class DeliveryFeeTierDto {
  @ApiProperty({ description: 'Borne basse du palier, incluse, en centimes : sous-total des plats, options et suppléments compris, avant frais.' }) fromCents: number;
  @ApiProperty({ description: 'Frais de livraison appliqués à partir de cette borne, en centimes (0 : livraison offerte).' }) feeCents: number;
}
export class RestaurantDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty() street: string;
  @ApiProperty() postalCode: string;
  @ApiProperty() city: string;
  @ApiProperty() phone: string;
  @ApiProperty({ type: String, nullable: true }) imageUrl: string | null;
  @ApiProperty() deliveryEnabled: boolean;
  @ApiProperty({ type: [DeliveryFeeTierDto], description: 'Barème des frais de livraison par montant de commande, bornes croissantes, première borne à 0. Vide si le barème enregistré est invalide : la commande en livraison est alors refusée.' }) deliveryFeeTiers: DeliveryFeeTierDto[];
  @ApiProperty({ description: 'Minimum de commande en livraison, en centimes (0 : aucun).' }) minimumDeliveryCents: number;
  @ApiProperty({ type: [String] }) deliveryPostalCodes: string[];
  @ApiProperty() isOpenForOrders: boolean;
  @ApiProperty({ description: 'Restaurant en activité, proposé dans les parcours publics.' }) isActive: boolean;
  @ApiProperty({ type: [OpeningHoursDto] }) openingHours: OpeningHoursDto[];
  @ApiProperty() isOpenNow: boolean;
  @ApiProperty({ type: String, nullable: true }) nextOpeningLabel: string | null;
}
export class RestaurantListDto {
  @ApiProperty({ type: [RestaurantDto] }) items: RestaurantDto[];
}
export class SlotDto {
  @ApiProperty() start: string;
  @ApiProperty() end: string;
  @ApiProperty() label: string;
  @ApiProperty() available: boolean;
}
export class SlotListDto {
  @ApiProperty() date: string;
  @ApiProperty({ type: [SlotDto] }) slots: SlotDto[];
}

export class OptionChoiceDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() priceDeltaCents: number;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Clé du format sélectionnable (groupe kind=format).' }) formatKey?: string | null;
  @ApiPropertyOptional({ type: 'object', additionalProperties: { type: 'integer', minimum: 0 }, nullable: true, description: 'Supplément par format en centimes ; remplace priceDeltaCents.' }) priceDeltaByFormat?: Record<string, number> | null;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() sortOrder: number;
}
export class OptionGroupDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ enum: ['standard', 'format'], default: 'standard' }) kind?: 'standard' | 'format';
  @ApiProperty() isRequired: boolean;
  @ApiProperty() minChoices: number;
  @ApiProperty() maxChoices: number;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ type: [OptionChoiceDto] }) choices: OptionChoiceDto[];
}
export class PriceFormatDto {
  @ApiProperty() name: string;
  @ApiProperty() priceCents: number;
}
export class ProductDto {
  @ApiProperty() id: string;
  @ApiProperty() categoryId: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: [String] }) ingredients: string[];
  @ApiProperty({ type: [String] }) allergens: string[];
  @ApiProperty() basePriceCents: number;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Prix minimum avec les options obligatoires, en centimes.' }) minimumPriceCents?: number | null;
  @ApiPropertyOptional({ type: [PriceFormatDto], nullable: true }) priceFormats?: PriceFormatDto[] | null;
  @ApiPropertyOptional({ type: Number, nullable: true }) menuNumber?: number | null;
  @ApiPropertyOptional({ type: Boolean, nullable: true, description: 'Marque « Viande halal » de la carte en ligne, commune aux deux restaurants ; aucun organisme de certification n’est nommé.' }) halalOnMenu?: boolean | null;
  @ApiProperty({ type: String, nullable: true }) imageUrl: string | null;
  @ApiProperty() isFeatured: boolean;
  @ApiProperty() isAvailable: boolean;
  @ApiPropertyOptional({ type: [String], description: 'Restaurants auxquels ce produit et ses tarifs sont rattachés.' }) restaurantIds?: string[];
  @ApiProperty() sortOrder: number;
  @ApiProperty({ type: [OptionGroupDto] }) optionGroups: OptionGroupDto[];
}
export class CategoryDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ type: [ProductDto] }) products: ProductDto[];
}
export class MenuDto {
  @ApiProperty({ type: [CategoryDto] }) categories: CategoryDto[];
}

export class OrderItemInputDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(100) productId: string;
  @ApiProperty() @IsInt() @Min(1) @Max(20) quantity: number;
  @ApiProperty({ type: [String], maxItems: 50 }) @IsArray() @ArrayMaxSize(50) @ArrayUnique() @IsString({ each: true }) @MaxLength(100, { each: true }) choiceIds: string[];
}
export class CreateOrderDto {
  @ApiPropertyOptional() @OptionalField() @IsUUID('4') clientRequestId?: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(100) restaurantId: string;
  @ApiProperty({ enum: ['DELIVERY', 'PICKUP'] }) @IsIn(['DELIVERY', 'PICKUP']) mode: 'DELIVERY' | 'PICKUP';
  @ApiProperty() @IsString() @MaxLength(40) @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/) slotStart: string;
  @ApiPropertyOptional() @OptionalField() @IsString() @MinLength(1) @MaxLength(100) addressId?: string;
  @ApiProperty() @Transform(trim) @IsString() @MaxLength(20) @Matches(/^(\+33|0)[1-9](\s?\d{2}){4}$/, { message: 'Numéro de téléphone invalide.' }) contactPhone: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) note?: string;
  @ApiProperty({ type: [OrderItemInputDto] }) @IsArray() @ArrayMinSize(1, { message: 'Votre panier est vide.' }) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => OrderItemInputDto) items: OrderItemInputDto[];
}
export class OrderItemChoiceDto {
  @ApiProperty() groupName: string;
  @ApiProperty() choiceName: string;
  @ApiProperty() priceDeltaCents: number;
}
export class OrderItemDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: String, nullable: true }) productId: string | null;
  @ApiProperty() productName: string;
  @ApiProperty({ type: String, nullable: true }) imageUrl: string | null;
  @ApiProperty() basePriceCents: number;
  @ApiProperty({ type: [OrderItemChoiceDto] }) choices: OrderItemChoiceDto[];
  @ApiProperty() unitPriceCents: number;
  @ApiProperty() quantity: number;
  @ApiProperty() lineTotalCents: number;
}
export class OrderRestaurantDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() city: string;
  @ApiProperty() phone: string;
}
export class DeliveryAddressDto {
  @ApiProperty() street: string;
  @ApiProperty() postalCode: string;
  @ApiProperty() city: string;
  @ApiProperty({ type: String, nullable: true }) instructions: string | null;
}
export class OrderDto {
  @ApiProperty() id: string;
  @ApiProperty() orderNumber: number;
  @ApiProperty() status: string;
  @ApiProperty() paymentStatus: string;
  @ApiProperty() mode: string;
  @ApiProperty({ type: OrderRestaurantDto }) restaurant: OrderRestaurantDto;
  @ApiProperty() slotStart: string;
  @ApiProperty() slotEnd: string;
  @ApiProperty({ type: DeliveryAddressDto, nullable: true }) deliveryAddress: DeliveryAddressDto | null;
  @ApiProperty() contactPhone: string;
  @ApiProperty() customerName: string;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ type: [OrderItemDto] }) items: OrderItemDto[];
  @ApiProperty() subtotalCents: number;
  @ApiProperty() supplementsCents: number;
  @ApiProperty() deliveryFeeCents: number;
  @ApiProperty() totalCents: number;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
export class OrderSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() orderNumber: number;
  @ApiProperty() status: string;
  @ApiProperty() paymentStatus: string;
  @ApiProperty() mode: string;
  @ApiProperty() restaurantName: string;
  @ApiProperty() slotStart: string;
  @ApiProperty() itemCount: number;
  @ApiProperty() totalCents: number;
  @ApiProperty({ type: String, nullable: true }) firstItemImageUrl: string | null;
  @ApiProperty() createdAt: string;
}
export class OrderSummaryListDto {
  @ApiProperty({ type: [OrderSummaryDto] }) items: OrderSummaryDto[];
}
export class OrderListDto {
  @ApiProperty({ type: [OrderDto] }) items: OrderDto[];
}
export class CheckoutResponseDto {
  @ApiProperty() checkoutUrl: string;
}
export class UpdateStatusDto {
  @ApiProperty({ enum: ['PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'] })
  @IsIn(['PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED']) status: string;
}

export class FavoritesDto {
  @ApiProperty({ type: [String] }) productIds: string[];
}
export class FavoriteToggleDto {
  @ApiProperty() productId: string;
  @ApiProperty() isFavorite: boolean;
}
export class AddressDto {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty() street: string;
  @ApiProperty() postalCode: string;
  @ApiProperty() city: string;
  @ApiProperty({ type: String, nullable: true }) instructions: string | null;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() createdAt: string;
}
export class AddressListDto {
  @ApiProperty({ type: [AddressDto] }) items: AddressDto[];
}
export class CreateAddressDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80) label: string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) street: string;
  @ApiProperty() @Matches(/^\d{5}$/, { message: 'Code postal invalide (5 chiffres).' }) postalCode: string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) city: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) instructions?: string;
  @ApiPropertyOptional() @OptionalField() @IsBoolean() isDefault?: boolean;
}
export class UpdateAddressDto {
  @ApiPropertyOptional() @OptionalField() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80) label?: string;
  @ApiPropertyOptional() @OptionalField() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) street?: string;
  @ApiPropertyOptional() @OptionalField() @Matches(/^\d{5}$/, { message: 'Code postal invalide (5 chiffres).' }) postalCode?: string;
  @ApiPropertyOptional() @OptionalField() @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) city?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) instructions?: string;
  @ApiPropertyOptional() @OptionalField() @IsBoolean() isDefault?: boolean;
}
export class SuccessDto {
  @ApiProperty() success: boolean;
}
