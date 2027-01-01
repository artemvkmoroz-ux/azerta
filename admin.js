// Админ-панель: видна только @moroz. Права проверяются правилами Firestore.
import { auth, db } from "./firebase.js";
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, onSnapshot, serverTimestamp, query, where, orderBy, writeBatch, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };

const page = el("div", "sub-page"), head = el("header"), body = el("div", "x-box");
page.hidden = true; head.append(el("strong", "", "Админ-панель"), btn("✕", () => (page.hidden = true), "")); page.append(head, body); document.body.append(page);
const entry = btn("🛠 Админ-панель", () => { page.hidden = false; load(); });
entry.hidden = true; $("#mobileLogoutButton").before(entry);

const stats = el("p"), search = el("input"), list = el("div", "x-list"), note = el("small"), text = el("textarea");
search.placeholder = "Поиск по имени или нику"; text.placeholder = "Объявление для всех пользователей"; text.maxLength = 300; text.rows = 3;
const adminNickname = el("input"), grantAdmin = btn("Выдать админ-панель", () => grantPanelAdmin());
adminNickname.placeholder = "Ник пользователя без @";
const supportList = el("div", "x-list"), supportMessages = el("div", "x-list"), supportReply = el("textarea"), supportSend = btn("Ответить", () => sendSupportReply());
supportReply.placeholder = "Ответ пользователю"; supportReply.rows = 3;
const act = async (promise) => { try { await promise; note.textContent = "Готово"; await load(); } catch (e) { console.warn(e); note.textContent = "Не получилось. Опубликованы ли новые правила?"; } };
body.append(stats, el("strong", "", "Объявление"), text,
  btn("Опубликовать", () => text.value.trim() && act(setDoc(doc(db, "announcements", "current"), { text: text.value.trim(), createdAt: serverTimestamp() }))),
  btn("Убрать объявление", () => act(deleteDoc(doc(db, "announcements", "current")))),
  el("strong", "", "Технические работы"),
  btn("Включить", () => confirm("Закрыть Azerta для всех, кроме вас?") && act(setDoc(doc(db, "config", "maintenance"), { on: true }))),
  btn("Выключить", () => act(setDoc(doc(db, "config", "maintenance"), { on: false }))),
  el("strong", "", "Чат поддержки"), supportList, supportMessages, supportReply, supportSend,
  el("strong", "", "Доступ к админ-панели"), adminNickname, grantAdmin,
  el("strong", "", "Пользователи"), search, note, list);

let users = [], verified = new Set(), banned = new Set(), testers = new Set(), panelAdmins = new Set(), roleBadges = new Map();
let isOwner = false, supportChats = [], activeSupportChat = null, supportStop = null;

async function grantPanelAdmin() {
  if (!isOwner) return;
  const nickname = adminNickname.value.trim().replace(/^@/, "").toLowerCase();
  if (!nickname) { note.textContent = "Введите ник пользователя."; return; }
  try {
    const claim = await getDoc(doc(db, "usernameClaims", nickname));
    if (!claim.exists()) throw new Error("Пользователь с таким ником не найден.");
    const uid = claim.data().uid;
    await setDoc(doc(db, "adminPanels", uid), { uid, grantedBy: auth.currentUser.uid, grantedAt: serverTimestamp() });
    adminNickname.value = "";
    note.textContent = `Админ-панель выдана @${nickname}`;
    await load();
  } catch (error) {
    note.textContent = error.message || "Не удалось выдать админ-панель.";
  }
}

function openSupportChatForAdmin(chat) {
  activeSupportChat = chat;
  supportStop?.();
  supportStop = onSnapshot(query(collection(db, "chats", chat.id, "messages"), orderBy("createdAt", "asc")), (snapshot) => {
    supportMessages.replaceChildren(...snapshot.docs.map((item) => {
      const message = item.data();
      return el("div", "g-row", `${message.senderName || "Пользователь"}: ${message.text || "Вложение"}`);
    }));
  }, (error) => { note.textContent = "Не удалось загрузить переписку поддержки."; console.warn(error); });
}

async function sendSupportReply() {
  const text = supportReply.value.trim();
  if (!text || !activeSupportChat) return;
  supportSend.disabled = true;
  const chatRef = doc(db, "chats", activeSupportChat.id);
  const messageRef = doc(collection(chatRef, "messages"));
  const senderName = `Администратор @${auth.currentUser.email?.split("@")[0] || "support"}`;
  const message = {
    senderId: auth.currentUser.uid,
    senderName,
    text,
    imageURL: "",
    mediaURL: "",
    mediaType: "",
    messageKind: "",
    circleTheme: "",
    imageChunkCount: 0,
    imageMimeType: "",
    mediaChunkCount: 0,
    mediaMimeType: "",
    duration: 0,
    mediaReady: true,
    createdAt: serverTimestamp(),
    readBy: [auth.currentUser.uid],
    hiddenFor: [],
    deleted: false
  };
  try {
    const batch = writeBatch(db);
    batch.set(messageRef, message);
    batch.update(chatRef, {
      lastMessage: { text, senderId: auth.currentUser.uid, senderName, mediaType: "", messageKind: "" },
      lastMessageId: messageRef.id,
      lastSenderId: auth.currentUser.uid,
      updatedAt: serverTimestamp()
    });
    await batch.commit();
    supportReply.value = "";
  } catch (error) {
    console.warn(error);
    note.textContent = "Не удалось отправить ответ: проверьте новые правила.";
  } finally {
    supportSend.disabled = false;
  }
}

