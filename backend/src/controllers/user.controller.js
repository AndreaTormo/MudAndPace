const userService = require('../services/user.service');
const { sendSuccess } = require('../utils/response');

class UserController {
  async register(req, res, next) {
    try {
      const result = await userService.registerUser(req.body);
      return sendSuccess(res, {
        status: 201,
        message: result.message,
        data: result.user
      });
    } catch (error) {
      return next(error);
    }
  }

  async create(req, res, next) {
    try {
      const user = await userService.createUser(req.body);
      return sendSuccess(res, {
        status: 201,
        message: 'Usuario creado correctamente',
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const users = await userService.getAllUsers(req.query);

      return sendSuccess(res, {
        message: 'Usuarios obtenidos correctamente',
        data: users
      });
    } catch (error) {
      return next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const user = await userService.getUserById(req.params.id);
      return sendSuccess(res, {
        message: 'Usuario obtenido correctamente',
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }

  async patch(req, res, next) {
    try {
      const user = await userService.updateUser(req.params.id, req.body, req.user);
      return sendSuccess(res, {
        message: 'Usuario actualizado correctamente',
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }

  async setActivation(req, res, next) {
    try {
      const isActive = req.body.isActive ?? req.body.is_active;
      const user = await userService.setActivation(req.params.id, isActive, req.user);
      return sendSuccess(res, {
        message: `Usuario ${isActive ? 'activado' : 'desactivado'} correctamente`,
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }

  async softDelete(req, res, next) {
    try {
      await userService.softDeleteUser(req.params.id, req.user);
      return sendSuccess(res, {
        message: 'Usuario eliminado correctamente',
        data: null
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new UserController();
