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
