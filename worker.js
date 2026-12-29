// Cloudflare Worker: отправляет уведомления Azerta.
// Секрет SERVICE_ACCOUNT = всё содержимое JSON-файла сервисного аккаунта Firebase.
const PROJECT = "azerta-1111";
const API_KEY = "AIzaSyD8UAMYokYk-F-BK_ATjFMwiH_WI0LCPKI"; // открытый ключ из firebase.js
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const text = (value) => b64(new TextEncoder().encode(JSON.stringify(value)));

async function accessToken(account) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${text({ alg: "RS256", typ: "JWT" })}.${text({ iss: account.client_email, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
    scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging" })}`;
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64(signature)}` }) });
  return (await response.json()).access_token;
}

// ── Вход по QR-коду ──
const sha = async (value) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
async function sign(account, payload) {
  const unsigned = `${text({ alg: "RS256", typ: "JWT" })}.${text(payload)}`;
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  return `${unsigned}.${b64(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)))}`;
}
async function qr({ action, idToken, id, secret }, env, reply) {
  const account = JSON.parse(env.SERVICE_ACCOUNT);
  const headers = { Authorization: `Bearer ${await accessToken(account)}` };
  if (action === "qr-approve") { // телефон разрешает вход
    if (!/^[\w-]{43}$/.test(id || "")) return reply(400, "bad id");
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: "POST", body: JSON.stringify({ idToken }) });
    const uid = (await lookup.json()).users?.[0]?.localId;
    if (!uid) return reply(401, "unauthorized");
    const now = Math.floor(Date.now() / 1000);
    const token = await sign(account, { iss: account.client_email, sub: account.client_email, uid, iat: now, exp: now + 3600,
      aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit" });
    const saved = await fetch(`${DOCS}/qrLogins/${id}`, { method: "PATCH", headers, body: JSON.stringify({ fields: { token: { stringValue: token }, at: { integerValue: String(now) } } }) });
    return reply(saved.ok ? 200 : 500, "");
  }
  // компьютер забирает вход: нужен секрет, которого нет в QR-коде
  const url = `${DOCS}/qrLogins/${await sha(String(secret))}`;
  const found = await fetch(url, { headers });
  if (!found.ok) return reply(204 === found.status ? 204 : 202, "");
  const { fields } = await found.json();
  await fetch(url, { method: "DELETE", headers });
  if (Date.now() / 1000 - Number(fields.at.integerValue) > 120) return reply(410, "");
  return reply(200, fields.token.stringValue);
}

export default {
  async fetch(request, env) {
    const reply = (status, message) => new Response(message, { status, headers: CORS });
    if (request.method !== "POST") return reply(request.method === "OPTIONS" ? 200 : 405, "");
    try {
      const input = await request.json();
      if (input.action?.startsWith("qr-")) return await qr(input, env, reply);
      const { idToken, chatId, callId } = input;
      const id = chatId || callId;
      if (!/^[\w-]+$/.test(id || "")) return reply(400, "bad id");
      // кто отправляет
      const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: "POST", body: JSON.stringify({ idToken }) });
      const uid = (await lookup.json()).users?.[0]?.localId;
      if (!uid) return reply(401, "unauthorized");

      const token = await accessToken(JSON.parse(env.SERVICE_ACCOUNT));
      const headers = { Authorization: `Bearer ${token}` };
      const get = async (path) => (await fetch(`${DOCS}/${path}`, { headers })).json();
      const data = (await get(`${chatId ? "chats" : "calls"}/${id}`)).fields;
      const members = data?.participants?.arrayValue?.values?.map((v) => v.stringValue) || [];
      // уведомлять можно только о своём сообщении или звонке
      const author = chatId ? data?.lastSenderId?.stringValue : data?.callerId?.stringValue;
      if (author !== uid || !members.includes(uid) || (callId && data.status?.stringValue !== "ringing")) return reply(403, "forbidden");

      const name = (await get(`userDirectory/${uid}`)).fields?.name?.stringValue || "Azerta";
      // что именно написали
      const last = data.lastMessage?.mapValue?.fields || {};
      const field = (key) => last[key]?.stringValue || "";
      const media = { image: "📷 Фото", video: "🎬 Видео", audio: "🎤 Голосовое сообщение", "video-circle": "⭕ Видеокружок", file: `📎 ${field("fileName") || "Файл"}` };
      const written = field("text")
        .replace(/\|\|[\s\S]+?\|\|/g, "▒▒▒")
        .replace(/\[\[([^|\]]+)\|[^\]]*\]\]/g, "$1")
        .replace(/\*\*|__|~~/g, "");
      const body = callId ? "📞 Входящий звонок"
        : field("messageKind") === "gift" ? "🎁 Вам отправили подарок"
        : field("messageKind") === "sticker" ? `${written} Стикер`
        : media[field("mediaType")] || [...written].slice(0, 150).join("") || "Новое сообщение";
      const group = data.type?.stringValue === "group" ? data.title?.stringValue : "";
      const message = { title: group ? `${group} · ${name}` : name, body, tag: id };
      // не больше 20 получателей: ограничение бесплатного тарифа на число запросов
      await Promise.all(members.filter((m) => m !== uid).slice(0, 20).map(async (member) => {
        const device = (await get(`pushTokens/${member}`)).fields?.token?.stringValue;
        if (!device) return;
        await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, { method: "POST", headers,
          body: JSON.stringify({ message: { token: device, data: message, webpush: { headers: { Urgency: "high", TTL: callId ? "45" : "86400" } } } }) });
      }));
      return reply(200, "ok");
    } catch (error) {
      console.log(error.message);
      return reply(500, "error");
    }
  }
};
