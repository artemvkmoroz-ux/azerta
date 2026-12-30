// Подарки из папки gifts: название подарка = имя .gif без расширения
import { auth, db } from "./firebase.js";
import { doc, collection, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const PRICE = 100; // если файла нет в prices.json
let prices = {};
const safe = (text) => text.replace(/[<>"'&\/\\]/g, "");

async function listGifts() {
  let names;
  if (location.hostname.endsWith(".github.io")) {
    const owner = location.hostname.split(".")[0];
    const repo = location.pathname.split("/").filter((p) => p && !p.includes("."))[0] || location.hostname;
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/gifts`);
    if (response.ok) names = (await response.json()).map((f) => f.name);
  }
  if (!names) names = await (await fetch("gifts/list.json", { cache: "no-cache" })).json();
  return names.filter((n) => /\.gif$/i.test(n));
}
function add(files) {
  const gifts = window.azertaGifts; // общий список приложения: старые подарки остаются
  if (!gifts) return;
  for (const file of files) {
    const name = safe(file.replace(/\.gif$/i, "")), id = `gif:${name}`;
    const price = Number.isInteger(prices[file]) && prices[file] > 0 ? prices[file] : PRICE;
    const old = gifts.find((g) => g.id === id);
    if (!name || old) { if (old) old.price = price; continue; }
    const src = "gifts/" + encodeURIComponent(file).replace(/'/g, "%27");
    gifts.push({ id, name, emoji: "🎁", price, art: `<img class="lux-gift" src="${src}" alt="" loading="lazy">` });
  }
  window.azertaRenderGifts?.();
}
// сначала сохранённый список, чтобы подарки в чатах были видны сразу
try {
  prices = JSON.parse(localStorage.getItem("azerta-gift-prices")) || {};
  add(JSON.parse(localStorage.getItem("azerta-gift-files")) || []);
} catch {}
(async () => {
  const response = await fetch("gifts/prices.json", { cache: "no-cache" });
  if (response.ok) prices = await response.json();
  else console.warn("Нет gifts/prices.json");
  const files = await listGifts();
  localStorage.setItem("azerta-gift-prices", JSON.stringify(prices));
  localStorage.setItem("azerta-gift-files", JSON.stringify(files));
  add(files);
})().catch((error) => console.warn("Подарки не загрузились", error));

// покупка подарка себе
let busy = false;
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-buy-self]"), user = auth.currentUser;
  const gift = button && window.azertaGifts.find((g) => g.id === button.dataset.buySelf);
  if (!gift || !user || busy || !confirm(`Купить себе «${gift.name}» за ${gift.price} ⭐?`)) return;
  busy = true;
  try {
    const walletRef = doc(db, "starWallets", user.uid), operation = doc(collection(db, "starOperations"));
    const unlimited = ["moroz@azerta.local", "zima9773@azerta.local"].includes(user.email);
    await runTransaction(db, async (tx) => {
      const wallet = (await tx.get(walletRef)).data();
      if (!wallet) throw new Error("Кошелёк ещё не создан");
      if (!unlimited && wallet.balance < gift.price) throw new Error("Не хватает звёзд");
      tx.update(walletRef, { balance: unlimited ? wallet.balance : wallet.balance - gift.price, lastOperationId: operation.id, updatedAt: serverTimestamp() });
      tx.set(operation, { senderId: user.uid, type: "gift_self", itemId: gift.id, recipientId: user.uid, chatId: "", amount: gift.price, createdAt: serverTimestamp() });
      tx.set(doc(db, "starGifts", operation.id), { senderId: user.uid, recipientId: user.uid, chatId: "", operationId: operation.id, itemId: gift.id, amount: gift.price, senderName: "Вы", createdAt: serverTimestamp() });
    });
    alert(`«${gift.name}» теперь в ваших подарках`);
  } catch (error) {
    alert(error.code ? "Не получилось. Опубликуйте новый firestore.rules." : error.message);
  } finally { busy = false; }
});
