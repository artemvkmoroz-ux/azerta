// Вход на компьютере по QR-коду с телефона
import { auth } from "./firebase.js";
import { signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const WORKER_URL = "https://azerta.artemvkmoroz.workers.dev";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const post = (body) => fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const digits = (id) => String([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 10000, 7)).padStart(4, "0");

async function show() {
  const secret = b64(crypto.getRandomValues(new Uint8Array(32)));
  const id = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)));
  const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box"), img = el("img", "g-qr"), note = el("small", "", "Ждём подтверждения…");
  let timer;
  const close = () => { clearInterval(timer); d.remove(); };
  box.append(el("strong", "", "Вход по QR-коду"), el("p", "", "Наведите камеру телефона, на котором вы уже вошли в Azerta."), img, el("strong", "", `Код: ${digits(id)}`), note, btn("Закрыть", close));
  d.append(box); document.body.append(d);
  try {
    const QR = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm")).default;
    img.src = await QR.toDataURL(`${location.origin}${location.pathname}#qr=${id}`);
  } catch { note.textContent = "Не удалось создать QR-код"; return; }
  const until = Date.now() + 120000;
  timer = setInterval(async () => {
    if (Date.now() > until) { clearInterval(timer); note.textContent = "Код устарел. Закройте и откройте снова."; return; }
    try {
      const response = await post({ action: "qr-claim", secret });
      if (response.status !== 200) return;
      clearInterval(timer);
      await signInWithCustomToken(auth, await response.text());
      d.remove();
    } catch (error) { console.warn(error); note.textContent = "Не получилось войти"; }
  }, 2500);
}
const start = btn("📱 Войти по QR-коду", () => show().catch(console.warn));
$("#nickname").closest("form").after(start);

// на телефоне: подтверждение
function approve() {
  const id = location.hash.match(/^#qr=([\w-]{43})$/)?.[1];
  if (!id || !auth.currentUser) return;
  history.replaceState(null, "", location.pathname);
  if (!confirm(`Впустить компьютер в ваш аккаунт?\nКод на экране компьютера должен быть ${digits(id)}.\n\nЕсли код вам прислал другой человек, нажмите «Отмена»: он получит ваш аккаунт.`)) return;
  auth.currentUser.getIdToken()
    .then((idToken) => post({ action: "qr-approve", idToken, id }))
    .then((r) => alert(r.ok ? "Вход разрешён" : "Не получилось. Проверьте Cloudflare Worker."))
    .catch(() => alert("Нет связи"));
}
onAuthStateChanged(auth, approve);
addEventListener("hashchange", approve);
