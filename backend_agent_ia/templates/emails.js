function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title, content) {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2933;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f5f7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:#0f766e;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;">
                MudAndPace
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.6;">
                ${content}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background:#f8fafc;color:#64748b;font-size:12px;">
                Este mensaje se ha enviado automáticamente. No respondas a este correo.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function welcomeEmail({ name }) {
  const safeName = escapeHtml(name || 'corredor');
  return {
    subject: 'Bienvenido a MudAndPace',
    html: layout(
      'Bienvenido a MudAndPace',
      `<p>Hola <strong>${safeName}</strong>,</p>
       <p>Tu cuenta en MudAndPace ya está lista. Ahora puedes descubrir carreras de trail, consultar salidas y compartir tu experiencia con la comunidad.</p>
       <p>¡Nos vemos en la montaña!</p>
       <p style="margin-top:28px;">El equipo de MudAndPace</p>`
    )
  };
}

function passwordResetEmail({ code }) {
  const safeCode = escapeHtml(code);
  return {
    subject: 'Código para restablecer tu contraseña',
    html: layout(
      'Restablecer contraseña',
      `<p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta.</p>
       <p>Tu código de verificación es:</p>
       <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:20px 0;color:#0f766e;">${safeCode}</p>
       <p>El código caduca en 10 minutos. Si no has solicitado este cambio, puedes ignorar este correo.</p>`
    )
  };
}

function loginOtpEmail({ code }) {
  const safeCode = escapeHtml(code);
  return {
    subject: 'Código de verificación para iniciar sesión',
    html: layout(
      'Verificación de inicio de sesión',
      `<p>Detectamos varios intentos de acceso a tu cuenta. Para continuar, introduce este código:</p>
       <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:20px 0;color:#0f766e;">${safeCode}</p>
       <p>El código caduca en 5 minutos. Si no has intentado iniciar sesión, te recomendamos cambiar tu contraseña.</p>`
    )
  };
}

module.exports = { welcomeEmail, passwordResetEmail, loginOtpEmail };
