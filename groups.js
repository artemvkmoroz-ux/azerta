import { auth, db } from "./firebase.js";
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const el = (tag, text = "", cls = "") => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const btn = (text, action) => { const b = el("button", text, "x-card"); b.type = "button"; b.onclick = action; return b; };
const newCode = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

window.azertaGroupPanel = async function open(start) {
  document.querySelector("#groupPanel")?.remove();
  const ref = doc(db, "chats", start.id), g = { id: start.id, ...(await getDoc(ref)).data() };
  const me = auth.currentUser.uid, owner = g.createdBy === me, admins = g.admins || [], boss = owner || admins.includes(me);
  const d = el("div", "", "modal-overlay"), box = el("div", "", "modal-card x-box g-panel");
  d.id = "groupPanel"; d.append(box);
  const msg = el("small");
  const save = async (patch, again = true) => {
    try { await updateDoc(ref, patch); if (again) open(g); return true; }
    catch { msg.textContent = "Не получилось. Проверьте правила Firestore."; return false; }
  };
  if (g.photo) { const img = el("img", "", "g-photo"); img.src = g.photo; box.append(img); }
  box.append(el("strong", g.title), el("p", g.about || "Без описания"));
  if (boss) {
    const about = el("textarea"); about.value = g.about || ""; about.maxLength = 300;
    const file = el("input"); file.type = "file"; file.accept = "image/*";
    file.onchange = async () => {
      const img = await createImageBitmap(file.files[0]), side = Math.min(img.width, img.height), cv = el("canvas");
      cv.width = cv.height = 192;
      cv.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192);
      save({ photo: cv.toDataURL("image/jpeg", 0.8) });
    };
    const link = el("div");
    box.append(about, btn("Сохранить описание", () => save({ about: about.value.trim() })), el("small", "Аватарка группы"), file,
      btn("Ссылка и QR-код", async () => {
        const code = g.invite || newCode();
        if (!g.invite && !(await save({ invite: code }, false))) return;
        g.invite = code;
        const url = `${location.origin}${location.pathname}#join=${g.id}.${code}`;
        const input = el("input"); input.readOnly = true; input.value = url; input.onclick = () => input.select();
        link.replaceChildren(input);
        try {
          const QR = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm")).default;
          const img = el("img", "", "g-qr"); img.src = await QR.toDataURL(url); link.append(img);
        } catch { msg.textContent = "QR-код не загрузился, отправьте ссылку."; }
      }), link);
    const nicks = el("input"); nicks.placeholder = "Ники через запятую";
    box.append(nicks, btn("Добавить участников", async () => {
      const uids = [];
      for (const n of nicks.value.toLowerCase().split(/[,\s@]+/).filter(Boolean)) {
        const claim = await getDoc(doc(db, "usernameClaims", n));
        if (!claim.exists()) return (msg.textContent = `@${n} не найден`);
        if (!g.participants.includes(claim.data().uid)) uids.push(claim.data().uid);
      }
      if (uids.length) save({ participants: arrayUnion(...uids), ...Object.fromEntries(uids.map((u) => [`unread.${u}`, 0])) });
    }));
  }
  box.append(el("strong", `Участники: ${g.participants.length}`));
  for (const uid of g.participants) {
    const p = (await getDoc(doc(db, "userDirectory", uid))).data() || {};
    const role = uid === g.createdBy ? " · создатель" : admins.includes(uid) ? " · админ" : "";
    const row = el("div", "", "g-row");
    row.append(el("span", `${p.name || p.nickname || "Участник"}${role}`));
    row.firstChild.dataset.uid = uid;
    if (owner && uid !== me) row.append(btn(admins.includes(uid) ? "Снять админа" : "В админы", () => save({ admins: admins.includes(uid) ? arrayRemove(uid) : arrayUnion(uid) })));
    if (owner && uid !== me) row.append(btn("Передать права", () => confirm("Сделать этого участника создателем? Вернуть права сможет только он.") && save({ createdBy: uid, admins: [...new Set([...admins.filter((a) => a !== uid), me])] })));
    // после удаления ссылка меняется, чтобы удалённый не вернулся по старой
    if (uid !== me && uid !== g.createdBy && (owner || (boss && !admins.includes(uid))))
      row.append(btn("Удалить", () => confirm("Удалить участника?") && save({ participants: arrayRemove(uid), invite: newCode(), ...(owner ? { admins: arrayRemove(uid) } : {}) })));
    box.append(row);
  }
  if (!owner) box.append(btn("Выйти из группы", async () => {
    if (confirm("Выйти из группы?") && (await save({ participants: arrayRemove(me), ...(admins.includes(me) ? { admins: arrayRemove(me) } : {}) }, false))) location.reload();
  }));
  box.append(msg, btn("Закрыть", () => d.remove()));
  document.body.append(d);
};

// вход по ссылке #join=группа.код
async function join() {
  const m = location.hash.match(/^#join=([\w-]+)\.(\w+)$/), me = auth.currentUser?.uid;
  if (!m || !me) return;
  history.replaceState(null, "", location.pathname);
  if (!confirm("Вступить в группу по приглашению?")) return;
  try {
    await updateDoc(doc(db, "chats", m[1]), { participants: arrayUnion(me), [`unread.${me}`]: 0, [`joins.${me}`]: m[2] });
    alert("Вы вступили в группу");
  } catch { alert("Ссылка не работает или группа заполнена"); }
}
onAuthStateChanged(auth, join);
addEventListener("hashchange", join);

// выбор мелодии звонка
const tone = el("label", "Мелодия звонка ", "x-box");
const select = el("select");
["Классика", "Высокая", "Мягкая", "Трель"].forEach((n, i) => select.add(new Option(n, i)));
select.value = localStorage.getItem("azerta-ring") || "0";
select.onchange = () => localStorage.setItem("azerta-ring", select.value);
tone.append(select);
document.querySelector("#mobileSettingsPanel").append(tone);
