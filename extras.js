import { auth, db } from "./firebase.js";
import { doc, updateDoc, setDoc, collection, serverTimestamp, addDoc, deleteDoc, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s), all = (s) => document.querySelectorAll(s);
const el = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
let peer, shown;
function statusText(p) {
  const t = p.lastActive?.toMillis?.() || 0, on = p.isOnline && Date.now() - t < 75000;
  const seen = t ? "был(а) " + new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "был(а) недавно";
  return `<i class="${on ? "online-dot" : "offline-dot"}"></i> ${on ? window.azT?.("В сети") || "В сети" : seen}`;
}
export const showStatus = (p) => { peer = p; $("#chatHeaderStatus").innerHTML = statusText(p); };
setInterval(() => {
  const uid = auth.currentUser?.uid, patch = { isOnline: !document.hidden, lastActive: serverTimestamp() };
  if (uid) Promise.all([updateDoc(doc(db, "users", uid), patch), setDoc(doc(db, "userDirectory", uid), patch, { merge: true })]).catch(console.warn);
  if (peer && $("#chatHeaderStatus .online-dot")) showStatus(peer);
}, 30000);
export async function attachVideo(ref, file, encode) {
  // фото уменьшается до 1280 px, чтобы быстрее загружаться
  const img = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const cv = el("canvas", ""); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  const blob = await new Promise((done) => cv.toBlob(done, "image/jpeg", 0.85));
  const chunks = await encode(blob, () => {});
  Object.assign(ref.data, { videoChunkCount: chunks.length, videoType: "image/jpeg" });
  await setDoc(ref, ref.data);
  for (let index = 0; index < chunks.length; index++) await setDoc(doc(collection(ref, "chunks"), String(index)), { index, data: chunks[index] });
}
export async function playStory(story, load) {
  shown = story.id;
  $("#storyMedia")?.remove();
  if (!story.videoType?.startsWith("image/")) return;
  const box = el("div", "", '<img alt="Фото из истории">');
  box.id = "storyMedia"; $("#storyViewerText").before(box);
  const url = await load("story:" + story.id, collection(db, "stories", story.id, "chunks"), story.videoChunkCount, story.videoType);
  if (shown === story.id && box.isConnected) box.querySelector("img").src = url;
}
new MutationObserver(() => $("#storyViewer").classList.contains("hidden") && $("#storyMedia")?.remove()).observe($("#storyViewer"), { attributes: true });

const settings = el("div", "x-box", `<label>Фон <select id="fx"><option value="off">Выкл</option><option value="snow">Снег</option><option value="rain">Дождь</option><option value="hail">Град</option><option value="leaves">Листопад</option></select></label>
<strong>Смена пароля</strong>${["Текущий пароль", "Новый пароль"].map((n, i) => `<span class="x-pass"><input id="pw${i}" type="password" placeholder="${n}"><button type="button" aria-label="Показать или скрыть">👁</button></span>`).join("")}<button type="button" id="pwSave">Сменить пароль</button><small id="pwMsg"></small>`);
$("#mobileSettingsPanel").append(settings);
all(".x-pass button").forEach((b) => (b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === "password" ? "text" : "password"; }));
$("#pwSave").onclick = async () => {
  try {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, $("#pw0").value));
    await updatePassword(u, $("#pw1").value);
    $("#pw0").value = $("#pw1").value = ""; $("#pwMsg").textContent = "Пароль изменён";
  } catch { $("#pwMsg").textContent = "Не вышло: проверьте текущий пароль, новый — от 6 символов"; }
};
const cv = el("canvas", "x-fx"), c = cv.getContext("2d"); document.body.append(cv);
let kind = localStorage.getItem("azerta-fx") || "off", dots = [];
const reset = () => { cv.width = innerWidth; cv.height = innerHeight; dots = Array.from({ length: 70 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 1 + Math.random() * 2 })); };
$("#fx").value = kind; $("#fx").onchange = (e) => localStorage.setItem("azerta-fx", (kind = e.target.value));
addEventListener("resize", reset); reset();
(function draw() {
  c.clearRect(0, 0, cv.width, cv.height);
  if (kind !== "off") for (const d of dots) {
    d.y = (d.y + d.s * ({ rain: 6, hail: 4 }[kind] || 0.7)) % cv.height;
    const x = d.x + (kind === "snow" || kind === "leaves" ? Math.sin(d.y / 40) * 15 : 0);
    c.fillStyle = kind === "leaves" ? "#d9903f99" : "#dce6ff88";
    c.beginPath();
    if (kind === "leaves") c.ellipse(x, d.y, d.s * 3, d.s * 1.5, d.y / 30, 0, 7);
    else if (kind === "rain") c.rect(x, d.y, 1, d.s * 7);
    else c.arc(x, d.y, d.s * (kind === "hail" ? 1.6 : 1), 0, 7);
    c.fill();
  }
  requestAnimationFrame(draw);
})();

