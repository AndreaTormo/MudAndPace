jest.mock('../repositories/reference.repository', () => ({
  findAllByKind: jest.fn(),
  findById: jest.fn(),
  findDeletedById: jest.fn(),
  slugExists: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  countEventsByReference: jest.fn(),
  softDeleteById: jest.fn(),
  restoreById: jest.fn(),
  hardDeleteById: jest.fn()
}));

const repository = require('../repositories/reference.repository');
const service = require('./reference.service');

const referenceId = '665a1b2c3d4e5f60718293f5';

describe('ReferenceService administration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a reference with a generated slug', async () => {
    const category = { _id: referenceId, name: 'Trail Running', slug: 'trail-running' };
    repository.slugExists.mockResolvedValue(false);
    repository.create.mockResolvedValue(category);

    await expect(
      service.create('categories', { name: 'Trail Running' })
    ).resolves.toBe(category);
    expect(repository.create).toHaveBeenCalledWith(
      'categories',
      expect.objectContaining({ name: 'Trail Running', slug: 'trail-running', deleted_at: null })
    );
  });

  it('soft-deletes a reference that is used by events', async () => {
    const category = { _id: referenceId };
    repository.findById.mockResolvedValue(category);
    repository.countEventsByReference.mockResolvedValue(1);
    repository.softDeleteById.mockResolvedValue({ ...category, status: 'inactive' });

    await expect(service.remove('categories', referenceId)).resolves.toMatchObject({
      mode: 'soft',
      data: { status: 'inactive' }
    });
    expect(repository.hardDeleteById).not.toHaveBeenCalled();
  });

  it('hard-deletes an unreferenced reference', async () => {
    const category = { _id: referenceId };
    repository.findById.mockResolvedValue(category);
    repository.countEventsByReference.mockResolvedValue(0);
    repository.hardDeleteById.mockResolvedValue(category);

    await expect(service.remove('categories', referenceId)).resolves.toMatchObject({
      mode: 'hard',
      data: category
    });
    expect(repository.softDeleteById).not.toHaveBeenCalled();
  });
});