async function load() {
  try {
    const [u, v, b, t, admins, roles] = await Promise.all(["userDirectory", "verifiedUsers", "banned", "testers", "adminPanels", "roleBadges"].map((n) => getDocs(collection(db, n))));
    users = u.docs.map((d) => ({ ...d.data(), uid: d.id }));
    verified = new Set(v.docs.map((d) => d.id)); banned = new Set(b.docs.filter((d) => !d.data().until || d.data().until.toMillis() > Date.now()).map((d) => d.id));
    testers = new Set(t.docs.map((d) => d.id));
    panelAdmins = new Set(admins.docs.map((d) => d.id));
    roleBadges = new Map(roles.docs.map((d) => [d.id, d.data()]));
    const online = users.filter((x) => x.isOnline && Date.now() - (x.lastActive?.toMillis?.() || 0) < 75000).length;
    stats.textContent = `Пользователей: ${users.length} · в сети: ${online} · с галочкой: ${verified.size} · заблокировано: ${banned.size}`;
    render();
  } catch (e) { console.warn(e); stats.textContent = "Не загрузилось. Опубликуйте новые правила."; }
}
function render() {
  const q = search.value.trim().toLowerCase().replace(/^@/, "");
  list.replaceChildren(...users.filter((u) => `${u.name} ${u.nickname}`.toLowerCase().includes(q)).slice(0, 50).map((u) => {
    const line = el("div", "g-row");
    line.style.flexWrap = "wrap";
    line.append(el("span", "", `${u.name || "?"} @${u.nickname}${banned.has(u.uid) ? " ⛔" : ""}`));
    const badge = doc(db, "verifiedUsers", u.uid), ban = doc(db, "banned", u.uid);
    line.append(btn(verified.has(u.uid) ? "Снять ✓" : "Дать ✓", () => act(verified.has(u.uid) ? deleteDoc(badge)
      : setDoc(badge, { uid: u.uid, nickname: u.nickname, name: u.name || u.nickname, grantedBy: auth.currentUser.uid, grantedAt: serverTimestamp() }))));
    const tester = doc(db, "testers", u.uid);
    line.append(btn(testers.has(u.uid) ? "Снять 🧪" : "Тестер 🧪", () => act(testers.has(u.uid) ? deleteDoc(tester) : setDoc(tester, { at: serverTimestamp() }))));
    if (isOwner) {
      const roleRef = doc(db, "roleBadges", u.uid);
      const role = roleBadges.get(u.uid)?.role;
      ["developer", "creator", "support"].forEach((value) => {
        const label = value === "developer" ? "DEV" : value === "creator" ? "Создатель" : "Поддержка";
        line.append(btn(role === value ? `Снять ${label}` : `Значок ${label}`, () =>
          act(role === value ? deleteDoc(roleRef) : setDoc(roleRef, {
            uid: u.uid,
            role: value,
            grantedBy: auth.currentUser.uid,
            grantedAt: serverTimestamp()
          }))));
      });
    }
    if (isOwner && u.uid !== auth.currentUser.uid) {
      const panel = doc(db, "adminPanels", u.uid);
      line.append(btn(panelAdmins.has(u.uid) ? "Снять админ-панель" : "Выдать админ-панель", () =>
        act(panelAdmins.has(u.uid) ? deleteDoc(panel) : setDoc(panel, {
          uid: u.uid,
          grantedBy: auth.currentUser.uid,
          grantedAt: serverTimestamp()
        }))));
    }
    if (u.uid !== auth.currentUser.uid) {
      const banFor = (days) => confirm(`Забанить @${u.nickname} ${days ? `на ${days} дн.` : "навсегда"}?`) && act(setDoc(ban, days ? { until: new Date(Date.now() + days * 86400000) } : { at: serverTimestamp() }));
      if (banned.has(u.uid)) line.append(btn("Разбанить", () => act(deleteDoc(ban))));
      else line.append(btn("Бан 1 д", () => banFor(1)), btn("7 д", () => banFor(7)), btn("∞", () => banFor(0)));
    }
    return line;
  }));
}
search.oninput = render;

const banner = btn("", () => { localStorage.setItem("azerta-seen", banner.textContent); banner.hidden = true; }, "a-banner");
banner.hidden = true; document.body.append(banner);
let stop, supportChatsStop;
onAuthStateChanged(auth, async (user) => {
  stop?.(); supportChatsStop?.(); supportStop?.(); entry.hidden = true; page.hidden = true; banner.hidden = true;
  if (!user) return;
  stop = onSnapshot(doc(db, "announcements", "current"), (s) => {
    banner.textContent = s.exists() ? `📢 ${s.data().text} ✕` : "";
    banner.hidden = !s.exists() || localStorage.getItem("azerta-seen") === banner.textContent;
  }, console.warn);
  const claim = await getDoc(doc(db, "usernameClaims", "moroz")).catch(() => null);
  isOwner = claim?.data()?.uid === user.uid;
  const panel = await getDoc(doc(db, "adminPanels", user.uid)).catch(() => null);
  entry.hidden = !(isOwner || panel?.exists());
  grantAdmin.hidden = !isOwner;
  adminNickname.hidden = !isOwner;
  if (!entry.hidden) {
    supportChatsStop = onSnapshot(query(collection(db, "chats"), where("type", "==", "support")), (snapshot) => {
      supportChats = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      supportList.replaceChildren(...supportChats.map((chat) => btn(
        chat.lastMessage?.text || chat.title || "Чат поддержки",
        () => openSupportChatForAdmin(chat),
        "x-card"
      )));
    }, (error) => console.warn("Не удалось загрузить чаты поддержки.", error));
  }
});
