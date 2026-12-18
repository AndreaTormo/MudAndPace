const { welcomeEmail, passwordResetEmail, loginOtpEmail } = require('../templates/emails');

let client = null;

function fromAddress() {
  return process.env.RESEND_FROM_EMAIL || 'MudAndPace <no-reply@mudandpace.com>';
}

function getClient() {
  if (!process.env.RESEND_API_KEY) return null;
  if (!client) {
    const { Resend } = require('resend');
    client = new Resend(process.env.RESEND_API_KEY);
  }
  return client;
}

async function send({ to, subject, html }) {
  const resend = getClient();

  if (!resend) {
    console.warn('RESEND_API_KEY no está definida: no se enviará el correo.');
    return { success: false, skipped: true };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: fromAddress(),
      to: Array.isArray(to) ? to : [to],
      subject,
      html
    });

    if (error) {
      console.error('Resend devolvió un error:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Error enviando correo con Resend:', error.message);
    return { success: false, error: error.message };
  }
}

function sendWelcomeEmail({ name, email }) {
  const { subject, html } = welcomeEmail({ name });
  return send({ to: email, subject, html });
}

function sendPasswordResetOtp(email, code) {
  const { subject, html } = passwordResetEmail({ code });
  return send({ to: email, subject, html });
}

function sendLoginOtpEmail(email, code) {
  const { subject, html } = loginOtpEmail({ code });
  return send({ to: email, subject, html });
}

module.exports = {
  sendWelcomeEmail,
  sendPasswordResetOtp,
  sendLoginOtpEmail
};
