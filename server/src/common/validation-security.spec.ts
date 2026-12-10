import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAddressDto, CreateOrderDto, SignupDto, UpdateAddressDto, UpdateProfileDto } from '../dto';
import { DateStringPipe, OpaqueIdPipe } from './validation';

describe('Limites des entrées API', () => {
  it('refuse noms vides et mots de passe tronqués par bcrypt, même en Unicode', async () => {
    const base = { name: 'Camille Test', email: 'test@example.test', password: 'a-valid-test-password' };
    expect(await validate(plainToInstance(SignupDto, base))).toEqual([]);
    for (const input of [{ ...base, name: '  ' }, { ...base, password: 'é'.repeat(40) }, { ...base, password: 'a'.repeat(73) }, { ...base, email: 'a'.repeat(255) + '@example.test' }]) {
      expect((await validate(plainToInstance(SignupDto, input))).length).toBeGreaterThan(0);
    }
  });

  it('refuse tableaux excessifs, choix dupliqués, mauvais téléphone et dates sans heure', async () => {
    const base = { restaurantId: 'forbach', mode: 'PICKUP', slotStart: '2026-12-09T18:00:00.000Z', contactPhone: '0612345678', items: [{ productId: 'reine', quantity: 1, choiceIds: ['reine--pate--fine'] }] };
    expect(await validate(plainToInstance(CreateOrderDto, base))).toEqual([]);
    for (const input of [{ ...base, items: Array(51).fill(base.items[0]) }, { ...base, contactPhone: 'not-a-phone' }, { ...base, slotStart: '2026-12-09' }, { ...base, items: [{ ...base.items[0], choiceIds: ['duplicate', 'duplicate'] }] }, { ...base, items: [{ ...base.items[0], quantity: -1 }] }]) {
      expect((await validate(plainToInstance(CreateOrderDto, input))).length).toBeGreaterThan(0);
    }
  });

  it('null ne contourne pas la validation des champs de base non nullables', async () => {
    for (const input of [{ label: null }, { street: '' }, { city: null }, { isDefault: null }]) expect((await validate(plainToInstance(UpdateAddressDto, input))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(CreateAddressDto, { label: 'Maison', street: '1 rue du Test', city: 'Forbach', postalCode: '57600', instructions: 'x'.repeat(301) }))).length).toBeGreaterThan(0);
    expect((await validate(plainToInstance(UpdateProfileDto, { name: null }))).length).toBeGreaterThan(0);
  });

  it('IDs et jours calendaires sont bornés et réellement valides', () => {
    const id = new OpaqueIdPipe(), day = new DateStringPipe();
    expect(id.transform('margherita--pate--fine')).toBe('margherita--pate--fine');
    for (const value of [undefined, '../secret', 'a'.repeat(101)]) expect(() => id.transform(value)).toThrow();
    expect(day.transform('2028-02-29')).toBe('2028-02-29');
    for (const value of [undefined, '2026-02-29', '2026-02-31', '2026-13-01']) expect(() => day.transform(value)).toThrow();
    expect(new DateStringPipe(true).transform(undefined)).toBeUndefined();
  });
});