$("#mobileGamesPanel").innerHTML = '<div class="mobile-panel-heading"><h1>Игры</h1></div><button class="x-card" id="g1">🧩 Блок Бласт</button><button class="x-card" id="g2">🎄 Наряди ёлку</button><div id="game"></div>';
const SHAPES = [[0], [0, 1], [0, 8], [0, 1, 2], [0, 8, 16], [0, 1, 8, 9], [0, 8, 9], [0, 1, 2, 9]];
const R = [...Array(8).keys()];
function blast() {
  const grid = Array(64).fill(0);
  let score = 0, set = [], pick = 0;
  const deal = () => (set = [0, 1, 2].map(() => SHAPES[Math.floor(Math.random() * SHAPES.length)]));
  const fits = (s, at) => s.every((o) => at + o < 64 && (at % 8) + (o % 8) < 8 && !grid[at + o]);
  const place = (at) => {
    const s = set[pick];
    if (!s || !fits(s, at)) return;
    s.forEach((o) => (grid[at + o] = 1)); score += s.length; set[pick] = null;
    const lines = R.flatMap((n) => [R.map((k) => n * 8 + k), R.map((k) => k * 8 + n)]).filter((l) => l.every((i) => grid[i]));
    lines.flat().forEach((i) => (grid[i] = 0)); score += lines.length * 10;
    if (set.every((x) => !x)) deal();
    pick = set.findIndex(Boolean); render();
  };
  const render = () => {
    const over = !set.some((s) => s && grid.some((_, i) => fits(s, i)));
    $("#game").innerHTML = `<p>Счёт: ${score}${over ? " · Ходов нет" : ""}</p><div class="x-grid">${grid.map((v, i) => `<button data-i="${i}" class="${v ? "on" : ""}"></button>`).join("")}</div><div class="x-row">${set.map((s, n) => `<button data-p="${n}" class="x-piece${n === pick ? " sel" : ""}">${s ? [0, 1, 2, 8, 9, 10, 16, 17, 18].map((i) => `<i class="${s.includes(i) ? "on" : ""}"></i>`).join("") : ""}</button>`).join("")}</div><button class="x-card" id="again">Играть заново</button>`;
    all("#game [data-i]").forEach((b) => (b.onclick = () => place(+b.dataset.i)));
    all("#game [data-p]").forEach((b) => (b.onclick = () => { if (set[b.dataset.p]) { pick = +b.dataset.p; render(); } }));
    $("#again").onclick = blast;
  };
  deal(); render();
}
function tree() {
  let toy = "🔴", n = 0;
  $("#game").innerHTML = `<p id="left">Выберите игрушку и повесьте 10 штук</p><div class="x-row">${["🔴", "🔵", "⭐", "🔔", "🎀"].map((t) => `<button class="x-piece">${t}</button>`).join("")}</div><div id="tree"><div></div></div><button class="x-card" id="again">Играть заново</button>`;
  all("#game .x-piece").forEach((b) => (b.onclick = () => (toy = b.textContent)));
  $("#tree div").onclick = (e) => {
    if (n >= 10) return;
    const r = $("#tree").getBoundingClientRect(), t = el("span", "", toy);
    t.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
    $("#tree").append(t);
    $("#left").textContent = ++n < 10 ? `Осталось: ${10 - n}` : "Победа! Ёлка наряжена 🎉";
  };
  $("#again").onclick = tree;
}
$("#g1").onclick = blast; $("#g2").onclick = tree;

