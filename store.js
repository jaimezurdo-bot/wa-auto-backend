// ═══════════════════════════════════════════════════════════
//  store.js
//  Base de datos en memoria (reemplaza por MongoDB/PostgreSQL
//  en producción añadiendo mongoose o pg)
// ═══════════════════════════════════════════════════════════

let contacts = [
  { id: "1", name: "María García",    phone: "34612345678", tag: "Cliente VIP", status: "active" },
  { id: "2", name: "Carlos López",    phone: "34698765432", tag: "Lead",        status: "active" },
  { id: "3", name: "Ana Martínez",    phone: "34654321987", tag: "Proveedor",   status: "inactive" },
];

let rules = [
  { id: "1", trigger: "hola",    response: "¡Hola! 👋 Bienvenido/a. ¿En qué puedo ayudarte?",                                           active: true,  hits: 142 },
  { id: "2", trigger: "precio",  response: "Consulta nuestros precios en 👉 www.ejemplo.com/precios o escríbenos para un presupuesto.", active: true,  hits: 87  },
  { id: "3", trigger: "horario", response: "📅 Atendemos de Lunes a Viernes de 9:00 a 18:00h.",                                        active: true,  hits: 53  },
  { id: "4", trigger: "gracias", response: "¡De nada! 😊 Si necesitas algo más, aquí estamos.",                                        active: false, hits: 211 },
];

let scheduled = [];
let messages  = [];
let nextId    = 100;

const newId = () => String(++nextId);

// ── Contactos ──────────────────────────────

const getContacts  = ()           => contacts;
const addContact   = (data)       => { const c = { ...data, id: newId() }; contacts.push(c); return c; };
const deleteContact = (id)        => { const i = contacts.findIndex((c) => c.id === id); if (i < 0) return null; return contacts.splice(i, 1)[0]; };

// ── Reglas del chatbot ─────────────────────

const getRules   = ()             => rules;
const addRule    = (data)         => { const r = { ...data, id: newId() }; rules.push(r); return r; };
const updateRule = (id, data)     => { const r = rules.find((r) => r.id === id); if (!r) return null; Object.assign(r, data); return r; };
const deleteRule = (id)           => { const i = rules.findIndex((r) => r.id === id); if (i < 0) return null; return rules.splice(i, 1)[0]; };
const incrementRuleHits = (id)    => { const r = rules.find((r) => r.id === id); if (r) r.hits++; };

// ── Mensajes programados ───────────────────

const getScheduled    = ()        => scheduled;
const addScheduled    = (data)    => { const s = { ...data, id: newId() }; scheduled.push(s); return s; };
const updateScheduled = (id, upd) => { const s = scheduled.find((s) => s.id === id); if (!s) return null; Object.assign(s, upd); return s; };
const deleteScheduled = (id)      => { const i = scheduled.findIndex((s) => s.id === id); if (i < 0) return null; return scheduled.splice(i, 1)[0]; };

// ── Historial de mensajes ──────────────────

const getMessages = ()            => messages.slice(-200); // últimos 200
const addMessage  = (data)        => { messages.push({ ...data, id: newId() }); };

module.exports = {
  getContacts, addContact, deleteContact,
  getRules, addRule, updateRule, deleteRule, incrementRuleHits,
  getScheduled, addScheduled, updateScheduled, deleteScheduled,
  getMessages, addMessage,
};
