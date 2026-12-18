const emailService = require('../services/emailService');
const passwordResetService = require('../services/passwordReset.service');
const loginOtpService = require('../services/loginOtp.service');

class InternalAuthController {
  async welcome(req, res, next) {
    try {
      const { name, email } = req.body;

      void emailService
        .sendWelcomeEmail({ name, email })
        .catch((error) => console.error('No se pudo enviar el correo de bienvenida:', error.message));

      return res.status(202).json({
        success: true,
        message: 'Correo de bienvenida en cola'
      });
    } catch (error) {
      return next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const result = await passwordResetService.requestReset(req.body.email);

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {}
      });
    } catch (error) {
      return next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const result = await passwordResetService.resetPassword(
        req.body.email,
        req.body.code,
        req.body.password
      );

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {}
      });
    } catch (error) {
      return next(error);
    }
  }

  async loginFailure(req, res, next) {
    try {
      const data = await loginOtpService.registerFailure({
        ...req.body,
        ip: req.body.ip || req.ip
      });

      return res.status(200).json({
        success: true,
        message: data.otpRequired
          ? 'Se requiere verificación adicional'
          : 'Intento fallido registrado',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async loginSuccess(req, res, next) {
    try {
      const data = await loginOtpService.registerSuccess({
        ...req.body,
        ip: req.body.ip || req.ip
      });

      return res.status(200).json({
        success: true,
        message: 'Contadores de acceso reiniciados',
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async verifyLoginOtp(req, res, next) {
    try {
      const data = await loginOtpService.verify({
        ...req.body,
        ip: req.body.ip || req.ip
      });

      return res.status(200).json({
        success: true,
        message: 'Código verificado correctamente',
        data
      });
    } catch (error) {
      return next(error);
    }
  }
}

module.exports = new InternalAuthController();
