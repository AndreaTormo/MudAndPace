const service = require('../services/rating.service');
const { sendSuccess } = require('../utils/response');

function actorFrom(req) {
  return req.user ? { userId: req.user.id, role: req.user.role } : {};
}

class RatingController {
  async getForDeparture(req, res, next) {
    try {
      const data = await service.getForDeparture(req.params.departureId, actorFrom(req));
      return sendSuccess(res, {
        message: 'Valoración obtenida correctamente',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async upsert(req, res, next) {
    try {
      const data = await service.upsert(req.params.departureId, req.body, actorFrom(req));
      return sendSuccess(res, {
        message: 'Valoración guardada correctamente',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const data = await service.remove(req.params.departureId, actorFrom(req));
      return sendSuccess(res, {
        message: 'Valoración eliminada correctamente',
        data
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new RatingController();
