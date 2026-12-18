const service = require('../services/reference.service');
const { sendSuccess } = require('../utils/response');

const LABELS = {
  categories: 'Categorías',
  hosts: 'Organizadores',
  locations: 'Ubicaciones'
};

function singular(kind) {
  return {
    categories: 'Categoría',
    hosts: 'Organizador',
    locations: 'Ubicación'
  }[kind];
}

class ReferenceController {
  async listCategories(req, res, next) {
    try {
      const data = await service.listCategories(req.query);
      return sendSuccess(res, { message: 'Categorías obtenidas correctamente', data });
    } catch (error) { return next(error); }
  }

  async listLocations(req, res, next) {
    try {
      const data = await service.listLocations(req.query);
      return sendSuccess(res, { message: 'Ubicaciones obtenidas correctamente', data });
    } catch (error) { return next(error); }
  }

  async listHosts(req, res, next) {
    try {
      const data = await service.listHosts(req.query);
      return sendSuccess(res, { message: 'Organizadores obtenidos correctamente', data });
    } catch (error) { return next(error); }
  }

  async listAdmin(req, res, next) {
    try {
      const kind = res.locals.referenceKind;
      const data = await service.listAdmin(kind);
      return sendSuccess(res, {
        message: `${LABELS[kind]} obtenidos correctamente`,
        data
      });
    } catch (error) { return next(error); }
  }

  async create(req, res, next) {
    try {
      const kind = res.locals.referenceKind;
      const data = await service.create(kind, req.body);
      return sendSuccess(res, {
        status: 201,
        message: `${singular(kind)} creado correctamente`,
        data
      });
    } catch (error) { return next(error); }
  }

  async update(req, res, next) {
    try {
      const kind = res.locals.referenceKind;
      const data = await service.update(kind, req.params.id, req.body);
      return sendSuccess(res, {
        message: `${singular(kind)} actualizado correctamente`,
        data
      });
    } catch (error) { return next(error); }
  }

  async remove(req, res, next) {
    try {
      const kind = res.locals.referenceKind;
      const result = await service.remove(kind, req.params.id);
      return sendSuccess(res, {
        message:
          result.mode === 'soft'
            ? `${singular(kind)} desactivado porque tiene eventos asociados`
            : `${singular(kind)} eliminado correctamente`,
        data: result
      });
    } catch (error) { return next(error); }
  }

  async restore(req, res, next) {
    try {
      const kind = res.locals.referenceKind;
      const data = await service.restore(kind, req.params.id);
      return sendSuccess(res, {
        message: `${singular(kind)} restaurado correctamente`,
        data
      });
    } catch (error) { return next(error); }
  }
}

module.exports = new ReferenceController();
