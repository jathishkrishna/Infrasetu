const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

async function sendLoginOtp({ email, name, code }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'InfraSetu Mangaluru';
  if (!apiKey || !senderEmail) {
    const error = new Error('Email delivery is not configured.');
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  const safeName = escapeHtml(name || 'there');
  const htmlContent = `<p>Hello ${safeName},</p><p>Your InfraSetu sign-in code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>This code expires in five minutes. Do not share it with anyone.</p>`;
  const textContent = `Hello ${name || 'there'},\n\nYour InfraSetu sign-in code is ${code}. It expires in five minutes. Do not share it with anyone.`;

  let response;
  try {
    response = await fetch(BREVO_SEND_URL, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        accept: 'application/json',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email, name: name || undefined }],
        subject: 'Your InfraSetu sign-in code',
        textContent,
        htmlContent
      }),
      signal: AbortSignal.timeout(10000)
    });
  } catch (_error) {
    const error = new Error('Could not reach the email service.');
    error.code = 'EMAIL_DELIVERY_FAILED';
    throw error;
  }

  if (!response.ok) {
    // Avoid logging the response body because provider errors can contain account details.
    console.error(`[auth] Brevo email request failed with HTTP ${response.status}`);
    const error = new Error('The email service could not send a code.');
    error.code = 'EMAIL_DELIVERY_FAILED';
    throw error;
  }
}

module.exports = { sendLoginOtp };
