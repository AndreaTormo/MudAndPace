const Category = require('../models/category.model');
const Host = require('../models/host.model');
const Location = require('../models/location.model');
const Event = require('../models/event.model');

const MODELS = {
  categories: Category,
  hosts: Host,
  locations: Location
};

const EVENT_FIELDS = {
  categories: 'categoryId',
  hosts: 'hostId',
  locations: 'locationId'
};

function modelFor(kind) {
  const model = MODELS[kind];
  if (!model) {
    throw new Error(`Tipo de referencia no válido: ${kind}`);
  }
  return model;
}

class ReferenceRepository {
  async findCategories(filters = {}) {
    return Category.find(filters).select('name slug').sort({ name: 1 });
  }

  async findHosts(filters = {}) {
    return Host.find(filters).select('name slug').sort({ name: 1 });
  }

  async findLocations(filters = {}) {
    return Location.find(filters).select('name slug city country coordinates').sort({ name: 1 });
  }

  async findCategoryIdsBySlugs(slugs = []) {
    if (!Array.isArray(slugs) || slugs.length === 0) return [];
    return Category.find({ slug: { $in: slugs }, deleted_at: null }).distinct('_id');
  }

  async findHostIdsBySlugs(slugs = []) {
    if (!Array.isArray(slugs) || slugs.length === 0) return [];
    return Host.find({ slug: { $in: slugs }, deleted_at: null }).distinct('_id');
  }

  async findLocationIdsBySlugs(slugs = []) {
    if (!Array.isArray(slugs) || slugs.length === 0) return [];
    return Location.find({ slug: { $in: slugs }, deleted_at: null }).distinct('_id');
  }

  async findAvailableCategoryById(id) {
    return Category.findOne({ _id: id, deleted_at: null, isActive: true, status: 'active' }).select('_id');
  }

  async findAvailableHostById(id) {
    return Host.findOne({ _id: id, deleted_at: null, isActive: true, status: 'active' }).select('_id');
  }

  async findAvailableLocationById(id) {
    return Location.findOne({ _id: id, deleted_at: null, isActive: true, status: 'active' }).select('_id');
  }

  async findUnavailableLocationIds() {
    const [referenced, active] = await Promise.all([
      Event.distinct('locationId'),
      Event.distinct('locationId', { deleted_at: null, isActive: true })
    ]);
    const activeIds = new Set(active.map((id) => String(id)));
    return referenced.filter((id) => id && !activeIds.has(String(id)));
  }

  async isLocationAvailableForNewEvent(id) {
    const [total, active] = await Promise.all([
      Event.countDocuments({ locationId: id }),
      Event.countDocuments({ locationId: id, deleted_at: null, isActive: true })
    ]);
    return total === 0 || active > 0;
  }

  async findAllByKind(kind) {
    return modelFor(kind).find({ deleted_at: null }).sort({ name: 1 });
  }

  async findById(kind, id, { includeDeleted = false } = {}) {
    const query = { _id: id };
    if (!includeDeleted) query.deleted_at = null;
    return modelFor(kind).findOne(query);
  }

  async findDeletedById(kind, id) {
    return modelFor(kind).findOne({ _id: id, deleted_at: { $ne: null } });
  }

  async slugExists(kind, slug, excludeId = null) {
    const query = { slug, deleted_at: null };
    if (excludeId) query._id = { $ne: excludeId };
    return Boolean(await modelFor(kind).exists(query));
  }

  async create(kind, data) {
    return modelFor(kind).create(data);
  }

  async updateById(kind, id, data) {
    return modelFor(kind).findOneAndUpdate(
      { _id: id, deleted_at: null },
      { $set: data },
      { new: true, runValidators: true }
    );
  }

  async countEventsByReference(kind, id) {
    const field = EVENT_FIELDS[kind];
    return Event.countDocuments({ [field]: id });
  }

  async softDeleteById(kind, id) {
    return modelFor(kind).findOneAndUpdate(
      { _id: id, deleted_at: null },
      { $set: { deleted_at: new Date(), isActive: false, status: 'inactive' } },
      { new: true }
    );
  }

  async restoreById(kind, id) {
    return modelFor(kind).findOneAndUpdate(
      { _id: id, deleted_at: { $ne: null } },
      { $set: { deleted_at: null, isActive: true, status: 'active' } },
      { new: true }
    );
  }

  async hardDeleteById(kind, id) {
    return modelFor(kind).findOneAndDelete({ _id: id });
  }
}

module.exports = new ReferenceRepository();
