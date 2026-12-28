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
button.onclick = async () => {
  try {
    if (!(await isSupported())) return alert("Этот браузер не поддерживает уведомления. На iPhone сначала добавьте Azerta на экран «Домой».");
    if ((await Notification.requestPermission()) !== "granted") return alert("Разрешите уведомления в настройках браузера.");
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
