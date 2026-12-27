import { auth, db } from "./firebase.js";
import { doc, getDoc, setDoc, addDoc, deleteDoc, updateDoc, arrayUnion, collection, query, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s), t = (s) => window.azT?.(s) || s;
const button = (text, action, cls = "x-card") => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = text; b.onclick = action; return b; };

const more = button("⋯", () => {
  const group = window.azertaGroup?.();
  if (group) return addMembers(group);
  const other = window.azertaPeer?.();
  if (!other) return alert(t("Это доступно только в личном чате"));
  const me = auth.currentUser.uid, name = $("#chatHeaderName").textContent;
  const d = document.createElement("div");
  d.className = "modal-overlay";
  d.innerHTML = '<div class="modal-card x-box"><strong></strong><textarea rows="3" maxlength="800"></textarea><small></small></div>';
  d.querySelector("strong").textContent = name;
  d.querySelector("textarea").placeholder = t("Причина жалобы");
  const msg = d.querySelector("small"), box = d.firstChild;
  box.append(
    button(t("Пожаловаться"), async () => {
      const reason = d.querySelector("textarea").value.trim();
      if (!reason) return (msg.textContent = t("Напишите причину"));
      try {
        const nick = (await getDoc(doc(db, "userDirectory", other))).data()?.nickname || other;
        await addDoc(collection(db, "reports"), { fromUid: me, fromNick: auth.currentUser.email.split("@")[0], text: `Жалоба на @${nick}: ${reason}`, status: "open", createdAt: serverTimestamp() });
        msg.textContent = t("Жалоба отправлена");
      } catch { msg.textContent = t("Не получилось"); }
    }),
    button(t("Заблокировать"), async () => {
      try { await setDoc(doc(db, "blocks", `${me}_${other}`), { blocker: me, blocked: other, name, createdAt: serverTimestamp() }); d.remove(); }
      catch { msg.textContent = t("Не получилось"); }
    }),
    button(t("Закрыть"), () => d.remove())
  );
  document.body.append(d);
}, "icon-button");
more.setAttribute("aria-label", "Блокировка и жалоба");
$("#searchChatButton").after(more);

const list = document.createElement("div");
list.className = "x-box"; list.innerHTML = "<strong>Заблокированные</strong><div class='x-list'></div>";
$("#mobileSettingsPanel").append(list);
let unsubscribe;
onAuthStateChanged(auth, (u) => {
  unsubscribe?.(); list.lastChild.replaceChildren();
  if (u) unsubscribe = onSnapshot(query(collection(db, "blocks"), where("blocker", "==", u.uid)), (s) => {
    list.lastChild.replaceChildren(...s.docs.map((x) => button(`${x.data().name} ✕`, () => deleteDoc(x.ref))));
  }, console.warn);
});

// ── Добавление участников в группу ──
function addMembers(group) {
  if (group.createdBy !== auth.currentUser.uid) return alert("Добавлять участников может только создатель группы");
  const d = document.createElement("div");
  d.className = "modal-overlay";
  d.innerHTML = '<div class="modal-card x-box"><strong>Добавить участников</strong><input placeholder="Ники через запятую"><small></small></div>';
  const msg = d.querySelector("small");
  const add = button("Добавить", async () => {
    const nicks = [...new Set(d.querySelector("input").value.toLowerCase().split(/[,\s]+/).map((n) => n.replace(/^@/, "")).filter(Boolean))];
    if (!nicks.length) return (msg.textContent = "Введите ник");
    add.disabled = true;
    try {
      const uids = [];
      for (const nick of nicks) {
        const claim = await getDoc(doc(db, "usernameClaims", nick));
        if (!claim.exists()) throw new Error(`Пользователь @${nick} не найден`);
        if (!group.participants.includes(claim.data().uid)) uids.push(claim.data().uid);
      }
      if (!uids.length) throw new Error("Они уже в группе");
      if (group.participants.length + uids.length > 100) throw new Error("В группе может быть не более 100 участников");
      const patch = { participants: arrayUnion(...uids) };
      for (const uid of uids) patch[`unread.${uid}`] = 0;
      await updateDoc(doc(db, "chats", group.id), patch);
      d.remove();
    } catch (error) {
      msg.textContent = error.code ? "Не получилось. Проверьте правила Firestore." : error.message;
      add.disabled = false;
    }
  });
  d.firstChild.append(add, button("Закрыть", () => d.remove()));
  document.body.append(d);
}
