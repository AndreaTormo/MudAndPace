const service = require('../services/comment.service');
const { sendSuccess } = require('../utils/response');

function actorFrom(req) {
  return req.user ? { userId: req.user.id, role: req.user.role } : {};
}

class CommentController {
  async listByDeparture(req, res, next) {
    try {
      const result = await service.listByDeparture(req.params.departureId, req.query, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentarios obtenidos correctamente',
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      return next(error);
    }
  }

  async listAll(req, res, next) {
    try {
      const result = await service.listAll(req.query, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentarios obtenidos correctamente',
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      return next(error);
    }
  }

  async create(req, res, next) {
    try {
      const comment = await service.create(req.params.departureId, req.body, actorFrom(req));
      return sendSuccess(res, {
        status: 201,
        message: 'Comentario creado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }

  async update(req, res, next) {
    try {
      const comment = await service.update(req.params.id, req.body, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentario actualizado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const comment = await service.remove(req.params.id, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentario eliminado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }

  async setStatus(req, res, next) {
    try {
      const comment = await service.setStatus(req.params.id, req.body, actorFrom(req));
      return sendSuccess(res, {
        message: 'Estado del comentario actualizado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }

  async report(req, res, next) {
    try {
      const comment = await service.report(req.params.id, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentario reportado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }

  async listDeleted(req, res, next) {
    try {
      const result = await service.listDeleted(req.query, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentarios eliminados obtenidos correctamente',
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      return next(error);
    }
  }

  async restore(req, res, next) {
    try {
      const comment = await service.restore(req.params.id, actorFrom(req));
      return sendSuccess(res, {
        message: 'Comentario restaurado correctamente',
        data: comment
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new CommentController();
