import { auth, db } from "./firebase.js";
import { doc, setDoc, updateDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const box = document.createElement("div");
box.className = "x-box";
box.innerHTML = '<strong>Цвет ника</strong><div class="x-row"><input type="color" id="nickColor" value="#a293ff"><button type="button" class="x-card" id="nickReset">Обычный</button></div><strong>Фирменные аватарки</strong><div class="f-grid" id="avatars"></div><strong>Значок приложения</strong><div class="f-grid" id="icons"></div><small id="flairMsg"></small>';
$("#mobileSettingsPanel").append(box);
const fail = () => ($("#flairMsg").textContent = "Не получилось. Опубликованы ли новые правила Firestore?");
const tile = (parent, src, label, action) => {
  const b = document.createElement("button"), img = document.createElement("img");
  b.type = "button"; b.setAttribute("aria-label", label); img.src = src; img.alt = label;
  b.append(img); b.onclick = action; $(parent).append(b);
};

// ── Анимированные аватарки ──
const anim = (type, values, dur) => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" repeatCount="indefinite"/>`;
const eyes = '<g fill="#1c1530"><circle cx="37" cy="48" r="5"/><circle cx="63" cy="48" r="5"/></g><path d="M38 64q12 11 24 0" fill="none" stroke="#1c1530" stroke-width="4" stroke-linecap="round"/>';
const bars = [30, 46, 62].map((x, i) => `<rect x="${x}" y="30" width="9" height="40" rx="4" fill="#fff"><animate attributeName="height" values="20;46;20" dur="1s" begin="${i * 0.2}s" repeatCount="indefinite"/><animate attributeName="y" values="40;27;40" dur="1s" begin="${i * 0.2}s" repeatCount="indefinite"/></rect>`).join("");
const face = (color, extra) => `<g>${anim("translate", "0 0;0 -4;0 0", 1.6)}${extra}<circle cx="50" cy="54" r="31" fill="${color}"/>${eyes}</g>`;
const AVATARS = [
  ["#6d5bd0", bars], ["#e0487a", bars],
  ["#2f7d8c", face("#ffd98a", '<path d="M22 40L24 12L45 28ZM78 40L76 12L55 28Z" fill="#ffd98a"/>')],
  ["#3b2a6b", face("#c4b8ff", `<circle cx="50" cy="10" r="6" fill="#ff8d75">${anim("translate", "-6 0;6 0;-6 0", 1)}</circle><path d="M50 14v14" stroke="#c4b8ff" stroke-width="4"/>`)],
  ["#1f6b45", face("#9be27a", '<rect x="19" y="20" width="62" height="20" fill="#7a5230"/>')],
  ["#8a3b2a", face("#ffb677", `<path d="M50 2C34 18 40 24 30 34h40C66 18 56 22 50 2Z" fill="#ff5a36">${anim("skewX", "-5;5;-5", 0.7)}</path>`)],
  ["#10111a", `<g>${anim("rotate", "0 50 50;360 50 50", 6)}<path d="M50 10l11 29 29 11-29 11-11 29-11-29-29-11 29-11Z" fill="#ffe27a"/></g>`],
  ["#1d3f8f", face("#f3e8f4", '<path d="M28 34Q18-4 36 6Q46 18 44 30ZM72 34Q82-4 64 6Q54 18 56 30Z" fill="#f3e8f4"/>')]
].map(([bg, body]) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><rect width="100" height="100" fill="${bg}"/>${body}</svg>`));
AVATARS.forEach((photoURL, i) => tile("#avatars", photoURL, `Аватарка ${i + 1}`, async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await updateDoc(doc(db, "users", uid), { photoURL });
    await setDoc(doc(db, "userDirectory", uid), { photoURL }, { merge: true });
    location.reload();
  } catch { fail(); }
}));

// ── Значок приложения ──
function drawIcon([from, to]) {
  const cv = document.createElement("canvas"), c = cv.getContext("2d");
  cv.width = cv.height = 512;
  const g = c.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, from); g.addColorStop(1, to);
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#fff"; c.lineWidth = 34; c.lineCap = "round";
  [[190, 215, 300], [260, 175, 340], [330, 205, 310]].forEach(([x, a, b]) => { c.beginPath(); c.moveTo(x, a); c.lineTo(x - 6, b); c.stroke(); });
  return cv.toDataURL("image/png");
}
function link(rel, href) {
  let node = document.querySelector(`link[rel="${rel}"]`);
  if (!node) document.head.append((node = Object.assign(document.createElement("link"), { rel })));
  node.href = href;
}
async function useIcon(src) {
  link("icon", src); link("apple-touch-icon", src);
  try {
    const manifest = await (await fetch("manifest.json")).json(), here = new URL("./", location.href).href;
    Object.assign(manifest, { id: here, start_url: here, scope: here, icons: [{ src, sizes: "512x512", type: "image/png", purpose: "any maskable" }] });
    link("manifest", URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" })));
  } catch (error) { console.warn(error); }
}
function drawHolidayIcon() {
  const cv = document.createElement("canvas"), c = cv.getContext("2d");
  cv.width = cv.height = 512;
  const gradient = c.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, "#7063e8"); gradient.addColorStop(1, "#20243c");
  c.fillStyle = gradient; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#f7f4ff"; c.lineWidth = 34; c.lineCap = "round";
  [[190, 215, 300], [260, 175, 340], [330, 205, 310]].forEach(([x, top, bottom]) => {
    c.beginPath(); c.moveTo(x, top); c.lineTo(x - 6, bottom); c.stroke();
  });
  c.fillStyle = "#f5f6ff";
  c.beginPath(); c.moveTo(128, 178); c.quadraticCurveTo(255, 46, 394, 154); c.lineTo(376, 196); c.quadraticCurveTo(250, 108, 144, 218); c.closePath(); c.fill();
  c.fillStyle = "#e84f67";
  c.beginPath(); c.moveTo(136, 188); c.quadraticCurveTo(230, 22, 348, 76); c.quadraticCurveTo(278, 92, 184, 214); c.closePath(); c.fill();
  c.beginPath(); c.arc(350, 76, 34, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill();
  return cv.toDataURL("image/png");
}
const now = new Date(), isHolidaySeason = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 10);
if (isHolidaySeason && !localStorage.getItem("azerta-icon")) useIcon(drawHolidayIcon());
[["#2a2545", "#10111a"], ["#8576f5", "#3b2a9b"], ["#ff8d75", "#c2306b"], ["#35d0a0", "#0d5c75"]].map(drawIcon).forEach((src, i) => {
  if (localStorage.getItem("azerta-icon") === String(i)) useIcon(src);
  tile("#icons", src, `Значок ${i + 1}`, () => {
    localStorage.setItem("azerta-icon", i); useIcon(src);
    $("#flairMsg").textContent = "Чтобы значок сменился на экране телефона, удалите приложение и установите заново.";
  });
});

// ── Цветной ник ──
const RAINBOW = "background:linear-gradient(90deg,#ff4d4d,#ffd93d,#4dff88,#4dc9ff,#b06bff,#ff4d4d) 0 0/300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent!important;animation:az-rainbow 4s linear infinite";
const style = document.createElement("style");
document.head.append(style);
const rainbow = document.createElement("button");
rainbow.type = "button"; rainbow.className = "x-card"; rainbow.textContent = "🌈 Радужный";
rainbow.onclick = () => auth.currentUser && setDoc(doc(db, "styles", auth.currentUser.uid), { color: "rainbow" }).catch(fail);
$("#nickReset").after(rainbow);
let unsubscribe;
onAuthStateChanged(auth, (user) => {
  unsubscribe?.(); style.textContent = "";
  if (!user) return;
  $("#mobileSettingsNickname").dataset.uid = user.uid;
  unsubscribe = onSnapshot(collection(db, "styles"), (snap) => {
    style.textContent = snap.docs.filter((d) => /^\w+$/.test(d.id) && /^(#[0-9a-f]{6}|rainbow)$/.test(d.data().color)).map((d) => `[data-uid="${d.id}"]{${d.data().color === "rainbow" ? RAINBOW : `color:${d.data().color}!important`}}`).join("");
  }, console.warn);
});
$("#nickColor").onchange = (e) => auth.currentUser && setDoc(doc(db, "styles", auth.currentUser.uid), { color: e.target.value }).catch(fail);
$("#nickReset").onclick = () => auth.currentUser && deleteDoc(doc(db, "styles", auth.currentUser.uid)).catch(fail);

// ── Конфетти на поздравления ──
const seen = new Map(), WORDS = /поздравля|с дн[её]м рожден|с новым годом|с праздником|happy birthday|congrat|felicidades/i;
function confetti() {
  for (let i = 0; i < 70; i++) {
    const p = document.createElement("i");
    p.className = "confetti";
    p.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 90% 65%);animation-delay:${Math.random() * 0.6}s`;
    document.body.append(p);
    setTimeout(() => p.remove(), 3500);
  }
}
window.azertaParty = (chatId, docs) => {
  const head = $("#chatHeaderName");
  head.dataset.uid = window.azertaPeer?.() || "";
  const known = seen.get(chatId);
  if (known && docs.some((d) => !known.has(d.id) && WORDS.test(d.data().text || ""))) confetti();
  seen.set(chatId, new Set([...(known || []), ...docs.map((d) => d.id)]));
};
