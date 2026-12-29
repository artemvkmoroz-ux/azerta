import { auth, db } from "./firebase.js";
import { doc, getDoc, setDoc, collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });

// значок года регистрации в карточке профиля
window.azertaCardExtra = async (card, uid) => {
  const year = (await getDoc(doc(db, "since", uid))).data()?.year;
  if (year) card.append(el("span", "y-badge", `🏅 В Azerta с ${year} года`));
};

// личная ссылка вида #u=ник
const share = el("button", "x-card", "🔗 Моя личная ссылка");
share.type = "button";
share.onclick = async () => {
  const url = `${location.origin}${location.pathname}#u=${auth.currentUser.email.split("@")[0]}`;
  try {
    if (navigator.share) return await navigator.share({ title: "Мой профиль в Azerta", url });
    await navigator.clipboard.writeText(url); alert("Ссылка скопирована:\n" + url);
  } catch (e) { if (e.name !== "AbortError") prompt("Ваша ссылка:", url); }
};
$("#mobileLogoutButton").before(share);
async function openNick() {
  const nick = location.hash.match(/^#u=([a-z0-9_]{3,24})$/i)?.[1]?.toLowerCase();
  if (!nick || !auth.currentUser) return;
  history.replaceState(null, "", location.pathname);
  const uid = (await getDoc(doc(db, "usernameClaims", nick))).data()?.uid;
  if (uid) window.azertaCard(uid); else alert(`@${nick} не найден`);
}
addEventListener("hashchange", () => openNick().catch(console.warn));

// живой значок новых сообщений
const dot = el("b", "n-badge");
dot.hidden = true;
$('.mobile-nav-item[data-mobile-tab="chats"]').append(dot);
const title = document.title;
function show(count) {
  dot.hidden = !count;
  dot.textContent = count > 99 ? "99+" : count;
  document.title = count ? `(${count}) ${title}` : title;
  (count ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.())?.catch(() => {});
}
let stop;
onAuthStateChanged(auth, (user) => {
  stop?.(); show(0);
  if (!user) return;
  setDoc(doc(db, "since", user.uid), { year: new Date(user.metadata.creationTime).getFullYear() }).catch(() => {}); // записывается один раз
  stop = onSnapshot(query(collection(db, "chats"), where("participants", "array-contains", user.uid)),
    (snap) => show(snap.docs.reduce((sum, d) => sum + (d.data().unread?.[user.uid] || 0), 0)), console.warn);
  setTimeout(() => openNick().catch(console.warn), 1500);
});
