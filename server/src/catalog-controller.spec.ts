import { CatalogController } from './controllers';

describe('active restaurant catalogue', () => {
  it('lists only active restaurants in the public selector', async () => {
    const prisma: any = { restaurant: { findMany: jest.fn().mockResolvedValue([]) } };
    await expect(new CatalogController(prisma, {} as any).restaurants()).resolves.toEqual({ items: [] });
    expect(prisma.restaurant.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
  });

  it('refuses the menu of a closed restaurant before reading any products', async () => {
    const prisma: any = { restaurant: { findFirst: jest.fn().mockResolvedValue(null) }, category: { findMany: jest.fn() } };
    await expect(new CatalogController(prisma, {} as any).menu('saint-avold')).rejects.toThrow('Restaurant introuvable');
    expect(prisma.restaurant.findFirst).toHaveBeenCalledWith({ where: { id: 'saint-avold', isActive: true }, select: { id: true } });
    expect(prisma.category.findMany).not.toHaveBeenCalled();
  });
});
