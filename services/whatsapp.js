// ═══════════════════════════════════════════════════════════
//  services/whatsapp.js
//  Comunicación directa con la WhatsApp Business Cloud API
// ═══════════════════════════════════════════════════════════

const axios = require("axios");

const BASE_URL = "https://graph.facebook.com/v19.0";

/**
 * Envía un mensaje de texto a un número de WhatsApp.
 * @param {string} to      - Número en formato internacional sin '+' (ej: "34612345678")
 * @param {string} message - Texto del mensaje
 */
async function sendMessage(to, message) {
  const phoneId = process.env.WA_PHONE_NUMBER_ID;
  const apiKey  = process.env.WA_API_KEY;

  if (!phoneId || !apiKey) {
    throw new Error("WA_PHONE_NUMBER_ID o WA_API_KEY no configurados en .env");
  }

  // Normalizar número: quitar espacios, +, guiones
  const normalizedTo = to.replace(/[\s+\-()]/g, "");

  const payload = {
    messaging_product: "whatsapp",
    recipient_type:    "individual",
    to:                normalizedTo,
    type:              "text",
    text: {
      preview_url: false,
      body:        message,
    },
  };

  const response = await axios.post(
    `${BASE_URL}/${phoneId}/messages`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data;
}

/**
 * Envía un mensaje con botones de respuesta rápida.
 * @param {string}   to      - Número destino
 * @param {string}   body    - Texto principal
 * @param {Array}    buttons - Array de {id, title} (máx 3)
 */
async function sendButtons(to, body, buttons) {
  const phoneId = process.env.WA_PHONE_NUMBER_ID;
  const apiKey  = process.env.WA_API_KEY;
  const normalizedTo = to.replace(/[\s+\-()]/g, "");

  const payload = {
    messaging_product: "whatsapp",
    recipient_type:    "individual",
    to:                normalizedTo,
    type:              "interactive",
    interactive: {
      type: "button",
      body: { text: body },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type:  "reply",
          reply: { id: b.id, title: b.title },
        })),
      },
    },
  };

  const response = await axios.post(
    `${BASE_URL}/${phoneId}/messages`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data;
}

/**
 * Marca un mensaje como leído.
 * @param {string} messageId - ID del mensaje recibido
 */
async function markAsRead(messageId) {
  const phoneId = process.env.WA_PHONE_NUMBER_ID;
  const apiKey  = process.env.WA_API_KEY;

  await axios.post(
    `${BASE_URL}/${phoneId}/messages`,
    { messaging_product: "whatsapp", status: "read", message_id: messageId },
    { headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" } }
  );
}

module.exports = { sendMessage, sendButtons, markAsRead };
