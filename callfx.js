const $ = (s) => document.querySelector(s);
const active = $("#activeCall"), incoming = $("#incomingCall"), audio = $("#remoteAudio"), local = $("#localVideo");
const card = active.querySelector(".active-call-card");
const cv = document.createElement("canvas"); cv.className = "call-fx"; active.prepend(cv);
const c = cv.getContext("2d");
const flip = document.createElement("button");
flip.type = "button"; flip.className = "call-flip"; flip.textContent = "🔄"; flip.setAttribute("aria-label", "Переключить камеру");
card.append(flip);
const stars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.8 + 0.4 }));
let ctx, analyser, source, stream, frame, buzz, data = new Uint8Array(64);

// звуковые волны по голосу собеседника
function listen() {
  if (!audio.srcObject || audio.srcObject === stream) return;
  stream = audio.srcObject;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    source?.disconnect();
    analyser = ctx.createAnalyser(); analyser.fftSize = 128;
    source = ctx.createMediaStreamSource(stream); source.connect(analyser);
  } catch (error) { console.warn(error); }
}
function draw(time) {
  listen();
  cv.width = innerWidth; cv.height = innerHeight;
  analyser?.getByteFrequencyData(data);
  c.fillStyle = "#fff";
  for (const s of stars) {
    c.globalAlpha = 0.25 + 0.25 * Math.sin(time / 500 + s.x * 20);
    c.beginPath(); c.arc(s.x * cv.width, ((s.y - time / 60000 + 1) % 1) * cv.height, s.s, 0, 7); c.fill();
  }
  const avatar = $("#remoteAudioAvatar");
  if (!avatar.classList.contains("hidden")) {
    const r = $("#callAvatar").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    c.globalAlpha = 0.9; c.lineWidth = 4; c.lineCap = "round";
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2, v = data[i % 28] / 255;
      const from = r.width / 2 + 14, to = from + 5 + v * 55;
      c.strokeStyle = `hsl(${250 + v * 90 + i} 100% 72%)`;
      c.beginPath(); c.moveTo(x + Math.cos(a) * from, y + Math.sin(a) * from); c.lineTo(x + Math.cos(a) * to, y + Math.sin(a) * to); c.stroke();
    }
  }
  frame = requestAnimationFrame(draw);
}
const watch = (node, onShow, onHide) => {
  let open = false;
  new MutationObserver(() => {
    const now = !node.classList.contains("hidden");
    if (now !== open) (open = now) ? onShow() : onHide();
  }).observe(node, { attributes: true, attributeFilter: ["class"] });
};
watch(active, () => { frame = requestAnimationFrame(draw); }, () => {
  cancelAnimationFrame(frame); source?.disconnect(); analyser = stream = null; data.fill(0);
  active.classList.remove("clean"); local.style.cssText = "";
});
watch(incoming, () => { const go = () => navigator.vibrate?.([400, 200, 400]); go(); buzz = setInterval(go, 1800); }, () => { clearInterval(buzz); navigator.vibrate?.(0); });
active.addEventListener("click", () => ctx?.resume());

// нажатие на видео собеседника прячет кнопки
$("#remoteVideo").addEventListener("click", () => active.classList.toggle("clean"));
// своё видео можно перетаскивать
let grab;
local.addEventListener("pointerdown", (e) => { const r = local.getBoundingClientRect(); grab = [e.clientX - r.left, e.clientY - r.top]; local.setPointerCapture(e.pointerId); });
local.addEventListener("pointermove", (e) => {
  if (!grab) return;
  const base = card.getBoundingClientRect();
  Object.assign(local.style, { position: "absolute", right: "auto", bottom: "auto", left: `${e.clientX - base.left - grab[0]}px`, top: `${e.clientY - base.top - grab[1]}px` });
});
local.addEventListener("pointerup", () => (grab = null));
local.addEventListener("pointercancel", () => (grab = null));

