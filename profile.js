import { auth, db } from "./firebase.js";
import { doc, getDoc, collection } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const video = (cls) => Object.assign(el("video", cls), { autoplay: true, muted: true, loop: true, playsInline: true });
const person = async (uid) => (await getDoc(doc(db, "userDirectory", uid))).data();
async function bannerInto(node, uid, p) {
  node.removeAttribute("src");
  if (!p?.videoBannerReady || !p.videoBannerChunkCount) return;
  node.src = await window.azertaLoad(`users/${uid}/videoBanners/${p.videoBannerId}`,
    collection(db, "users", uid, "videoBanners", p.videoBannerId, "chunks"), p.videoBannerChunkCount, p.videoBannerMimeType || "video/webm");
  node.play().catch(() => {});
}

// карточка по нажатию на ник
async function card(uid) {
  const p = await person(uid);
  if (!p) return;
  const d = el("div", "modal-overlay"), c = el("div", "modal-card p-card"), v = video("p-banner"), close = el("button", "p-close", "✕");
  const avatar = p.photoURL ? Object.assign(el("img", "p-avatar"), { src: p.photoURL }) : el("span", "p-avatar", (p.name || p.nickname || "?")[0]);
  const name = el("strong", "", p.name || p.nickname), nick = el("small", "", `@${p.nickname}`);
  name.dataset.uid = uid; close.type = "button"; close.onclick = () => d.remove();
  d.onclick = (e) => e.target === d && d.remove();
  c.append(v, close, avatar, name, nick); d.append(c); document.body.append(d);
  window.azertaCardExtra?.(c, uid).catch(console.warn);
  bannerInto(v, uid, p).catch(console.warn);
}
window.azertaCard = card;
$("#chatHeaderName").addEventListener("click", () => { const uid = window.azertaPeer?.(); if (uid) card(uid).catch(console.warn); });
$("#messages").addEventListener("click", (e) => { const uid = e.target.closest("strong[data-uid]")?.dataset.uid; if (uid) card(uid).catch(console.warn); });

// настройки: баннер сверху, маленькая аватарка возле ника
const head = $(".mobile-settings-profile"), banner = video("p-banner");
head.classList.add("p-head"); head.prepend(banner);
const refresh = async () => { const uid = auth.currentUser?.uid; if (uid) await bannerInto(banner, uid, await person(uid)).catch(console.warn); };
document.querySelector('[data-mobile-tab="settings"].mobile-nav-item').addEventListener("click", refresh);

// подсказки для новичков
const TIPS = ["Добро пожаловать в Azerta! Внизу находятся чаты, звонки, контакты, игры и настройки.", "Кнопка «+» создаёт чат, группу или канал и помогает найти людей.", "Нажмите на ник в чате, чтобы увидеть профиль. Кнопка ⋯ — жалоба, блокировка и управление группой.", "Текст можно оформить: **жирный**, __курсив__, ~~зачёркнутый~~, ||спойлер||.", "В «Настройках» есть кастомизация, язык, аватарки и QR-код."];
function tips(i = 0) {
  $("#tips")?.remove();
  if (i >= TIPS.length) return localStorage.setItem("azerta-tips", "1");
  const d = el("div", "modal-overlay"), c = el("div", "modal-card x-box");
  d.id = "tips";
  const next = el("button", "x-card", i === TIPS.length - 1 ? "Начать" : "Дальше"), skip = el("button", "x-card", "Пропустить");
  next.onclick = () => tips(i + 1); skip.onclick = () => tips(TIPS.length);
  c.append(el("small", "", `${i + 1} из ${TIPS.length}`), el("p", "", TIPS[i]), next, skip); d.append(c); document.body.append(d);
}
const again = el("button", "x-card", "Показать подсказки"); again.type = "button"; again.onclick = () => tips();
$("#mobileSettingsPanel").append(again);
onAuthStateChanged(auth, (user) => {
  banner.removeAttribute("src");
  if (!user) return $("#tips")?.remove();
  setTimeout(refresh, 1500);
  if (!localStorage.getItem("azerta-tips")) setTimeout(tips, 2000);
});
