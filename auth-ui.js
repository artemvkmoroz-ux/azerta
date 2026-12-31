// Новый вход и регистрация: стартовый экран и две формы
import { auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const view = $("#authView"), card = $(".auth-card"), form = $("#authForm");
const el = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
document.querySelector(".w-hello")?.remove();

const home = el("div", "a-home", '<img src="icon.png" alt="Azerta"><h1>AZERTA</h1>');
const oval = (text, mode) => {
  const b = el("button", "a-oval", text);
  b.type = "button"; b.onclick = () => open(mode);
  home.append(b);
};
oval("РЕГИСТРАЦИЯ", "signup");
oval("ВХОД", "signin");
const back = el("button", "a-back", "‹"), title = el("h2", "a-title");
back.type = "button"; back.setAttribute("aria-label", "Назад"); back.onclick = () => show("home");
card.prepend(back, title);
view.append(home);

$('label[for="nickname"] > span').textContent = "логин";
$('label[for="password"] > span').textContent = "пароль";

const show = (screen) => (view.dataset.screen = screen);
function open(mode) {
  $(`.auth-tab[data-auth-mode="${mode}"]`).click(); // прежняя логика входа
  const word = mode === "signup" ? "РЕГИСТРАЦИЯ" : "ВХОД";
  title.innerHTML = `${word}<br>в <b>AZERTA</b>`;
  $("#authSubmit span").textContent = word;
  show(mode);
}
// отдельного поля имени в новом дизайне нет: имя = логин (его можно изменить позже в профиле)
form.addEventListener("submit", () => {
  if (view.dataset.screen === "signup") $("#displayName").value = $("#nickname").value.trim().replace(/^@/, "");
}, true);
show("home");
onAuthStateChanged(auth, (user) => user && show("home"));

// ── живой фон и волна от нажатия ──
const sky = el("div", "a-sky", "<b></b><b></b><b></b>");
for (let i = 0; i < 36; i++) {
  const star = document.createElement("i");
  star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 5}s;animation-duration:${3 + Math.random() * 4}s`;
  sky.append(star);
}
view.prepend(sky);
view.addEventListener("pointerdown", (event) => {
  const button = event.target.closest(".a-oval, #authSubmit");
  if (!button) return;
  const box = button.getBoundingClientRect(), wave = el("span", "a-wave");
  wave.style.left = `${event.clientX - box.left}px`;
  wave.style.top = `${event.clientY - box.top}px`;
  button.append(wave);
  setTimeout(() => wave.remove(), 700);
});
