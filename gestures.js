// Свайп для ответа, двойное нажатие ❤️, редактирование, кнопка «вниз»
import { auth, db } from "./firebase.js";
import { doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const list = $("#messages");
let current = { chatId: null, docs: new Map(), channel: false };

// ── кнопка «вниз» ──
const holder = el("div", "g-holder"), down = btn("↓", () => list.scrollTo({ top: list.scrollHeight, behavior: "smooth" }), "g-down");
const count = el("b");
down.append(count); down.hidden = true; down.setAttribute("aria-label", "Вниз");
holder.append(down); $("#messageForm").before(holder);
let unseen = 0, shownChat, known = new Set();
const far = () => list.scrollHeight - list.scrollTop - list.clientHeight > 200;
function refresh() {
  down.hidden = !far();
  if (down.hidden) unseen = 0;
  count.textContent = unseen || "";
}
list.addEventListener("scroll", refresh, { passive: true });

window.azertaChatUI = (chatId, docs, channel) => {
  const me = auth.currentUser?.uid;
  if (chatId !== shownChat) { shownChat = chatId; unseen = 0; known = new Set(docs.map((d) => d.id)); }
  else {
    unseen += docs.filter((d) => !known.has(d.id) && d.data().senderId !== me && far()).length;
    docs.forEach((d) => known.add(d.id));
  }
  current = { chatId, channel, docs: new Map(docs.map((d) => [d.id, d.data()])) };
  for (const [id, m] of current.docs) {
    const foot = document.querySelector(`[data-message-id="${CSS.escape(id)}"] .message-foot`);
    if (!foot || foot.querySelector(".g-edited, .g-edit")) continue;
    if (m.edited) foot.prepend(el("small", "g-edited", "изменено"));
    if (m.senderId === me && m.text && !m.mediaType && !m.messageKind && !m.imageChunkCount) {
      const pencil = btn("✎", () => edit(id, m), "g-edit");
      pencil.setAttribute("aria-label", "Изменить");
      foot.append(pencil);
    }
  }
  requestAnimationFrame(refresh);
};

// ── редактирование ──
function edit(id, m) {
  const { chatId, channel } = current;
  const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box"), input = el("textarea"), note = el("small");
  input.value = m.text; input.rows = 4; input.maxLength = 4000;
  box.append(el("strong", "", "Изменить сообщение"), input, btn("Сохранить", async () => {
    const text = input.value.trim();
    if (!text) return (note.textContent = "Сообщение не может быть пустым");
    if (text === m.text) return d.remove();
    try {
      await updateDoc(doc(db, channel ? "channels" : "chats", chatId, "messages", id), { text, edited: true });
      d.remove();
    } catch { note.textContent = "Не получилось. Опубликуйте новый firestore.rules."; }
  }), note, btn("Отмена", () => d.remove()));
  d.append(box); document.body.append(d); input.focus();
}

// ── свайп и двойное нажатие ──
const rowOf = (target) => !target.closest("button, a, audio, video, img, input, .spoiler") && target.closest("[data-message-id]");
let start = null, lastTap = { id: null, time: 0 };
list.addEventListener("pointerdown", (e) => {
  const row = rowOf(e.target);
  start = row ? { row, x: e.clientX, y: e.clientY, dx: 0 } : null;
});
list.addEventListener("pointermove", (e) => {
  if (!start) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  if (Math.abs(dx) < 12 || Math.abs(dy) > Math.abs(dx)) return;
  start.dx = Math.max(-80, Math.min(0, dx));
  start.row.style.translate = `${start.dx}px 0`;
  start.row.classList.toggle("g-swiping", start.dx < -55);
});
function finish(e) {
  if (!start) return;
  const { row, dx, x, y } = start, id = row.dataset.messageId, m = current.docs.get(id);
  start = null;
  row.style.translate = ""; row.classList.remove("g-swiping");
  if (!m) return;
  if (dx < -55) {
    navigator.vibrate?.(20);
    window.azertaReply(m.senderName || "Пользователь", m.text || "Вложение");
    return;
  }
  if (e.type !== "pointerup" || Math.hypot(e.clientX - x, e.clientY - y) > 10) return;
  const now = Date.now();
  if (lastTap.id === id && now - lastTap.time < 350) { lastTap = { id: null, time: 0 }; heart(id, m, row); }
  else lastTap = { id, time: now };
}
list.addEventListener("pointerup", finish);
list.addEventListener("pointercancel", finish);
async function heart(id, m, row) {
  const me = auth.currentUser.uid;
  if (current.channel || !window.azertaChat()) return;
  const remove = m.reactions?.[me] === "❤️";
  if (!remove) {
    const pop = el("span", "g-heart", "❤️");
    (row.querySelector(".message-bubble") || row).append(pop);
    setTimeout(() => pop.remove(), 800);
  }
  await updateDoc(doc(db, "chats", current.chatId, "messages", id), { [`reactions.${me}`]: remove ? "" : "❤️" }).catch(console.warn);
}
