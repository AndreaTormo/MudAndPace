const repository = require('../repositories/reference.repository');
const { AppError, normalizeAppError, slugify } = require('../utils/appError');
const { validateService } = require('../utils/validation');
const { buildMongoFilter, combineClauses, regexOr } = require('../utils/queryBuilder');
const {
  listCategoryQuerySchema,
  listHostQuerySchema,
  listLocationQuerySchema,
  referenceIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
  createHostSchema,
  updateHostSchema,
  createLocationSchema,
  updateLocationSchema
} = require('../validators/reference.validator');

const CATEGORY_FILTERS = [
  { param: 'search', build: (value) => ({ $text: { $search: value } }) },
  { param: 'slug', build: (value) => ({ slug: value }) },
  { param: 'status', build: (value) => ({ status: value }) },
  { param: 'isActive', build: (value) => ({ isActive: value }) }
];

const HOST_FILTERS = CATEGORY_FILTERS;

const LOCATION_FILTERS = [
  ...CATEGORY_FILTERS,
  { param: 'city', build: (value) => regexOr(['city'], value) },
  { param: 'country', build: (value) => regexOr(['country'], value) }
];

function normalizeReferenceQuery(input) {
  return {
    ...input,
    isActive: input.isActive !== undefined ? input.isActive : input.is_active,
    status: input.status === 'all' ? undefined : input.status
  };
}

function buildReferenceFilter(input, definitions) {
  const normalized = normalizeReferenceQuery(input);
  const explicitAudience = (
    input.isActive !== undefined ||
    input.is_active !== undefined ||
    input.status !== undefined
  );

  const clauses = [{ deleted_at: null }];
  if (!explicitAudience) {
    clauses.push({ isActive: true }, { status: 'active' });
  }
  clauses.push(buildMongoFilter(normalized, definitions));

  return combineClauses(clauses);
}

const REFERENCE_CONFIG = {
  categories: {
    label: 'Categoría',
    createSchema: createCategorySchema,
    updateSchema: updateCategorySchema
  },
  hosts: {
    label: 'Organizador',
    createSchema: createHostSchema,
    updateSchema: updateHostSchema
  },
  locations: {
    label: 'Ubicación',
    createSchema: createLocationSchema,
    updateSchema: updateLocationSchema
  }
};

function configFor(kind) {
  const config = REFERENCE_CONFIG[kind];
  if (!config) {
    throw new AppError('Tipo de referencia no válido', 400, 'INVALID_REFERENCE_KIND');
  }
  return config;
}

function cleanPayload(data) {
  const payload = { ...data };
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });
  return payload;
}

class ReferenceService {
  async listAdmin(kind) {
    try {
      configFor(kind);
      return await repository.findAllByKind(kind);
    } catch (error) { throw normalizeAppError(error); }
  }

  async create(kind, payload) {
    try {
      const config = configFor(kind);
      const input = validateService(config.createSchema, payload);
      const slug = input.slug || slugify(input.name);
      if (!slug) {
        throw new AppError('No se pudo generar un slug válido', 400, 'INVALID_SLUG');
      }
      if (await repository.slugExists(kind, slug)) {
        throw new AppError('Ya existe una referencia con ese slug', 409, 'SLUG_ALREADY_EXISTS');
      }
      return await repository.create(kind, { ...cleanPayload(input), slug, deleted_at: null });
    } catch (error) { throw normalizeAppError(error); }
  }

  async update(kind, rawId, payload) {
    try {
      const config = configFor(kind);
      const { id } = validateService(referenceIdParamsSchema, { id: rawId });
      const current = await repository.findById(kind, id);
      if (!current) {
        throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
      }

      const input = validateService(config.updateSchema, payload);
      const data = cleanPayload(input);
      if (input.slug !== undefined && input.slug !== current.slug) {
        if (await repository.slugExists(kind, input.slug, id)) {
          throw new AppError('Ya existe una referencia con ese slug', 409, 'SLUG_ALREADY_EXISTS');
        }
      }

      const updated = await repository.updateById(kind, id, data);
      if (!updated) {
        throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
      }
      return updated;
    } catch (error) { throw normalizeAppError(error); }
  }

  async remove(kind, rawId) {
    try {
      const config = configFor(kind);
      const { id } = validateService(referenceIdParamsSchema, { id: rawId });
      const current = await repository.findById(kind, id);
      if (!current) {
        throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
      }

      if (await repository.countEventsByReference(kind, id)) {
        const data = await repository.softDeleteById(kind, id);
        if (!data) {
          throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
        }
        return { mode: 'soft', data };
      }

      const data = await repository.hardDeleteById(kind, id);
      if (!data) {
        throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
      }
      return { mode: 'hard', data };
    } catch (error) { throw normalizeAppError(error); }
  }

  async restore(kind, rawId) {
    try {
      const config = configFor(kind);
      const { id } = validateService(referenceIdParamsSchema, { id: rawId });
      const deleted = await repository.findDeletedById(kind, id);
      if (!deleted) {
        throw new AppError(`${config.label} no está en la papelera`, 409, 'REFERENCE_NOT_DELETED');
      }
      const restored = await repository.restoreById(kind, id);
      if (!restored) {
        throw new AppError(`${config.label} no encontrada`, 404, 'REFERENCE_NOT_FOUND');
      }
      return restored;
    } catch (error) { throw normalizeAppError(error); }
  }

  async listCategories(query = {}) {
    try {
      const input = validateService(listCategoryQuerySchema, query);
      return await repository.findCategories(buildReferenceFilter(input, CATEGORY_FILTERS));
    } catch (error) { throw normalizeAppError(error); }
  }

  async listLocations(query = {}) {
    try {
      const input = validateService(listLocationQuerySchema, query);
      const filter = buildReferenceFilter(input, LOCATION_FILTERS);
      const unavailableIds = await repository.findUnavailableLocationIds();
      const finalFilter = unavailableIds.length
        ? combineClauses([filter, { _id: { $nin: unavailableIds } }])
        : filter;
      return await repository.findLocations(finalFilter);
    } catch (error) { throw normalizeAppError(error); }
  }

  async listHosts(query = {}) {
    try {
      const input = validateService(listHostQuerySchema, query);
      return await repository.findHosts(buildReferenceFilter(input, HOST_FILTERS));
    } catch (error) { throw normalizeAppError(error); }
  }
}

module.exports = new ReferenceService();
