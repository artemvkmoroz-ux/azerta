import { auth, db } from "./firebase.js";
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const VERSION = "2026.12.30";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const HATS = ["", "🎅", "🎩", "👑", "🧢", "🎓", "🎀"];
const me = () => auth.currentUser?.uid;

// ── цены подарков из панели ──
const prices = el("div", "x-box"), note = el("small"), giftName = el("select"), value = el("input");
value.type = "number"; value.min = 1; value.placeholder = "Цена в звёздах";
let custom = {};
const applyPrices = () => {
  window.azertaGifts?.forEach((g) => { if (g.id.startsWith("gif:")) { g.base ??= g.price; g.price = custom[g.id] ?? g.base; } });
  window.azertaRenderGifts?.();
};
prices.append(el("strong", "", "Цены подарков из папки"), giftName, value, btn("Сохранить цену", async () => {
  const price = Number(value.value);
  if (!giftName.value || !Number.isInteger(price) || price < 1) return (note.textContent = "Введите целое число больше 0");
  try { await setDoc(doc(db, "config", "giftPrices"), { prices: { ...custom, [giftName.value]: price } }); note.textContent = "Сохранено"; }
  catch { note.textContent = "Не получилось. Опубликуйте новые правила."; }
}), note);
const adminBody = [...document.querySelectorAll(".sub-page")].find((p) => p.querySelector("header strong")?.textContent === "Админ-панель")?.querySelector(".x-box");
adminBody?.prepend(prices);
giftName.onfocus = () => {
  const chosen = giftName.value;
  giftName.replaceChildren(...(window.azertaGifts || []).filter((g) => g.id.startsWith("gif:")).map((g) => new Option(`${g.name} — ${g.price} ⭐`, g.id)));
  if (chosen) giftName.value = chosen;
};

// ── редактор карточки и шапка ──
const about = el("textarea"), color = el("input"), hat = el("select"), saved = el("small");
about.maxLength = 150; about.rows = 2; about.placeholder = "О себе"; color.type = "color"; color.value = "#2a2252";
HATS.forEach((h) => hat.add(new Option(h || "Без шапки", h)));
const editor = el("div", "x-box");
editor.append(el("strong", "", "Моя карточка профиля"), about, el("small", "", "Цвет карточки"), color, hat,
  btn("Сохранить карточку", async () => {
    try { await setDoc(doc(db, "cards", me()), { about: about.value.trim(), color: color.value, hat: hat.value }); saved.textContent = "Сохранено ✓"; }
    catch { saved.textContent = "Не получилось. Опубликуйте новые правила."; }
  }), saved, btn("Посмотреть", () => window.azertaCard(me())));
$("#mobileLogoutButton").before(editor, el("small", "v-line", `Azerta · версия ${VERSION}`));

const before = window.azertaCardExtra;
window.azertaCardExtra = async (card, uid) => {
  await before?.(card, uid);
  const [style, badge] = await Promise.all([getDoc(doc(db, "cards", uid)), getDoc(doc(db, "badges", uid))]);
  const data = style.data();
  if (data) {
    card.style.background = `linear-gradient(160deg, ${data.color}, #12101f 75%)`;
    if (data.about) card.append(el("p", "", data.about));
    if (data.hat) card.append(el("span", "h-hat", data.hat));
  }
  if (badge.exists()) card.append(el("span", "y-badge", "🎁 Первый подарок"));
};