// передняя / задняя камера
let facing = "user";
flip.onclick = async () => {
  const call = window.azertaCall?.(), old = call?.localStream?.getVideoTracks()[0];
  if (!old || !call.peer) return;
  flip.disabled = true;
  const next = facing === "user" ? "environment" : "user";
  try {
    old.stop();
    const track = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } })).getVideoTracks()[0];
    if (window.azertaCall() !== call) return track.stop();
    track.enabled = old.enabled;
    await call.peer.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(track);
    call.localStream.removeTrack(old); call.localStream.addTrack(track);
    local.srcObject = call.localStream;
    facing = next;
  } catch (error) { console.warn("Не удалось переключить камеру", error); }
  finally { flip.disabled = false; }
};
new MutationObserver(() => (flip.hidden = local.classList.contains("hidden"))).observe(local, { attributes: true, attributeFilter: ["class"] });
flip.hidden = true;

// ── Значки, темы и салют при соединении ──
const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const phone = '<path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2 4.6.9.9 4c-10 2-20-8-18-18l4 .9.9 4.6z"/>';
$("#muteCall").innerHTML = icon('<path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-7-4h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11Z"/>');
$("#cameraCall").innerHTML = icon('<path d="M3 6h12v4l6-4v12l-6-4v4H3z"/>');
$("#acceptCall").innerHTML = icon(phone);
for (const id of ["#hangupCall", "#declineCall"]) $(id).innerHTML = icon(`<g transform="rotate(135 12 12)">${phone}</g>`);

const themes = ["", "ocean", "sunset", "aurora"];
let theme = Number(localStorage.getItem("azerta-call-theme")) || 0;
const paint = () => themes.forEach((name, i) => name && [active, incoming].forEach((n) => n.classList.toggle("t-" + name, i === theme % 4)));
const palette = document.createElement("button");
palette.type = "button"; palette.className = "call-theme"; palette.textContent = "🎨"; palette.setAttribute("aria-label", "Сменить тему звонка");
palette.onclick = () => { theme = (theme + 1) % 4; localStorage.setItem("azerta-call-theme", theme); paint(); };
card.append(palette); paint();

const state = $("#callState");
let was = false;
new MutationObserver(() => {
  const now = state.textContent === "НА СВЯЗИ";
  if (now && !was) for (let i = 0; i < 28; i++) {
    const p = document.createElement("i");
    p.className = "call-spark";
    p.style.cssText = `--x:${Math.cos(i) * (90 + (i % 5) * 30)}px;--y:${Math.sin(i) * (90 + (i % 7) * 25)}px;background:hsl(${i * 37} 100% 70%)`;
    active.append(p);
    setTimeout(() => p.remove(), 1200);
  }
  was = now;
  active.classList.toggle("live", now);
}).observe(state, { childList: true, characterData: true, subtree: true });

// ── Демонстрация экрана ──
if (navigator.mediaDevices?.getDisplayMedia) {
  const share = document.createElement("button");
  share.type = "button"; share.className = "call-share"; share.textContent = "🖥";
  share.setAttribute("aria-label", "Демонстрация экрана (в видеозвонке)");
  card.append(share);
  share.onclick = async () => {
    const call = window.azertaCall?.(), camera = call?.localStream?.getVideoTracks()[0];
    const sender = call?.peer?.getSenders().find((s) => s.track?.kind === "video");
    if (!camera || !sender) return alert("Демонстрация доступна в видеозвонке");
    try {
      const screen = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0];
      await sender.replaceTrack(screen);
      screen.onended = () => sender.replaceTrack(call.localStream.getVideoTracks()[0]).catch(console.warn);
      const stopIfOver = setInterval(() => { if (window.azertaCall?.() !== call) { screen.stop(); clearInterval(stopIfOver); } }, 1000);
    } catch (error) { console.warn(error); }
  };
}

// ── Оценка качества после разговора ──
let talked = false;
new MutationObserver(() => {
  if (!active.classList.contains("hidden")) { talked ||= state.textContent === "НА СВЯЗИ"; return; }
  if (!talked) return;
  talked = false;
  const d = document.createElement("div");
  d.className = "modal-overlay";
  d.innerHTML = '<div class="modal-card x-box"><strong>Как было качество звонка?</strong><div class="x-row">' + [1, 2, 3, 4, 5].map((n) => `<button type="button" class="x-card">${n}★</button>`).join("") + "</div></div>";
  d.querySelectorAll("button").forEach((b, i) => (b.onclick = () => {
    d.remove();
    if (i < 3) window.azertaRate?.(i + 1);
  }));
  d.onclick = (e) => e.target === d && d.remove();
  document.body.append(d);
}).observe(active, { attributes: true, subtree: true, childList: true });
