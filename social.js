import { auth, db } from "./firebase.js";
import { doc, getDoc, setDoc, getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, text = "", cls = "") => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const btn = (text, action) => { const b = el("button", text, "x-card"); b.type = "button"; b.onclick = action; return b; };
const read = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } };
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const gift = (id) => window.azertaGifts?.find((g) => g.id === id)?.emoji || "🎁";

const box = el("div", "", "x-box"), level = el("strong"), qr = el("div"), show = el("div", "", "x-row s-wrap"), accounts = el("div", "", "x-row s-wrap"), msg = el("small");
box.append(level,
  btn("Мой QR-код", async () => {
    const url = `${location.origin}${location.pathname}#user=${auth.currentUser.uid}`;
    try {
      const QR = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm")).default;
      const img = el("img", "", "g-qr"); img.src = await QR.toDataURL(url); qr.replaceChildren(img);
    } catch { qr.textContent = url; }
  }), qr,
  el("strong", "Витрина подарков (до 3)"), btn("Выбрать подарки", pickGifts), show,
  el("strong", "Аккаунты на этом телефоне"), accounts, msg);
$("#mobileSettingsPanel").append(box);

async function pickGifts() {
  const me = auth.currentUser.uid, chosen = new Map();
  try {
    const [gifts, sales] = await Promise.all([
      getDocs(query(collection(db, "starGifts"), where("recipientId", "==", me))),
      getDocs(query(collection(db, "starGiftSales"), where("sellerId", "==", me)))
    ]);
    const sold = new Set(sales.docs.map((d) => d.id)), mine = gifts.docs.filter((d) => !sold.has(d.id));
    if (!mine.length) return (msg.textContent = "Подарков пока нет");
    show.replaceChildren(...mine.map((d) => {
      const b = btn(gift(d.data().itemId), async () => {
        if (chosen.has(d.id)) chosen.delete(d.id);
        else if (chosen.size < 3) chosen.set(d.id, d.data().itemId);
        b.classList.toggle("sel", chosen.has(d.id));
        try { await setDoc(doc(db, "showcase", me), { ids: [...chosen.keys()], items: [...chosen.values()] }); msg.textContent = `На витрине: ${chosen.size}`; }
        catch { msg.textContent = "Не сохранилось. Опубликуйте новые правила."; }
      });
      return b;
    }));
  } catch { msg.textContent = "Не удалось загрузить подарки"; }
}

// витрина и личная заметка в окне ⋯ личного чата
window.azertaProfileExtras = (card, other) => {
  const key = `azerta-note-${auth.currentUser.uid}_${other}`, note = el("textarea"), gifts = el("div");
  note.rows = 2; note.placeholder = "Заметка о контакте (видите только вы)"; note.value = read(key, "");
  note.oninput = () => write(key, note.value);
  card.querySelector("strong").after(gifts, note);
  getDoc(doc(db, "showcase", other)).then((s) => (gifts.textContent = (s.data()?.items || []).map(gift).join(" "))).catch(console.warn);
};

// серии дней, уровень и скорость голосовых
const streak = el("span", "", "s-streak");
$("#chatHeaderName").after(streak);
const levelText = () => { const xp = read("azerta-xp", { total: 0 }).total; level.textContent = `Уровень ${Math.floor(Math.sqrt(xp / 5)) + 1} · сообщений: ${xp}`; };
window.azertaSocial = (chatId, docs) => {
  const me = auth.currentUser?.uid, other = window.azertaPeer?.(), days = new Map();
  const xp = read("azerta-xp", { total: 0, last: {} });
  let newest = xp.last?.[chatId] || 0;
  for (const d of docs) {
    const m = d.data(), t = m.createdAt?.toMillis?.();
    if (!t) continue;
    const day = new Date(t).toDateString();
    days.set(day, (days.get(day) || new Set()).add(m.senderId));
    if (m.senderId === me && t > (xp.last?.[chatId] || 0)) { xp.total++; newest = Math.max(newest, t); }
  }
  xp.last = { ...xp.last, [chatId]: newest }; write("azerta-xp", xp); levelText();
  let count = 0;
  const date = new Date(), both = () => days.get(date.toDateString())?.has(me) && days.get(date.toDateString())?.has(other);
  if (other) {
    if (!both()) date.setDate(date.getDate() - 1);
    for (; both(); date.setDate(date.getDate() - 1)) count++;
  }
  streak.textContent = count > 1 ? ` 🔥${count}` : "";
  for (const media of document.querySelectorAll("#messages audio")) {
    if (media.nextElementSibling?.classList.contains("s-speed")) continue;
    const b = el("button", "1×", "s-speed");
    b.type = "button";
    b.onclick = () => { const next = { 1: 1.5, 1.5: 2, 2: 1 }[media.playbackRate] || 1; media.defaultPlaybackRate = media.playbackRate = next; b.textContent = `${next}×`; };
    media.after(b);
  }
};
document.addEventListener("click", (e) => e.target.closest(".spoiler")?.classList.add("open"));

// список аккаунтов: сохраняются только ники, без паролей
function renderAccounts(current) {
  accounts.replaceChildren(...read("azerta-accounts", []).filter((n) => n !== current).map((n) => btn(`@${n}`, () => { write("azerta-next", n); signOut(auth); })),
    btn("＋ Другой", () => signOut(auth)));
}
async function openLink() {
  const uid = location.hash.match(/^#user=([\w-]+)$/)?.[1];
  if (!uid || !auth.currentUser) return;
  history.replaceState(null, "", location.pathname);
  const person = (await getDoc(doc(db, "userDirectory", uid))).data();
  if (person && uid !== auth.currentUser.uid && confirm(`Открыть чат с ${person.name || person.nickname}?`)) window.azertaStartChat(uid, person.name || person.nickname);
}
addEventListener("hashchange", openLink);
onAuthStateChanged(auth, (user) => {
  qr.replaceChildren(); show.replaceChildren(); msg.textContent = "";
  if (!user) {
    const next = read("azerta-next", "");
    if (next) { $("#nickname").value = next; localStorage.removeItem("azerta-next"); }
    return;
  }
  const nick = user.email?.endsWith("@azerta.local") ? user.email.split("@")[0] : "";
  if (nick) write("azerta-accounts", [...new Set([...read("azerta-accounts", []), nick])]);
  renderAccounts(nick); levelText();
  setTimeout(openLink, 1500);
});