// ── звонки ──
let peer = null, watched = "", wasActive = false, failed = false, redialed = false;
async function rememberPeer(callId) {
  if (watched === callId) return;
  watched = callId;
  const data = (await getDoc(doc(db, "calls", callId))).data();
  if (!data) return;
  const uid = data.participants.find((u) => u !== me());
  peer = { uid, caller: data.callerId === me(), name: (await getDoc(doc(db, "userDirectory", uid))).data()?.name || "Участник" };
}
async function redial() {
  await window.azertaStartChat(peer.uid, peer.name);
  if (window.azertaPeer() === peer.uid) $("#audioCallButton").click();
}
const active = $("#activeCall"), signal = el("small", "s-signal");
$(".active-call-info").append(signal);
new MutationObserver(() => {
  const open = !active.classList.contains("hidden"), call = window.azertaCall?.();
  if (call?.id) rememberPeer(call.id).catch(console.warn);
  if (open === wasActive) return;
  wasActive = open;
  if (open) { $(".c-again")?.remove(); failed = false; return; }
  if (!peer) return;
  // автопереподключение: один повторный звонок после обрыва, звонит только инициатор
  if (failed && peer.caller && !redialed) { redialed = true; return void setTimeout(() => redial().catch(console.warn), 2000); }
  redialed = false;
  const bar = btn(`📞 Перезвонить: ${peer.name}`, () => { bar.remove(); redial().catch(console.warn); }, "c-again");
  document.body.append(bar);
  setTimeout(() => bar.remove(), 15000);
}).observe(active, { attributes: true, attributeFilter: ["class"] });

// слабая сеть и обрыв
setInterval(async () => {
  const pc = window.azertaCall?.()?.peer;
  signal.textContent = "";
  if (!pc) return;
  if (pc.connectionState === "failed") failed = true;
  if (pc.connectionState === "connected") redialed = false;
  const stats = await pc.getStats().catch(() => null);
  stats?.forEach((r) => {
    if (r.type === "candidate-pair" && r.nominated && r.state === "succeeded" && r.currentRoundTripTime > 0.4) signal.textContent = "📶 Слабый интернет";
  });
  if (pc.connectionState === "disconnected") signal.textContent = "📶 Связь прерывается…";
}, 2000);

// причина отклонения
$("#declineCall").addEventListener("click", () => {
  const who = peer;
  if (!who) return;
  const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box");
  box.append(el("strong", "", `Ответить ${who.name}?`));
  for (const text of ["Перезвоню позже", "Сейчас не могу говорить", "Напиши сообщением"]) {
    box.append(btn(text, async () => {
      d.remove();
      await window.azertaStartChat(who.uid, who.name);
      if (window.azertaPeer() === who.uid) await window.azertaSend({ text });
    }));
  }
  box.append(btn("Не отвечать", () => d.remove()));
  d.append(box); document.body.append(d);
}, true);
new MutationObserver(() => { const id = window.azertaCall?.()?.id; if (id) rememberPeer(id).catch(console.warn); })
  .observe($("#incomingCall"), { attributes: true });

// выбор динамика (там, где браузер это умеет)
if (HTMLMediaElement.prototype.setSinkId && navigator.mediaDevices?.enumerateDevices) {
  let index = 0;
  const speaker = btn("🔈", async () => {
    const outputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audiooutput");
    if (outputs.length < 2) return alert("Другой динамик не найден");
    const next = outputs[++index % outputs.length];
    await Promise.all(["#remoteAudio", "#remoteVideo"].map((s) => $(s)?.setSinkId(next.deviceId))).catch(console.warn);
    signal.textContent = next.label || "Динамик переключён";
  }, "call-speaker");
  speaker.setAttribute("aria-label", "Выбрать динамик");
  active.querySelector(".active-call-card").append(speaker);
}

let stops = [];
onAuthStateChanged(auth, async (user) => {
  stops.forEach((s) => s()); stops = []; peer = null; watched = "";
  about.value = ""; hat.value = ""; saved.textContent = "";
  if (!user) return;
  stops.push(onSnapshot(doc(db, "config", "giftPrices"), (s) => { custom = s.data()?.prices || {}; applyPrices(); setTimeout(applyPrices, 3000); }, console.warn));
  const data = (await getDoc(doc(db, "cards", user.uid)).catch(() => null))?.data();
  if (data) { about.value = data.about; color.value = data.color; hat.value = data.hat; }
  // значок за первый подарок
  const sent = await getDocs(query(collection(db, "starGifts"), where("senderId", "==", user.uid), limit(5))).catch(() => null);
  const first = sent?.docs.find((d) => d.data().recipientId !== user.uid);
  if (first) setDoc(doc(db, "badges", user.uid), { giftId: first.id }).catch(() => {});
});
