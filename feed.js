import { auth, db } from "./firebase.js";
import { doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, updateDoc, collection, query, orderBy, limit, onSnapshot, serverTimestamp, getCountFromServer } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };

// удаление без следов
window.azertaPurge = async (root, parentId, messageId) => {
  const messages = collection(db, root, parentId, "messages");
  try {
    await deleteDoc(doc(messages, messageId));
    const m = (await getDocs(query(messages, orderBy("createdAt", "desc"), limit(1)))).docs[0]?.data();
    const lastMessage = m && !m.deleted ? { text: m.text || "", senderId: m.senderId, senderName: m.senderName || "", mediaType: m.mediaType || "", messageKind: m.messageKind || "" } : null;
    await updateDoc(doc(db, root, parentId), { lastMessage });
  } catch (error) { console.warn(error); }
};

// просмотры и комментарии в каналах
const viewed = new Set(), counts = new Map();
window.azertaPosts = (channelId, docs) => {
  if (!channelId) return;
  for (const item of docs.slice(-20)) {
    const node = document.querySelector(`[data-message-id="${CSS.escape(item.id)}"]`);
    if (!node || node.querySelector(".f-post")) continue;
    const post = doc(db, "channels", channelId, "messages", item.id);
    const bar = el("div", "f-post"), views = el("span", "", "👁 …");
    const comments = btn(`💬 ${counts.get(item.id) ?? ""}`, () => openComments(post), "f-comment");
    bar.append(views, comments);
    (node.querySelector(".message-bubble") || node).append(bar);
    (async () => {
      if (!viewed.has(item.id)) {
        viewed.add(item.id);
        await setDoc(doc(post, "views", auth.currentUser.uid), { at: serverTimestamp() }).catch(() => {}); // повторный просмотр не засчитывается
      }
      views.textContent = `👁 ${(await getCountFromServer(collection(post, "views"))).data().count}`;
      counts.set(item.id, (await getCountFromServer(collection(post, "comments"))).data().count);
      comments.textContent = `💬 ${counts.get(item.id)}`;
    })().catch(console.warn);
  }
};
function openComments(post) {
  const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box g-panel"), list = el("div", "x-list");
  const input = el("textarea"), note = el("small");
  input.maxLength = 500; input.placeholder = "Ваш комментарий";
  const stop = onSnapshot(query(collection(post, "comments"), orderBy("createdAt"), limit(100)), (snap) => {
    list.replaceChildren(...snap.docs.map((c) => {
      const data = c.data(), line = el("div", "g-row");
      line.append(el("span", "", `${data.name}: ${data.text}`));
      if (data.uid === auth.currentUser.uid) line.append(btn("✕", () => deleteDoc(c.ref)));
      return line;
    }));
  }, () => (note.textContent = "Не загрузилось. Опубликуйте новые правила."));
  box.append(el("strong", "", "Комментарии"), list, input, btn("Отправить", async () => {
    const text = input.value.trim(), uid = auth.currentUser.uid;
    if (!text) return;
    try {
      const name = (await getDoc(doc(db, "userDirectory", uid))).data()?.name || "Участник";
      await addDoc(collection(post, "comments"), { uid, name, text, createdAt: serverTimestamp() });
      input.value = "";
    } catch { note.textContent = "Не отправлено"; }
  }), note, btn("Закрыть", () => { stop(); d.remove(); }));
  d.append(box); document.body.append(d);
}

// список устройств
let id = localStorage.getItem("azerta-device");
if (!id) localStorage.setItem("azerta-device", (id = crypto.randomUUID()));
const agent = navigator.userAgent;
const deviceName = `${/iPhone|iPad/.test(agent) ? "iPhone/iPad" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "Mac" : "Устройство"} · ${/Edg/.test(agent) ? "Edge" : /Firefox/.test(agent) ? "Firefox" : /Chrome|CriOS/.test(agent) ? "Chrome" : "Safari"}`;
const list = el("div", "x-list"), section = el("div", "x-box");
section.append(el("strong", "", "Мои устройства"), list);
($("#bugText")?.closest(".sub-page > .x-box") || $("#mobileSettingsPanel")).append(section);
let stop;
onAuthStateChanged(auth, async (user) => {
  stop?.(); list.replaceChildren();
  if (!user) return;
  const devices = collection(db, "users", user.uid, "devices"), mine = doc(devices, id);
  try {
    // после нового входа старая отметка «выйти» снимается
    await setDoc(mine, { name: deviceName, lastSeen: serverTimestamp(), revoked: false });
  } catch (error) { return console.warn(error); }
  stop = onSnapshot(devices, (snap) => {
    if (snap.docs.find((d) => d.id === id)?.data().revoked) { stop(); return signOut(auth); }
    list.replaceChildren(...snap.docs.filter((d) => !d.data().revoked).map((d) => {
      const line = el("div", "g-row"), seen = d.data().lastSeen?.toDate?.().toLocaleDateString("ru-RU") || "";
      line.append(el("span", "", `${d.data().name}${d.id === id ? " (это)" : ` · ${seen}`}`));
      if (d.id !== id) line.append(btn("Выйти", () => updateDoc(d.ref, { revoked: true })));
      return line;
    }));
  }, console.warn);
});
