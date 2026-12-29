// Групповой аудиозвонок: каждый соединяется с каждым (до 6 человек)
import { auth, db } from "./firebase.js";
import { doc, getDoc, setDoc, getDocs, addDoc, updateDoc, deleteDoc, deleteField, arrayUnion, collection, query, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const nameOf = async (uid) => (await getDoc(doc(db, "userDirectory", uid))).data()?.name || "Участник";

let room = null; // { id, sid, stream, peers: Map, stops: [] }
let joining = false, lastCall = null;
const view = el("div", "sub-page r-room"), people = el("div", "r-people"), status = el("small");
view.hidden = true;
const mute = btn("🎙 Микрофон включён", () => {
  const track = room.stream.getAudioTracks()[0];
  track.enabled = !track.enabled;
  mute.textContent = track.enabled ? "🎙 Микрофон включён" : "🔇 Микрофон выключен";
});
view.append(el("h2", "", "Групповой звонок"), status, people, btn("＋ Добавить человека", () => addPerson().catch(fail)), mute, btn("Выйти из звонка", () => leave(), "x-card r-leave"));
view.addEventListener("click", () => view.querySelectorAll("audio").forEach((a) => a.play().catch(() => {})));
document.body.append(view);
const fail = (e) => { console.warn(e); alert(e.code === "permission-denied"
  ? "База отклонила действие (permission-denied). Скорее всего, в Firebase не опубликован новый firestore.rules."
  : `Не получилось: ${e.code || e.message}`); };

// выбор из контактов (собеседники личных чатов)
async function pickContact(exclude) {
  const me = auth.currentUser.uid;
  const chats = await getDocs(query(collection(db, "chats"), where("participants", "array-contains", me)));
  const uids = [...new Set(chats.docs.map((d) => d.data())
    .filter((c) => (!c.type || c.type === "direct") && c.participants.length === 2)
    .map((c) => c.participants.find((u) => u !== me)))].filter((u) => u && !exclude.includes(u));
  const people = await Promise.all(uids.map(async (uid) => ({ uid, name: await nameOf(uid) })));
  return new Promise((done) => {
    const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box g-panel");
    const pick = (uid) => { d.remove(); done(uid); };
    box.append(el("strong", "", "Кого добавить?"), ...people.sort((x, y) => x.name.localeCompare(y.name)).map((p) => btn(p.name, () => pick(p.uid))));
    if (!people.length) box.append(el("p", "", "Нет контактов для добавления. Сначала начните с человеком личный чат."));
    box.append(btn("Отмена", () => pick(null)));
    d.style.zIndex = 700; d.append(box); document.body.append(d);
  });
}
async function invite(roomId, uid, callId = "") {
  await updateDoc(doc(db, "rooms", roomId), { members: arrayUnion(uid), [`names.${uid}`]: await nameOf(uid), [`invited.${uid}`]: { at: serverTimestamp(), callId } });
}
async function addPerson() {
  const uid = await pickContact((await getDoc(doc(db, "rooms", room.id))).data().members);
  if (uid) await invite(room.id, uid);
}

// «＋» в обычном звонке: переносим разговор в комнату
const plus = btn("＋", async () => {
  const call = window.azertaCall?.(), me = auth.currentUser.uid;
  if (!call?.id) return;
  try {
    const other = (await getDoc(doc(db, "calls", call.id))).data().participants.find((u) => u !== me);
    const uid = await pickContact([me, other]);
    if (!uid) return;
    if (window.azertaCall?.()?.id !== call.id) return alert("Звонок уже завершён");
    const ref = doc(collection(db, "rooms"));
    await setDoc(ref, { host: me, members: [me, other], names: { [me]: await nameOf(me), [other]: await nameOf(other) }, invited: {}, joined: {} });
    await invite(ref.id, uid);
    await invite(ref.id, other, call.id);
    $("#hangupCall").click();
    await join(ref.id);
  } catch (e) { fail(e); }
}, "call-plus");
plus.setAttribute("aria-label", "Добавить в звонок");
$("#activeCall .active-call-card").append(plus);
new MutationObserver(() => { const id = window.azertaCall?.()?.id; if (id) lastCall = id; })
  .observe($("#activeCall"), { attributes: true, subtree: true, childList: true });

async function join(roomId) {
  if (room || joining) return;
  joining = true;
  try {
    const me = auth.currentUser.uid, ref = doc(db, "rooms", roomId), signals = collection(ref, "signals");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const current = (room = { id: roomId, sid: crypto.randomUUID(), stream, peers: new Map(), stops: [] });
    view.hidden = false;
    const send = (toUid, to, type, data) => addDoc(signals, { from: me, toUid, to, fromSid: current.sid, type, data }).catch(console.warn);
    const drop = (sid) => { const p = current.peers.get(sid); p?.pc.close(); p?.audio.remove(); current.peers.delete(sid); };
    const connect = (uid, sid) => {
      const pc = new RTCPeerConnection(window.azertaIce), audio = el("audio");
      const peer = { pc, audio, uid, queue: [] };
      audio.autoplay = true; view.append(audio); current.peers.set(sid, peer);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.ontrack = (e) => { audio.srcObject = e.streams[0]; audio.play().catch(() => (status.textContent = "Нажмите на экран, чтобы включить звук")); };
      pc.onicecandidate = (e) => e.candidate && send(uid, sid, "candidate", JSON.stringify(e.candidate));
      return peer;
    };
    const before = (await getDoc(ref)).data();
    await updateDoc(ref, { [`joined.${me}`]: current.sid });

    let chain = Promise.resolve();
    current.stops.push(onSnapshot(query(signals, where("toUid", "==", me)), (snap) => {
      for (const change of snap.docChanges()) {
        const s = change.doc.data();
        if (change.type !== "added" || s.to !== current.sid) continue;
        chain = chain.then(async () => {
          let peer = current.peers.get(s.fromSid);
          const data = JSON.parse(s.data);
          if (s.type === "offer") {
            peer ||= connect(s.from, s.fromSid);
            await peer.pc.setRemoteDescription(data);
            await peer.pc.setLocalDescription(await peer.pc.createAnswer());
            await send(s.from, s.fromSid, "answer", JSON.stringify(peer.pc.localDescription));
          } else if (s.type === "answer") await peer?.pc.setRemoteDescription(data);
          else if (peer) peer.queue.push(data);
          else return;
          if (peer?.pc.remoteDescription) for (const c of peer.queue.splice(0)) await peer.pc.addIceCandidate(c);
          deleteDoc(change.doc.ref).catch(() => {});
        }).catch(console.warn);
      }
    }, fail));
    current.stops.push(onSnapshot(ref, (s) => {
      const data = s.data(), live = new Set(Object.values(data.joined || {}));
      [...current.peers.keys()].filter((sid) => !live.has(sid)).forEach(drop);
      people.replaceChildren(...data.members.map((u) => Object.assign(el("div", data.joined?.[u] ? "r-person on" : "r-person", `${data.names[u]}${data.joined?.[u] ? "" : " · ждём"}`), { id: `rp-${u}` })));
      status.textContent = `В звонке: ${Object.keys(data.joined || {}).length}`;
    }, fail));

    // новый участник сам звонит тем, кто уже в комнате
    for (const [uid, sid] of Object.entries(before.joined || {})) {
      if (uid === me) continue;
      const peer = connect(uid, sid);
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      await send(uid, sid, "offer", JSON.stringify(peer.pc.localDescription));
    }
  } catch (e) { fail(e); leave(); }
  finally { joining = false; }
}
function leave() {
  if (!room) return;
  const { id, stream, peers, stops } = room;
  room = null; stops.forEach((s) => s());
  stream.getTracks().forEach((t) => t.stop());
  peers.forEach((p) => { p.pc.close(); p.audio.remove(); });
  view.hidden = true; people.replaceChildren();
  updateDoc(doc(db, "rooms", id), { [`joined.${auth.currentUser.uid}`]: deleteField() }).catch(console.warn);
}
addEventListener("pagehide", leave);

// приглашения
let stopInvites;
const handled = new Set();
onAuthStateChanged(auth, (user) => {
  stopInvites?.();
  if (!user) return;
  stopInvites = onSnapshot(query(collection(db, "rooms"), where("members", "array-contains", user.uid)), (snap) => {
    for (const item of snap.docs) {
      const data = item.data(), mine = data.invited?.[user.uid], at = mine?.at?.toMillis?.();
      const key = `${item.id}:${at}`;
      if (!at || handled.has(key) || data.joined?.[user.uid] || Math.abs(Date.now() - at) > 120000) continue;
      if (!mine.callId && !Object.keys(data.joined || {}).length) continue;
      handled.add(key);
      if (mine.callId && mine.callId === lastCall) { // разговор уже шёл: входим сами
        if (window.azertaCall?.()?.id) $("#hangupCall").click();
        join(item.id);
        continue;
      }
      const d = el("div", "modal-overlay"), box = el("div", "modal-card x-box");
      box.append(el("strong", "", "📞 Приглашение в групповой звонок"), el("p", "", data.names[data.host]),
        btn("Присоединиться", () => { d.remove(); join(item.id); }), btn("Отклонить", () => d.remove()));
      d.style.zIndex = 700; d.append(box); document.body.append(d);
      setTimeout(() => d.remove(), 60000);
    }
  }, console.warn);
});

// подсветка того, кто говорит
let ctx;
const meters = new Map(); // MediaStream -> analyser
function level(stream) {
  if (!meters.has(stream)) {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    meters.set(stream, analyser);
  }
  const data = new Uint8Array(512);
  meters.get(stream).getByteTimeDomainData(data);
  return Math.sqrt(data.reduce((sum, v) => sum + (v - 128) ** 2, 0) / data.length);
}
setInterval(() => {
  if (!room) return meters.clear();
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  const mark = (uid, stream) => stream && document.getElementById(`rp-${uid}`)?.classList.toggle("talk", level(stream) > 6);
  mark(auth.currentUser.uid, room.stream);
  room.peers.forEach((p) => mark(p.uid, p.audio.srcObject));
}, 200);
