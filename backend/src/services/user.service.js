const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/user.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cartItem.repository');
const checkoutService = require('./checkout.service');
const profileService = require('./profile.service');
const agentInternal = require('./agentInternal.service');
const { AppError, normalizeAppError } = require('../utils/appError');
const { toPublicUser } = require('../utils/publicUser');
const { buildUserFilter } = require('../utils/userQuery');
const { validateService } = require('../utils/validation');
const { comparePassword } = require('../utils/passwrd');
const { registerSchema } = require('../validators/auth.validator');
const {
  createUserSchema,
  updateUserSchema,
  objectIdSchema,
  listUserQuerySchema
} = require('../validators/user.validator');
const { profileFieldKeys } = require('../validators/profile.validator');

const BCRYPT_ROUNDS = 12;
const REGISTER_GENERIC_MESSAGE =
  'Si el correo está disponible, la cuenta se habrá creado correctamente.';

function validateId(id) {
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success || !mongoose.isValidObjectId(id)) {
    throw new AppError('ID de usuario inválido', 400, 'INVALID_ID');
  }
  return id;
}

async function findUserOrFail(id) {
  const user = await userRepository.findById(id);
  if (!user) throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
  return user;
}

function pickProfileFields(input) {
  return profileFieldKeys.reduce((profile, key) => {
    if (input[key] !== undefined) profile[key] = input[key];
    return profile;
  }, {});
}

class UserService {
  async #rollbackUser(user) {
    if (!user) return;

    try {
      await profileService.hardDeleteByUserId(user._id);
      await userRepository.hardDeleteById(user._id);
    } catch (cleanupError) {
      console.error('No se pudo revertir la creación del usuario', cleanupError);
    }
  }

  async registerUser(payload) {
    let user;

    try {
      const input = validateService(registerSchema, payload);
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      const emailExists = await userRepository.existsByEmail(input.email);

      if (emailExists) {
        return { message: REGISTER_GENERIC_MESSAGE };
      }

      user = await userRepository.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'USER',
        status: 'active',
        isActive: true,
        emailVerified: true,
        tokenVersion: 0,
        deleted_at: null
      });

      await profileService.createProfileForUser(user._id, pickProfileFields(input));

      void agentInternal
        .notifyWelcome({
          userId: String(user._id),
          name: user.name,
          email: user.email
        })
        .catch((error) =>
          console.error('No se pudo encolar el correo de bienvenida:', error.message)
        );

      return { message: REGISTER_GENERIC_MESSAGE };
    } catch (error) {
      await this.#rollbackUser(user);
      if (error?.code === 11000) {
        return { message: REGISTER_GENERIC_MESSAGE };
      }
      throw normalizeAppError(error);
    }
  }

  async createUser(payload) {
    let user;

    try {
      const input = validateService(createUserSchema, payload);

      if (await userRepository.existsByEmail(input.email)) {
        throw new AppError('Ya existe un usuario con ese email', 409, 'EMAIL_ALREADY_EXISTS');
      }

      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

      user = await userRepository.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role || 'USER',
        status: input.status || 'active',
        isActive: input.isActive ?? true,
        emailVerified: true,
        tokenVersion: 0,
        deleted_at: null
      });

      const profile = await profileService.createProfileForUser(user._id, pickProfileFields(input));
      return toPublicUser(user, profile);
    } catch (error) {
      await this.#rollbackUser(user);
      throw normalizeAppError(error);
    }
  }

  async getAllUsers(query = {}) {
    try {
      const input = validateService(listUserQuerySchema, query);
      const users = await userRepository.findAll(buildUserFilter(input));
      return users.map((user) => toPublicUser(user));
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async getUserById(id) {
    try {
      validateId(id);
      const user = await findUserOrFail(id);
      return toPublicUser(user);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async updateUser(id, payload, actor = null) {
    try {
      validateId(id);
      const current = await findUserOrFail(id);
      const input = validateService(updateUserSchema, payload);
      const actorIsAdmin = actor?.role === 'ADMIN';
      const isSelf = Boolean(actor && String(actor.id) === String(id));

      if (actor && !actorIsAdmin) {
        if (input.role !== undefined || input.status !== undefined || input.isActive !== undefined) {
          throw new AppError(
            'You do not have permission to change the role or status',
            403,
            'FORBIDDEN'
          );
        }
      }

      if (isSelf && actorIsAdmin) {
        const requestedDemotion = input.role !== undefined && input.role !== 'ADMIN';
        const requestedDeactivation =
          input.isActive === false ||
          (input.status !== undefined && input.status !== 'active');

        if (requestedDemotion || requestedDeactivation) {
          throw new AppError(
            'An admin cannot deactivate or demote their own account',
            409,
            'ADMIN_SELF_LOCKOUT'
          );
        }
      }

      if (input.email && input.email !== current.email) {
        if (await userRepository.emailExists(input.email, id)) {
          throw new AppError('Ya existe un usuario con ese email', 409, 'EMAIL_ALREADY_EXISTS');
        }
      }

      const passwordChanged = Boolean(input.password);

      if (passwordChanged && isSelf) {
        if (!input.currentPassword) {
          throw new AppError(
            'Current password is required to change the password',
            400,
            'CURRENT_PASSWORD_REQUIRED'
          );
        }

        const target = await userRepository.findByIdWithPassword(id);
        if (!target || !(await comparePassword(input.currentPassword, target.passwordHash))) {
          throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
        }
      }

      const data = { ...input };
      delete data.currentPassword;

      if (passwordChanged) {
        data.passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
        delete data.password;
      }

      const roleChanged = input.role !== undefined && input.role !== current.role;
      const statusChanged = input.status !== undefined && input.status !== current.status;
      const activationChanged =
        input.isActive !== undefined && Boolean(input.isActive) !== Boolean(current.isActive);
      const shouldRevokeSessions =
        passwordChanged || roleChanged || statusChanged || activationChanged;

      const updated = shouldRevokeSessions
        ? await userRepository.updateByIdAndBumpTokenVersion(id, data)
        : await userRepository.updateById(id, data);

      if (!updated) {
        throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
      }

      if (shouldRevokeSessions) {
        await Promise.all([
          accessTokenRepository.deleteAllByUserId(id),
          refreshTokenRepository.deleteAllByUserId(id)
        ]);
      }

      return toPublicUser(updated);
    } catch (error) {
      throw normalizeAppError(error);
    }
  }

  async setActivation(id, isActive, actor = null) {
    return this.updateUser(id, { isActive, status: isActive ? 'active' : 'inactive' }, actor);
  }

  async softDeleteUser(id, actor = null) {
    try {
      validateId(id);
      if (actor?.role === 'ADMIN' && String(actor.id) === String(id)) {
        throw new AppError(
          'An admin cannot delete their own account',
          409,
          'ADMIN_SELF_LOCKOUT'
        );
      }

      const existing = await userRepository.findByIdIncludingDeleted(id);
      if (!existing) {
        throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
      }

      if (existing.deleted_at) {
        return { alreadyDeleted: true };
      }

      await userRepository.softDeleteById(id);
      await profileService.softDeleteByUserId(id);
      await accessTokenRepository.deleteAllByUserId(id);
      await refreshTokenRepository.deleteAllByUserId(id);
      const cart = await cartRepository.getOrCreateByUserId(id);
      if (cart) {
        await cartItemRepository.clearByCart(cart._id);
      }
      await checkoutService.cancelPendingOrdersByUser(id);

      return { alreadyDeleted: false };
    } catch (error) {
      throw normalizeAppError(error);
    }
  }
}

module.exports = new UserService();
