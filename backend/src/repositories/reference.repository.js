const Category = require('../models/category.model');
const Host = require('../models/host.model');
const Location = require('../models/location.model');
const Event = require('../models/event.model');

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
}

module.exports = new ReferenceRepository();
