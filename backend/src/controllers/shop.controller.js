const shopService = require('../services/shop.service');
const { sendSuccess } = require('../utils/response');

function actorFrom(req) {
  return { userId: req.user?.id, role: req.user?.role };
}

class ShopController {
  async getCategories(req, res) {
    const data = await shopService.getCategories();
    return sendSuccess(res, { message: 'Categorías obtenidas correctamente', data });
  }

  async getHosts(req, res) {
    const data = await shopService.getHosts();
    return sendSuccess(res, { message: 'Hosts obtenidos correctamente', data });
  }

  async getLocations(req, res) {
    const data = await shopService.getLocations();
    return sendSuccess(res, { message: 'Ubicaciones obtenidas correctamente', data });
  }

  async getEvents(req, res) {
    const { data, pagination } = await shopService.getEvents(req.query, actorFrom(req));
    return sendSuccess(res, { message: 'Eventos obtenidos correctamente', data, pagination });
  }

  async getEventBySlug(req, res) {
    const data = await shopService.getEventBySlug(req.params.slug, actorFrom(req));
    return sendSuccess(res, { message: 'Evento obtenido correctamente', data });
  }

  async getDeparturesByEventSlug(req, res) {
    const data = await shopService.getDeparturesByEventSlug(req.params.slug, actorFrom(req));
    return sendSuccess(res, { message: 'Salidas obtenidas correctamente', data });
  }
}

module.exports = new ShopController();
