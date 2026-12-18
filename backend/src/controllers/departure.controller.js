const service = require('../services/departure.service');
const { sendSuccess } = require('../utils/response');

class DepartureController {
  async list(req, res, next) {
    try {
      const departures = await service.getAll(req.query);
      return sendSuccess(res, { message: 'Salidas obtenidas correctamente', data: departures });
    } catch (error) { return next(error); }
  }

  async listByEvent(req, res, next) {
    try {
      const departures = await service.getByEvent(req.params.eventId, req.query);
      return sendSuccess(res, { message: 'Salidas obtenidas correctamente', data: departures });
    } catch (error) { return next(error); }
  }

  async getById(req, res, next) {
    try {
      const departure = await service.getById(req.params.id);
      return sendSuccess(res, { message: 'Salida obtenida correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async create(req, res, next) {
    try {
      const departure = await service.create(req.body);
      return sendSuccess(res, { status: 201, message: 'Salida creada correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async createForEvent(req, res, next) {
    try {
      const departure = await service.create(req.body, { eventId: req.params.eventId });
      return sendSuccess(res, { status: 201, message: 'Salida creada correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async update(req, res, next) {
    try {
      const departure = await service.update(req.params.id, req.body);
      return sendSuccess(res, { message: 'Salida actualizada correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async setActivation(req, res, next) {
    try {
      const departure = await service.setActivation(req.params.id, req.body);
      return sendSuccess(res, { message: 'Estado de la salida actualizado correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async softDelete(req, res, next) {
    try {
      const departure = await service.softDelete(req.params.id);
      return sendSuccess(res, { message: 'Salida eliminada correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async restore(req, res, next) {
    try {
      const departure = await service.restore(req.params.id);
      return sendSuccess(res, { message: 'Salida restaurada correctamente', data: departure });
    } catch (error) { return next(error); }
  }

  async listDeleted(req, res, next) {
    try {
      const departures = await service.getDeleted();
      return sendSuccess(res, { message: 'Salidas eliminadas obtenidas correctamente', data: departures });
    } catch (error) { return next(error); }
  }

  async hardDelete(req, res, next) {
    try {
      await service.hardDelete(req.params.id);
      return sendSuccess(res, { message: 'Salida eliminada definitivamente' });
    } catch (error) { return next(error); }
  }
}

module.exports = new DepartureController();
