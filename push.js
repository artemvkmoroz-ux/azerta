import { auth, db } from "./firebase.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getMessaging, getToken, deleteToken, isSupported } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Впишите сюда адрес вашего Cloudflare Worker
const WORKER_URL = "https://azerta.artemvkmoroz.workers.dev";
const VAPID = "BNKmmT4B2T2UEOZFaQlpzMzFYWF6LOxYEKsftThJtovEdrHiwjJyisYa_xLBi00iEmrbg-T9h69yjhC3SuS6bd0";

async function register() {
  const serviceWorkerRegistration = await navigator.serviceWorker.register("./sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(getApp()), { vapidKey: VAPID, serviceWorkerRegistration });
  await setDoc(doc(db, "pushTokens", auth.currentUser.uid), { token });
}
const button = Object.assign(document.createElement("button"), { type: "button", className: "x-card", textContent: "🔔 Уведомления при закрытом приложении" });
const isIPhone = /iphone|ipad|ipod/i.test(navigator.userAgent);
const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
const IPHONE_HELP = "На iPhone откройте Azerta в Safari, нажмите «Поделиться» → «На экран «Домой»», затем запустите Azerta с нового значка и включите уведомления.";
button.onclick = async () => {
  if (isIPhone && !installed) return alert(IPHONE_HELP);
  if (!("Notification" in window)) return alert("Этот браузер не поддерживает уведомления. На iPhone нужна iOS 16.4 или новее.");
  const permission = Notification.requestPermission(); // до любых await, иначе iPhone не покажет запрос
  try {
    if ((await permission) !== "granted") return alert("Разрешите уведомления в настройках телефона.");
    if (!(await isSupported())) return alert("Этот браузер не поддерживает уведомления.");
    await register();
    localStorage.setItem("azerta-push", "1");
    alert("Уведомления включены на этом устройстве");
  } catch (error) { console.warn(error); alert("Не получилось включить уведомления: " + error.message); }
};

document.querySelector("#mobileSettingsPanel").append(button);

let wasIn = false;
onAuthStateChanged(auth, async (user) => {
  try {
    if (user && localStorage.getItem("azerta-push") && Notification.permission === "granted") await register();
    if (!user && wasIn && localStorage.getItem("azerta-push")) await deleteToken(getMessaging(getApp()));
  } catch (error) { console.warn(error); }
  wasIn = Boolean(user);
});

window.azertaNotify = async (payload) => {
  try {
    await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, idToken: await auth.currentUser.getIdToken() }) });
  } catch (error) { console.warn("Уведомление не отправлено", error); }
};

// предложить уведомления сразу после входа
async function ask() {
  if (!auth.currentUser || localStorage.getItem("azerta-push") || localStorage.getItem("azerta-push-later") > Date.now()) return;
  const needsInstall = isIPhone && !installed;
  if (!needsInstall && (!("Notification" in window) || Notification.permission === "denied" || !(await isSupported()))) return;
  if (document.querySelector("#pushAsk")) return;
  const d = document.createElement("div");
  d.id = "pushAsk"; d.className = "modal-overlay";
  d.innerHTML = '<div class="modal-card x-box"><strong>🔔 Включить уведомления?</strong><p>Сообщения и звонки будут приходить, даже когда Azerta закрыта.</p><button type="button" class="x-card">Включить</button><button type="button" class="x-card">Позже</button></div>';
  d.style.zIndex = 1500;
  const [yes, later] = d.querySelectorAll("button");
  yes.onclick = () => { d.remove(); button.click(); };
  later.onclick = () => { localStorage.setItem("azerta-push-later", Date.now() + 86400000); d.remove(); };
  if (needsInstall) { d.querySelector("p").textContent = IPHONE_HELP; yes.textContent = "Понятно"; yes.onclick = later.onclick; }
  document.body.append(d);
}
onAuthStateChanged(auth, (user) => {
  if (user) setTimeout(() => ask().catch(console.warn), 1500);
  else document.querySelector("#pushAsk")?.remove();
});
