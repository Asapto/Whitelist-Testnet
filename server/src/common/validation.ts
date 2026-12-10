import { registerDecorator, ValidateIf, ValidationOptions } from 'class-validator';
import { BadRequestException, Injectable, Optional, PipeTransform } from '@nestjs/common';

/** Optional only when omitted; null must not bypass validation of non-null database fields. */
export const OptionalField = () => ValidateIf((_object, value: unknown) => value !== undefined);

@Injectable()
export class OpaqueIdPipe implements PipeTransform {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) throw new BadRequestException('Identifiant invalide.');
    return value;
  }
}

@Injectable()
export class DateStringPipe implements PipeTransform {
  constructor(@Optional() private readonly optional = false) {}
  transform(value: unknown): string | undefined {
    if (this.optional && value === undefined) return undefined;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Date invalide.');
    const parsed = new Date(value + 'T12:00:00Z');
    if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new BadRequestException('Date invalide.');
    return value;
  }
}

/** bcrypt only reads 72 bytes: reject longer passwords instead of truncating them. */
export function MaxUtf8Bytes(max: number, options?: ValidationOptions): PropertyDecorator {
  return (target, key) => registerDecorator({
    name: 'maxUtf8Bytes', target: target.constructor, propertyName: String(key), constraints: [max],
    options: options || { message: 'Le mot de passe est trop long.' },
    validator: { validate: (value: unknown) => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max },
  });
}