// ── Сообщения об ошибках ──
const ADMINS = ["moroz@azerta.local", "zima9773@azerta.local"];
const bugs = el("div", "x-box", '<strong>Сообщить об ошибке</strong><textarea id="bugText" rows="3" maxlength="1000" placeholder="Что сломалось?"></textarea><button type="button" id="bugSend">Отправить</button><small id="bugMsg"></small><div id="bugMine" class="x-list"></div><div id="bugInbox" class="x-list"></div>');
$("#mobileSettingsPanel").append(bugs);
const fail = () => ($("#bugMsg").textContent = "Не получилось. Проверьте интернет и правила Firestore.");
$("#bugSend").onclick = async () => {
  const text = $("#bugText").value.trim(), u = auth.currentUser;
  if (!text || !u) return;
  try {
    await addDoc(collection(db, "reports"), { fromUid: u.uid, fromNick: u.email.split("@")[0], text, status: "open", createdAt: serverTimestamp() });
    $("#bugText").value = ""; $("#bugMsg").textContent = "Отправлено";
  } catch { fail(); }
};
const item = (text, action) => { const b = el("button", "x-card"); b.type = "button"; b.textContent = text; b.onclick = action; return b; };
function answer(snap) {
  const r = snap.data();
  const d = el("div", "modal-overlay", '<div class="modal-card x-box"><strong></strong><p></p><textarea rows="4" maxlength="1000" placeholder="Ваш ответ"></textarea><button type="button">Ответить</button><button type="button">Закрыть</button><small></small></div>');
  d.querySelector("strong").textContent = "@" + r.fromNick;
  d.querySelector("p").textContent = r.text;
  const [send, close] = d.querySelectorAll("button");
  close.onclick = () => d.remove();
  send.onclick = async () => {
    const reply = d.querySelector("textarea").value.trim();
    if (!reply) return;
    send.disabled = true;
    try { await updateDoc(snap.ref, { reply, status: "answered" }); d.remove(); }
    catch { send.disabled = false; d.querySelector("small").textContent = "Не отправлено: возможно, уже ответил другой админ"; }
  };
  document.body.append(d);
}
let subs = [];
onAuthStateChanged(auth, (u) => {
  subs.forEach((stop) => stop()); subs = [];
  $("#bugMine").replaceChildren(); $("#bugInbox").replaceChildren();
  if (!u) return;
  const reports = collection(db, "reports");
  subs.push(onSnapshot(query(reports, where("fromUid", "==", u.uid)), (s) => {
    $("#bugMine").replaceChildren(...s.docs.filter((x) => x.data().reply).map((x) => item(`Ответ: ${x.data().reply} (нажмите, чтобы убрать)`, () => deleteDoc(x.ref).catch(fail))));
  }, fail));
  if (ADMINS.includes(u.email)) subs.push(onSnapshot(query(reports, where("status", "==", "open")), (s) => {
    $("#bugInbox").replaceChildren(...s.docs.map((x) => item(`@${x.data().fromNick}: ${x.data().text.slice(0, 60)}`, () => answer(x))));
  }, fail));
});

// ── Стрелки прокрутки настроек ──
const arrows = el("div", "x-arrows", '<button type="button" aria-label="Вверх">↑</button><button type="button" aria-label="Вниз">↓</button>');
$("#appView").append(arrows);
arrows.querySelectorAll("button").forEach((b, i) => (b.onclick = () => {
  const p = $("#mobileSettingsPanel");
  p.scrollBy({ top: (i ? 1 : -1) * p.clientHeight * 0.7, behavior: "smooth" });
}));
