async function sendOtpTemplate({ to, code }) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const version = process.env.WHATSAPP_API_VERSION || 'v23.0';
  const templateName = process.env.WHATSAPP_OTP_TEMPLATE_NAME || 'login_otp';
  const language = process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'es';

  if (!token || !phoneNumberId) {
    console.warn('WhatsApp no está configurado: faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID.');
    return { success: false, skipped: true };
  }

  const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: language },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: String(code) }]
            }
          ]
        }
      }),
      signal: AbortSignal.timeout(10000)
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      console.error('WhatsApp Cloud API devolvió un error:', response.status, payload);
      return { success: false, status: response.status, error: payload };
    }

    return { success: true, data: payload };
  } catch (error) {
    console.error('Error enviando WhatsApp:', error.message);
    return { success: false, error: error.message };
  }
}

module.exports = { sendOtpTemplate };
