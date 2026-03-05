// ═══════════════════════════════════════════════════════════
//  WA Auto — Servidor Node.js + Express
//  WhatsApp Business Cloud API (Meta)
// ═══════════════════════════════════════════════════════════

require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const cron    = require("node-cron");

const whatsappService = require("./services/whatsapp");
const store           = require("./store");

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ──────────────────────────────────────────
//  WEBHOOK — verificación y recepción
// ──────────────────────────────────────────

// GET /webhook  →  verificación de Meta
app.get("/webhook", (req, res) => {
  const mode      = req.query["hub.mode"];
  const token     = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.WA_WEBHOOK_VERIFY_TOKEN) {
    console.log("✅ Webhook verificado por Meta");
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

// POST /webhook  →  mensajes entrantes
app.post("/webhook", async (req, res) => {
  const body = req.body;

  if (body.object !== "whatsapp_business_account") return res.sendStatus(404);

  const entry   = body.entry?.[0];
  const changes = entry?.changes?.[0];
  const value   = changes?.value;

  // Procesar mensajes recibidos
  if (value?.messages) {
    for (const msg of value.messages) {
      await handleIncomingMessage(msg, value.contacts?.[0]);
    }
  }

  res.sendStatus(200);
});

// Lógica del chatbot: busca regla por keyword
async function handleIncomingMessage(msg, contact) {
  if (msg.type !== "text") return;

  const text  = msg.text.body.toLowerCase().trim();
  const phone = msg.from;
  const name  = contact?.profile?.name || "Cliente";

  console.log(`📩 Mensaje de ${name} (${phone}): "${text}"`);

  // Guardar en historial
  store.addMessage({ from: phone, name, text, timestamp: Date.now(), direction: "in" });

  // Buscar regla coincidente
  const rule = store.getRules().find(
    (r) => r.active && text.includes(r.trigger.toLowerCase())
  );

  if (rule) {
    const response = rule.response.replace("{nombre}", name);
    await whatsappService.sendMessage(phone, response);
    store.incrementRuleHits(rule.id);
    console.log(`🤖 Respuesta automática enviada → regla "${rule.trigger}"`);
  }
}

// ──────────────────────────────────────────
//  API — Mensajes
// ──────────────────────────────────────────

// POST /api/messages/send  →  enviar mensaje puntual
app.post("/api/messages/send", async (req, res) => {
  const { phone, message } = req.body;
  if (!phone || !message)
    return res.status(400).json({ error: "Se requieren phone y message" });

  try {
    const result = await whatsappService.sendMessage(phone, message);
    store.addMessage({ from: "me", to: phone, text: message, timestamp: Date.now(), direction: "out" });
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/messages  →  historial de mensajes
app.get("/api/messages", (req, res) => {
  res.json(store.getMessages());
});

// ──────────────────────────────────────────
//  API — Chatbot (reglas)
// ──────────────────────────────────────────

// GET /api/rules
app.get("/api/rules", (req, res) => {
  res.json(store.getRules());
});

// POST /api/rules  →  crear regla
app.post("/api/rules", (req, res) => {
  const { trigger, response } = req.body;
  if (!trigger || !response)
    return res.status(400).json({ error: "trigger y response son obligatorios" });

  const rule = store.addRule({ trigger, response, active: true, hits: 0 });
  res.status(201).json(rule);
});

// PATCH /api/rules/:id  →  actualizar regla (activar/desactivar)
app.patch("/api/rules/:id", (req, res) => {
  const rule = store.updateRule(req.params.id, req.body);
  if (!rule) return res.status(404).json({ error: "Regla no encontrada" });
  res.json(rule);
});

// DELETE /api/rules/:id
app.delete("/api/rules/:id", (req, res) => {
  const deleted = store.deleteRule(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Regla no encontrada" });
  res.json({ success: true });
});

// ──────────────────────────────────────────
//  API — Contactos
// ──────────────────────────────────────────

// GET /api/contacts
app.get("/api/contacts", (req, res) => {
  const { q } = req.query;
  let contacts = store.getContacts();
  if (q) {
    const lq = q.toLowerCase();
    contacts = contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(lq) ||
        c.phone.includes(lq) ||
        c.tag.toLowerCase().includes(lq)
    );
  }
  res.json(contacts);
});

// POST /api/contacts
app.post("/api/contacts", (req, res) => {
  const { name, phone, tag } = req.body;
  if (!name || !phone)
    return res.status(400).json({ error: "name y phone son obligatorios" });

  const contact = store.addContact({ name, phone, tag: tag || "Lead", status: "active" });
  res.status(201).json(contact);
});

// DELETE /api/contacts/:id
app.delete("/api/contacts/:id", (req, res) => {
  const deleted = store.deleteContact(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Contacto no encontrado" });
  res.json({ success: true });
});

// ──────────────────────────────────────────
//  API — Mensajes programados
// ──────────────────────────────────────────

// GET /api/scheduled
app.get("/api/scheduled", (req, res) => {
  res.json(store.getScheduled());
});

// POST /api/scheduled  →  programar campaña
app.post("/api/scheduled", (req, res) => {
  const { name, message, recipients, date, time } = req.body;
  if (!name || !message || !date || !time)
    return res.status(400).json({ error: "Faltan campos obligatorios" });

  const item = store.addScheduled({ name, message, recipients: recipients || [], date, time, status: "pending" });
  res.status(201).json(item);
});

// DELETE /api/scheduled/:id
app.delete("/api/scheduled/:id", (req, res) => {
  const deleted = store.deleteScheduled(req.params.id);
  if (!deleted) return res.status(404).json({ error: "No encontrado" });
  res.json({ success: true });
});

// ──────────────────────────────────────────
//  API — Estadísticas
// ──────────────────────────────────────────

app.get("/api/stats", (req, res) => {
  const messages  = store.getMessages();
  const contacts  = store.getContacts();
  const rules     = store.getRules();
  const scheduled = store.getScheduled();

  const today     = new Date().toDateString();
  const sentToday = messages.filter(
    (m) => m.direction === "out" && new Date(m.timestamp).toDateString() === today
  ).length;

  res.json({
    sentToday,
    totalContacts:    contacts.length,
    activeContacts:   contacts.filter((c) => c.status === "active").length,
    totalRules:       rules.length,
    activeRules:      rules.filter((r) => r.active).length,
    pendingScheduled: scheduled.filter((s) => s.status === "pending").length,
    totalMessages:    messages.length,
  });
});

// ──────────────────────────────────────────
//  CRON — Envío automático de mensajes programados
// ──────────────────────────────────────────

// Se ejecuta cada minuto y comprueba si hay mensajes para enviar
cron.schedule("* * * * *", async () => {
  const now       = new Date();
  const dateStr   = now.toISOString().slice(0, 10);          // YYYY-MM-DD
  const timeStr   = now.toTimeString().slice(0, 5);          // HH:MM
  const pending   = store.getScheduled().filter(
    (s) => s.status === "pending" && s.date === dateStr && s.time === timeStr
  );

  for (const campaign of pending) {
    console.log(`⏰ Ejecutando campaña programada: "${campaign.name}"`);

    const contacts = Array.isArray(campaign.recipients)
      ? campaign.recipients
      : store.getContacts().filter((c) => c.status === "active");

    let sent = 0;
    for (const contact of contacts) {
      const msg = campaign.message.replace("{nombre}", contact.name || "Cliente");
      try {
        await whatsappService.sendMessage(contact.phone, msg);
        sent++;
        // Pausa de 500ms entre mensajes para respetar límites de la API
        await new Promise((r) => setTimeout(r, 500));
      } catch (err) {
        console.error(`  ❌ Error enviando a ${contact.phone}:`, err.message);
      }
    }

    store.updateScheduled(campaign.id, { status: "sent", sentCount: sent });
    console.log(`  ✅ Campaña "${campaign.name}" completada — ${sent} mensajes enviados`);
  }
});

// ──────────────────────────────────────────
//  Arranque
// ──────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`
  ╔════════════════════════════════════════╗
  ║   🚀 WA Auto Server corriendo          ║
  ║   Puerto: ${PORT}                          ║
  ║   Webhook: /webhook                    ║
  ║   API:     /api/*                      ║
  ╚════════════════════════════════════════╝
  `);
});
