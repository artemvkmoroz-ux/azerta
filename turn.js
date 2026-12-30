// Берёт временный доступ к TURN от Cloudflare. Если не вышло, остаются прежние настройки.
import { auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const WORKER_URL = "https://azerta.artemvkmoroz.workers.dev";

// ExpressTURN (без карты): впишите логин и пароль из личного кабинета
const EXPRESS = { username: "000000002114018840", credential: "8k/2gVSGApecu48d7Jqc2JCwzUw=" };
const express = () => (EXPRESS.username && EXPRESS.credential ? [{
  urls: ["turn:relay1.expressturn.com:3478", "turn:relay1.expressturn.com:3478?transport=tcp", "turns:relay1.expressturn.com:443?transport=tcp"],
  ...EXPRESS
}] : []);
// добавляется к тому, что уже настроено
function addExpress() {
  if (!window.azertaIce || !express().length) return;
  const others = window.azertaIce.iceServers.filter((s) => !String(s.urls).includes("expressturn"));
  window.azertaIce.iceServers = [...others, ...express()];
}
addExpress();

async function refresh() {
  if (!auth.currentUser || !window.azertaIce) return;
  const response = await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "turn", idToken: await auth.currentUser.getIdToken() }) });
  if (!response.ok) throw new Error(`TURN ${response.status}`);
  const { iceServers } = await response.json();
  if (iceServers?.length) window.azertaIce.iceServers = iceServers;
  addExpress();
}
const update = () => refresh().catch((error) => console.warn("Cloudflare TURN недоступен", error));
onAuthStateChanged(auth, update);
setInterval(update, 6 * 3600000); // доступ живёт сутки
document.addEventListener("visibilitychange", () => !document.hidden && update());
