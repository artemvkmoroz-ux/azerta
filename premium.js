// Подаренный Premium включается у получателя автоматически
import { auth, db } from "./firebase.js";
import { doc, getDoc, collection, query, where, onSnapshot, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

let stop, busy = false;
async function activate(uid, giftId) {
  const walletRef = doc(db, "starWallets", uid);
  const wallet = (await getDoc(walletRef)).data();
  if (!wallet || wallet.premium) return;
  const operation = doc(collection(db, "starOperations")), batch = writeBatch(db);
  batch.update(walletRef, { premium: true, lastOperationId: operation.id, updatedAt: serverTimestamp() });
  batch.set(operation, { senderId: uid, type: "premium_redeem", giftId, amount: 0, createdAt: serverTimestamp() });
  await batch.commit();
  alert("👑 Вам подарили Azerta Premium. Он уже включён!");
}
onAuthStateChanged(auth, (user) => {
  stop?.();
  if (!user) return;
  stop = onSnapshot(query(collection(db, "starGifts"), where("recipientId", "==", user.uid)), (snap) => {
    const gift = snap.docs.find((d) => d.data().itemId === "premium_gift");
    if (!gift || busy) return;
    busy = true;
    // небольшая пауза: приложение должно успеть создать кошелёк
    setTimeout(() => activate(user.uid, gift.id).catch(console.warn).finally(() => (busy = false)), 2000);
  }, console.warn);
});

// ── Функции только для Premium ──
const $ = (s) => document.querySelector(s);
const THEMES = {
  "": "",
  "Королевская": "radial-gradient(circle at 50% 0%, #6b4a00, #0d0a02 70%)",
  "Галактика": "radial-gradient(circle at 20% 10%, #5b21b6, transparent 50%), radial-gradient(circle at 90% 80%, #0e7490, #05030f 60%)",
  "Рубин": "linear-gradient(160deg, #5c0a25, #12030a 60%)",
  "Изумруд": "linear-gradient(160deg, #04503a, #02100c 60%)"
};
const promo = document.createElement("div");
promo.className = "pr-hero";
promo.innerHTML = '<strong>👑 Azerta Premium</strong><ul><li>Радужный ник</li><li>Корона рядом с именем</li><li>Золотая карточка профиля</li><li>Особые темы приложения</li></ul><label>Тема Premium <select></select></label><small></small>';
const select = promo.querySelector("select"), note = promo.querySelector("small");
Object.keys(THEMES).forEach((n) => select.add(new Option(n || "Обычная", n)));
$("#starsDialog .modal-card").prepend(promo);

const themeStyle = document.createElement("style"), crowns = document.createElement("style");
document.head.append(themeStyle, crowns);
let mine = false, stops = [];
function applyTheme() {
  const name = mine ? localStorage.getItem("azerta-premium-theme") || "" : "";
  themeStyle.textContent = THEMES[name] ? `.mobile-tab-panel,#messages,.sub-page{background:${THEMES[name]}!important}` : "";
  select.value = name;
  select.disabled = !mine;
  note.textContent = mine ? "Premium активен ✓" : "Функции откроются после покупки Premium.";
}
select.onchange = () => { localStorage.setItem("azerta-premium-theme", select.value); applyTheme(); };
onAuthStateChanged(auth, (user) => {
  stops.forEach((s) => s()); stops = []; mine = false; crowns.textContent = ""; applyTheme();
  if (!user) return;
  // кто с Premium: корона и золотая карточка
  stops.push(onSnapshot(query(collection(db, "starWallets"), where("premium", "==", true)), (snap) => {
    const ids = snap.docs.map((d) => d.id).filter((id) => /^\w+$/.test(id));
    mine = ids.includes(user.uid);
    crowns.textContent = ids.map((id) => `strong[data-uid="${id}"]::before{content:"👑 ";-webkit-text-fill-color:initial}.p-card:has([data-uid="${id}"]){background:linear-gradient(160deg,#5a4300,#17120a 65%);box-shadow:0 0 0 2px #ffd23f,0 0 40px #ffd23f66}`).join("");
    applyTheme();
  }, console.warn));
});
document.addEventListener("click", (e) => {
  const rainbow = e.target.closest("button");
  if (rainbow?.textContent === "🌈 Радужный" && !mine) {
    e.stopImmediatePropagation();
    alert("👑 Радужный ник доступен только с Azerta Premium.");
  }
}, true);
