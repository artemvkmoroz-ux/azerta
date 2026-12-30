import { db, auth } from "./firebase.js";
import { doc, getDoc, updateDoc, deleteField, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const modal = (...nodes) => {
  const d = el("div", "modal-overlay"), c = el("div", "modal-card x-box g-panel");
  c.append(...nodes, btn("Закрыть", () => d.remove())); d.append(c); document.body.append(d);
  d.onclick = (e) => e.target === d && d.remove();
  return d;
};
const fail = () => alert("Не получилось. Проверьте, что новые правила Firestore опубликованы.");
const REACTIONS = ["❤️", "👍", "😂", "😮", "😢", "🔥"];
let clip = "";

// пересылка: «Переслать», откройте нужный чат и нажмите плашку
const forward = btn("↪ Переслать сюда", async () => {
  if (!window.azertaChat()) return alert("Откройте личный чат или группу");
  await window.azertaSend({ text: `↪ Переслано:\n${clip}` }); forward.hidden = true;
}, "m-forward");
forward.hidden = true; document.body.append(forward);

// закреплённое сообщение и галерея в шапке чата
const pin = btn("", () => {}, "m-pin"); pin.hidden = true;
$("#messages").before(pin);
let watched, stop;
function watch(chatId) {
  if (watched === chatId) return;
  watched = chatId; stop?.(); pin.hidden = true;
  stop = onSnapshot(doc(db, "chats", chatId), (s) => {
    const p = s.data()?.pinned;
    pin.hidden = !p || window.azertaChat()?.id !== chatId;
    pin.textContent = p ? `📌 ${p.text}` : "";
    pin.onclick = () => document.querySelector(`[data-message-id="${CSS.escape(p.id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, console.warn);
}
$("#searchChatButton").after(btn("🖼", () => {
  const grid = el("div", "f-grid");
  for (const img of document.querySelectorAll('#messages img:not(.avatar-photo)')) if (img.src) grid.append(Object.assign(el("img", "m-shot"), { src: img.src, onclick: () => window.open(img.src) }));
  modal(el("strong", "", "Фото из чата"), grid.childElementCount ? grid : el("p", "", "Загруженных фото нет"));
}, "icon-button"));

window.azertaMessages = (chatId, docs) => {
  const chat = window.azertaChat();
  if (!chat) return void (pin.hidden = true);
  watch(chatId);
  const me = auth.currentUser.uid;
  for (const item of docs) {
    const node = document.querySelector(`[data-message-id="${CSS.escape(item.id)}"]`), m = item.data();
    if (!node || m.deleted || node.querySelector(".m-more")) continue;
    const counts = {};
    Object.values(m.reactions || {}).forEach((r) => r && (counts[r] = (counts[r] || 0) + 1));
    const bubble = node.querySelector(".message-bubble") || node;
    if (m.edited) bubble.append(el("small", "m-edited", "изменено"));
    if (Object.keys(counts).length) bubble.append(el("div", "m-reactions", Object.entries(counts).map(([r, n]) => `${r} ${n}`).join("  ")));
    bubble.append(btn("⋯", (event) => {
      event.stopPropagation();
      const ref = doc(db, "chats", chatId, "messages", item.id), row = el("div", "x-row");
      const d = modal(row);
      const close = (promise) => { d.remove(); promise?.catch(fail); };
      for (const r of REACTIONS) row.append(btn(r, () => close(updateDoc(ref, { [`reactions.${me}`]: m.reactions?.[me] === r ? "" : r }))));
      const card = d.firstChild;
      if (m.text && m.senderId === me && !["gift", "sticker"].includes(m.messageKind)) card.prepend(btn("✏️ Изменить", () => {
        const text = prompt("Изменить сообщение", m.text)?.trim();
        if (!text || text === m.text) return d.remove();
        close(updateDoc(ref, { text, edited: true }).then(() => {
          // если это последнее сообщение, обновляем и список чатов
          if (docs.at(-1)?.id === item.id) return updateDoc(doc(db, "chats", chatId), { "lastMessage.text": text });
        }));
      }));
      if (m.text) card.prepend(
        btn("↪ Переслать", () => { clip = m.text; forward.hidden = false; close(); }),
        btn("📌 Закрепить", () => close(updateDoc(doc(db, "chats", chatId), { pinned: { id: item.id, text: m.text.slice(0, 80) } }))));
      card.prepend(btn("Открепить", () => close(updateDoc(doc(db, "chats", chatId), { pinned: deleteField() }))));
      if (chat.type === "group") card.prepend(btn("👁 Кто прочитал", async () => {
        const names = await Promise.all((m.readBy || []).filter((u) => u !== m.senderId).map(async (u) => (await getDoc(doc(db, "userDirectory", u))).data()?.name || "Участник"));
        d.remove(); modal(el("strong", "", "Прочитали"), el("p", "", names.join(", ") || "Пока никто"));
      }));
    }, "m-more"));
  }
};

// пин-код: замок только на этом устройстве
const hash = async (value) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("azerta:" + value)))].join(".");
function lock() {
  const d = el("div", "m-lock"), input = Object.assign(el("input"), { type: "password", inputMode: "numeric", placeholder: "Пин-код" }), note = el("small");
  d.append(el("strong", "", "Azerta заблокирована"), input, btn("Войти", async () => {
    if ((await hash(input.value)) === localStorage.getItem("azerta-pin")) d.remove(); else note.textContent = "Неверный пин-код";
  }), btn("Забыли? Выйти из аккаунта", () => { localStorage.removeItem("azerta-pin"); d.remove(); $("#logoutButton, #mobileLogoutButton")?.click(); }), note);
  document.body.append(d);
}
// светлая тема
const theme = () => document.documentElement.classList.toggle("light", localStorage.getItem("azerta-light") === "1");
const box = el("div", "x-box");
box.append(btn("☀️ Светлая / тёмная тема", () => { localStorage.setItem("azerta-light", localStorage.getItem("azerta-light") === "1" ? "0" : "1"); theme(); }),
  btn("🔒 Задать или убрать пин-код", async () => {
    if (localStorage.getItem("azerta-pin")) { localStorage.removeItem("azerta-pin"); return alert("Пин-код убран"); }
    const value = prompt("Новый пин-код (от 4 цифр)");
    if (!/^\d{4,}$/.test(value || "")) return value && alert("Нужно не меньше 4 цифр");
    localStorage.setItem("azerta-pin", await hash(value)); alert("Пин-код включён");
  }));
$("#mobileSettingsPanel").append(box);
theme();
if (localStorage.getItem("azerta-pin")) lock();
