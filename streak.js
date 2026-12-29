// Огонёк: серия дней, когда оба писали друг другу
import { auth, db } from "./firebase.js";
import { collection, query, orderBy, limit, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const DAY = 86400000;
// номер дня по московскому времени: у обоих собеседников он одинаковый
const dayOf = (ms) => Math.floor((ms + 3 * 3600000) / DAY);
const badge = document.createElement("span");
badge.className = "fire"; badge.hidden = true;
document.querySelector("#chatHeaderName").after(badge);
const loaded = new Set();

// на устройстве хранится: день -> кто в этот день писал
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
function remember(key, docs) {
  const days = read(key);
  for (const d of docs) {
    const m = d.data(), time = m.createdAt?.toMillis?.();
    if (!time || m.deleted) continue;
    const day = dayOf(time), who = (days[day] ||= []);
    if (!who.includes(m.senderId)) who.push(m.senderId);
  }
  localStorage.setItem(key, JSON.stringify(days));
  return days;
}
function draw(chatId, days, me, other) {
  const both = (day) => days[day]?.includes(me) && days[day]?.includes(other);
  const today = dayOf(Date.now());
  // последний общий день: сегодня или вчера — горит, позавчера — серый, раньше — погас
  let last = [today, today - 1, today - 2].find(both);
  let count = 0;
  for (let day = last; day !== undefined && both(day); day--) count++;
  badge.hidden = count < 3;
  if (count < 3) return;
  const grey = last === today - 2;
  const tier = count >= 100 ? 100 : count >= 30 ? 30 : count >= 10 ? 10 : 3;
  badge.className = `fire t${tier}${grey ? " grey" : ""}`;
  badge.innerHTML = `<i>🔥</i>${count}`;
  badge.title = grey ? "Огонёк гаснет! Напишите сегодня друг другу." : `Дней подряд: ${count}`;
  // праздник на 3, 10, 30 и 100 днях
  const key = `azerta-fire-party-${me}-${chatId}-${tier}-${today - count}`;
  if (!grey && count === tier && !localStorage.getItem(key)) {
    localStorage.setItem(key, "1");
    party(count);
  }
}
function party(count) {
  const box = document.createElement("div");
  box.className = "fire-party";
  box.innerHTML = `<b>🔥</b><strong>${count} дней подряд!</strong>`;
  for (let i = 0; i < 30; i++) {
    const spark = document.createElement("i");
    spark.textContent = "🔥";
    spark.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random()}s;font-size:${14 + Math.random() * 22}px`;
    box.append(spark);
  }
  box.onclick = () => box.remove();
  document.body.append(box);
  setTimeout(() => box.remove(), 3500);
}

window.azertaFire = async (chatId, docs) => {
  const me = auth.currentUser?.uid, other = window.azertaPeer?.();
  if (!me || !other) return void (badge.hidden = true);
  const key = `azerta-fire-${me}-${chatId}`;
  draw(chatId, remember(key, docs), me, other);
  if (loaded.has(key)) return;
  loaded.add(key);
  try { // один раз за запуск подгружаем историю
    const history = await getDocs(query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "desc"), limit(500)));
    const days = remember(key, history.docs);
    if (window.azertaPeer?.() === other) draw(chatId, days, me, other);
  } catch (error) { console.warn(error); loaded.delete(key); }
};
