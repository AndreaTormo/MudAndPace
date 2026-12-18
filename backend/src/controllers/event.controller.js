const service = require('../services/event.service');
const { sendSuccess } = require('../utils/response');

class EventController {
  async list(req, res, next) {
    try {
      const result = await service.list(req.query);
      return sendSuccess(res, {
        message: 'Eventos obtenidos correctamente',
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) { return next(error); }
  }

  async getById(req, res, next) {
    try {
      const event = await service.getById(req.params.id);
      return sendSuccess(res, { message: 'Evento obtenido correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async getBySlug(req, res, next) {
    try {
      const event = await service.getBySlug(req.params.slug);
      return sendSuccess(res, { message: 'Evento obtenido correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async create(req, res, next) {
    try {
      const event = await service.create(req.body);
      return sendSuccess(res, { status: 201, message: 'Evento creado correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async update(req, res, next) {
    try {
      const event = await service.update(req.params.id, req.body);
      return sendSuccess(res, { message: 'Evento actualizado correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async softDelete(req, res, next) {
    try {
      const event = await service.softDelete(req.params.id);
      return sendSuccess(res, { message: 'Evento eliminado correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async restore(req, res, next) {
    try {
      const event = await service.restore(req.params.id);
      return sendSuccess(res, { message: 'Evento restaurado correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async listDeleted(req, res, next) {
    try {
      const events = await service.listDeleted();
      return sendSuccess(res, { message: 'Eventos eliminados obtenidos correctamente', data: events });
    } catch (error) { return next(error); }
  }

  async hardDelete(req, res, next) {
    try {
      await service.hardDelete(req.params.id);
      return sendSuccess(res, { message: 'Evento eliminado definitivamente' });
    } catch (error) { return next(error); }
  }

  async publish(req, res, next) {
    try {
      const event = await service.publish(req.params.id);
      return sendSuccess(res, { message: 'Evento publicado correctamente', data: event });
    } catch (error) { return next(error); }
  }

  async unpublish(req, res, next) {
    try {
      const event = await service.unpublish(req.params.id);
      return sendSuccess(res, { message: 'Evento pasado a borrador correctamente', data: event });
    } catch (error) { return next(error); }
  }
}

module.exports = new EventController();
