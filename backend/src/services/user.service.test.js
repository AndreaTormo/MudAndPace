jest.mock('../repositories/user.repository');
jest.mock('../repositories/access.token.repository');
jest.mock('../repositories/refresh.token.repository');
jest.mock('../repositories/cart.repository');
jest.mock('../repositories/cartItem.repository');
jest.mock('./checkout.service');
jest.mock('./profile.service');
jest.mock('./agentInternal.service');
jest.mock('../utils/passwrd');
jest.mock('bcryptjs', () => ({
  hash: jest.fn(async () => 'hashed-password')
}));

const userRepository = require('../repositories/user.repository');
const accessTokenRepository = require('../repositories/access.token.repository');
const refreshTokenRepository = require('../repositories/refresh.token.repository');
const { comparePassword } = require('../utils/passwrd');
const userService = require('./user.service');

const USER_ID = '507f1f77bcf86cd799439011';

function currentUser(overrides = {}) {
  return {
    _id: USER_ID,
    name: 'Usuario',
    email: 'user@example.com',
    role: 'USER',
    status: 'active',
    isActive: true,
    tokenVersion: 2,
    deleted_at: null,
    ...overrides
  };
}

beforeEach(() => {
  jest.clearAllMocks();

  const user = currentUser();
  userRepository.findById.mockResolvedValue(user);
  userRepository.findByIdWithPassword.mockResolvedValue({
    ...user,
    passwordHash: 'current-hash'
  });
  userRepository.emailExists.mockResolvedValue(false);
  userRepository.updateById.mockImplementation(async (_id, data) => ({ ...user, ...data }));
  userRepository.updateByIdAndBumpTokenVersion.mockImplementation(async (_id, data) => ({
    ...user,
    ...data,
    tokenVersion: user.tokenVersion + 1
  }));
  accessTokenRepository.deleteAllByUserId.mockResolvedValue({ deletedCount: 1 });
  refreshTokenRepository.deleteAllByUserId.mockResolvedValue({ deletedCount: 1 });
  comparePassword.mockResolvedValue(true);
});

describe('user.service.updateUser', () => {
  test('un USER no puede cambiar rol ni estado', async () => {
    await expect(
      userService.updateUser(USER_ID, { role: 'ADMIN' }, { id: USER_ID, role: 'USER' })
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    expect(userRepository.updateById).not.toHaveBeenCalled();
    expect(userRepository.updateByIdAndBumpTokenVersion).not.toHaveBeenCalled();
  });

  test('un ADMIN no puede desactivarse a sí mismo', async () => {
    const admin = currentUser({ role: 'ADMIN' });
    userRepository.findById.mockResolvedValue(admin);

    await expect(
      userService.updateUser(
        USER_ID,
        { isActive: false },
        { id: USER_ID, role: 'ADMIN' }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'ADMIN_SELF_LOCKOUT' });

    expect(userRepository.updateByIdAndBumpTokenVersion).not.toHaveBeenCalled();
  });

  test('exige currentPassword cuando el propio usuario cambia la contraseña', async () => {
    await expect(
      userService.updateUser(
        USER_ID,
        { password: 'NewPassword1' },
        { id: USER_ID, role: 'USER' }
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'CURRENT_PASSWORD_REQUIRED' });

    expect(userRepository.updateByIdAndBumpTokenVersion).not.toHaveBeenCalled();
  });

  test('rechaza una currentPassword incorrecta', async () => {
    comparePassword.mockResolvedValue(false);

    await expect(
      userService.updateUser(
        USER_ID,
        { password: 'NewPassword1', currentPassword: 'WrongPassword1' },
        { id: USER_ID, role: 'USER' }
      )
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_CURRENT_PASSWORD' });

    expect(userRepository.updateByIdAndBumpTokenVersion).not.toHaveBeenCalled();
  });

  test('al cambiar la contraseña incrementa tokenVersion y revoca los tokens', async () => {
    await userService.updateUser(
      USER_ID,
      { password: 'NewPassword1', currentPassword: 'CurrentPassword1' },
      { id: USER_ID, role: 'USER' }
    );

    expect(userRepository.updateByIdAndBumpTokenVersion).toHaveBeenCalledWith(
      USER_ID,
      expect.objectContaining({ passwordHash: 'hashed-password' })
    );
    expect(accessTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
    expect(refreshTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
  });

  test('un ADMIN puede cambiar el rol de otro usuario y se revocan sus sesiones', async () => {
    const target = currentUser({ role: 'USER' });
    userRepository.findById.mockResolvedValue(target);

    const updated = await userService.updateUser(
      USER_ID,
      { role: 'ADMIN' },
      { id: '507f1f77bcf86cd799439012', role: 'ADMIN' }
    );

    expect(updated.canManage).toBe(true);
    expect(userRepository.updateByIdAndBumpTokenVersion).toHaveBeenCalled();
    expect(accessTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
    expect(refreshTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
  });

  test('activar o desactivar actualiza el estado y revoca las sesiones', async () => {
    await userService.setActivation(
      USER_ID,
      false,
      { id: '507f1f77bcf86cd799439012', role: 'ADMIN' }
    );

    expect(userRepository.updateByIdAndBumpTokenVersion).toHaveBeenCalledWith(
      USER_ID,
      { isActive: false, status: 'inactive' }
    );
    expect(accessTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
    expect(refreshTokenRepository.deleteAllByUserId).toHaveBeenCalledWith(USER_ID);
  });

  test('un ADMIN no puede eliminar su propia cuenta', async () => {
    await expect(
      userService.softDeleteUser(USER_ID, { id: USER_ID, role: 'ADMIN' })
    ).rejects.toMatchObject({ statusCode: 409, code: 'ADMIN_SELF_LOCKOUT' });

    expect(userRepository.findByIdIncludingDeleted).not.toHaveBeenCalled();
  });
});
