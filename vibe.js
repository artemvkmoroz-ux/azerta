import { auth, db } from "./firebase.js";
import { doc, getDoc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const share = async (text, url) => {
  try {
    if (navigator.share) return await navigator.share({ title: "Azerta", text, url });
    await navigator.clipboard.writeText(`${text}\n${url}`); alert("Скопировано");
  } catch (e) { if (e.name !== "AbortError") prompt("Ссылка:", url); }
};

// ── свой рингтон на человека (на этом устройстве) ──
const before = window.azertaProfileExtras;
window.azertaProfileExtras = (card, uid) => {
  before?.(card, uid);
  const label = el("label", "c-row", "Мелодия звонка"), select = el("select");
  [["", "Общая"], ["0", "Классика"], ["1", "Высокая"], ["2", "Мягкая"], ["3", "Трель"]].forEach(([v, n]) => select.add(new Option(n, v)));
  const key = `azerta-ring-${uid}`;
  select.value = localStorage.getItem(key) ?? "";
  select.onchange = () => (select.value ? localStorage.setItem(key, select.value) : localStorage.removeItem(key));
  label.append(select);
  card.querySelector("strong").after(label);
};

// ── приглашение в группу с сообщением ──
new MutationObserver(() => {
  const panel = $("#groupPanel .g-panel"), link = panel?.querySelector('input[readonly]');
  if (!link || panel.querySelector(".g-invite")) return;
  const text = el("textarea", "g-invite");
  text.maxLength = 300; text.rows = 2; text.placeholder = "Сообщение к приглашению";
  text.value = "Привет! Вступай в нашу группу в Azerta.";
  link.after(text, btn("📨 Поделиться приглашением", () => share(text.value.trim(), link.value)));
}).observe(document.body, { childList: true, subtree: true });

// ── короткая ссылка на канал ──
window.azertaChannelPanel = (channelId) => {
  const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box"), input = el("input"), note = el("small");
  input.placeholder = "Короткое имя: a-z, 0-9, _"; input.maxLength = 24;
  box.append(el("strong", "", "Короткая ссылка на канал"), el("small", "", "Задать имя может только создатель канала."), input,
    btn("Создать ссылку", async () => {
      const name = input.value.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(name)) return (note.textContent = "От 3 до 24 знаков: a-z, 0-9, _");
      try {
        const ref = doc(db, "aliases", name), found = await getDoc(ref);
        if (found.exists() && found.data().channelId !== channelId) return (note.textContent = "Это имя уже занято");
        if (!found.exists()) await setDoc(ref, { channelId });
        share("Мой канал в Azerta", `${location.origin}${location.pathname}#c=${name}`);
      } catch { note.textContent = "Не получилось: вы не создатель канала или не опубликованы новые правила."; }
    }), note, btn("Закрыть", () => d.remove()));
  d.append(box); document.body.append(d);
};
async function openAlias() {
  const name = location.hash.match(/^#c=([a-z0-9_]{3,24})$/i)?.[1]?.toLowerCase();
  if (!name || !auth.currentUser) return;
  history.replaceState(null, "", location.pathname);
  const channelId = (await getDoc(doc(db, "aliases", name))).data()?.channelId;
  const channel = channelId && (await getDoc(doc(db, "channels", channelId))).data();
  if (!channel) return alert("Канал не найден");
  if (confirm(`Открыть канал «${channel.title}»?`)) await window.azertaJoinChannel({ id: channelId, ...channel });
}
addEventListener("hashchange", () => openAlias().catch(console.warn));

// ── временный статус и «на связи» ──
const box = el("div", "x-box"), text = el("input"), check = el("input"), label = el("label", "c-row", "🟢 Я на связи"), note = el("small");
text.placeholder = "Статус на 24 часа"; text.maxLength = 60; check.type = "checkbox"; label.append(check);
box.append(el("strong", "", "Мой статус"), text, label, btn("Сохранить статус", async () => {
  try {
    const ref = doc(db, "statuses", auth.currentUser.uid);
    if (!text.value.trim() && !check.checked) await deleteDoc(ref);
    else await setDoc(ref, { text: text.value.trim(), available: check.checked, until: new Date(Date.now() + 86400000 - 60000) });
    note.textContent = "Сохранено на сутки ✓";
  } catch { note.textContent = "Не получилось. Опубликуйте новые правила."; }
}), note);
$("#mobileLogoutButton").before(box);
const load = async (uid) => {
  const s = (await getDoc(doc(db, "statuses", uid))).data();
  return s && s.until.toMillis() > Date.now() ? s : null;
};
const extra = window.azertaCardExtra;
window.azertaCardExtra = async (card, uid) => {
  await extra?.(card, uid);
  const s = await load(uid);
  if (s?.text) card.append(el("p", "", `💬 ${s.text}`));
  if (s?.available) card.append(el("span", "v-free", "🟢 На связи"));
};
onAuthStateChanged(auth, async (user) => {
  text.value = ""; check.checked = false; note.textContent = "";
  if (!user) return;
  const s = await load(user.uid).catch(() => null);
  if (s) { text.value = s.text; check.checked = s.available; }
  setTimeout(() => openAlias().catch(console.warn), 1500);
});
