import { auth, db } from "./firebase.js";
import { doc, getDoc, getDocs, setDoc, collection, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, action, cls = "x-card") => { const b = el("button", cls, text); b.type = "button"; b.onclick = action; return b; };
const site = location.origin + location.pathname;

// приглашение и предпросмотр профиля
$("#mobileSettingsPanel").append(
  btn("💌 Пригласить друга", async () => {
    try {
      if (navigator.share) return await navigator.share({ title: "Azerta", text: "Присоединяйся ко мне в Azerta!", url: site });
      await navigator.clipboard.writeText(site); alert("Ссылка скопирована");
    } catch (e) { if (e.name !== "AbortError") prompt("Ссылка на Azerta:", site); }
  }),
  btn("👁 Как мой профиль видят другие", () => window.azertaCard(auth.currentUser.uid)));

// значок тестера и режим технических работ
const badges = el("style"); document.head.append(badges);
const works = el("div", "m-lock"); works.hidden = true;
works.append(el("strong", "", "🛠 Идут технические работы"), el("p", "", "Azerta скоро вернётся."));
document.body.append(works);
let stops = [];
onAuthStateChanged(auth, async (user) => {
  stops.forEach((s) => s()); stops = []; works.hidden = true; badges.textContent = "";
  if (!user) return;
  const boss = (await getDoc(doc(db, "usernameClaims", "moroz")).catch(() => null))?.data()?.uid === user.uid;
  stops.push(onSnapshot(collection(db, "testers"), (s) => {
    badges.textContent = s.docs.filter((d) => /^\w+$/.test(d.id)).map((d) => `[data-uid="${d.id}"]::after{content:" 🧪";-webkit-text-fill-color:initial}`).join("");
  }, console.warn));
  stops.push(onSnapshot(doc(db, "config", "maintenance"), (s) => (works.hidden = boss || !s.data()?.on), console.warn));
});

// истории: кто посмотрел и ответ в личку
window.azertaStory = async (story) => {
  $("#storyExtra")?.remove();
  const me = auth.currentUser.uid, box = el("div", "x-box");
  box.id = "storyExtra"; $("#storyViewerText").after(box);
  const views = collection(db, "stories", story.id, "views");
  if (story.ownerUid === me) {
    const snap = await getDocs(views).catch(() => null);
    if (!snap) return;
    box.append(el("strong", "", `👁 Посмотрели: ${snap.size}`), el("small", "", snap.docs.map((d) => d.data().name).join(", ")));
    return;
  }
  const name = (await getDoc(doc(db, "userDirectory", me))).data()?.name || "Участник";
  setDoc(doc(views, me), { name, at: serverTimestamp() }).catch(() => {});
  const input = el("input"); input.placeholder = "Ответить на историю…"; input.maxLength = 500;
  box.append(input, btn("Отправить", async () => {
    const text = input.value.trim();
    if (!text) return;
    $("#storyViewer").classList.add("hidden");
    await window.azertaStartChat(story.ownerUid, story.authorName);
    // отправляем, только если открылся нужный чат
    if (window.azertaPeer() === story.ownerUid) await window.azertaSend({ text: `↩ Ответ на историю «${story.text.slice(0, 60)}»:\n${text}` });
    else alert("Чат открыт, но ответ не отправлен. Напишите его ещё раз.");
  }));
};

// кнопки в ответах бота: {{Текст кнопки}} отправляет этот текст
$("#messages").addEventListener("click", (e) => {
  const b = e.target.closest(".bot-button");
  if (b) window.azertaSend({ text: b.textContent });
});

// экран приветствия для новых гостей
if (!localStorage.getItem("azerta-welcome") && !localStorage.getItem("azerta-accounts")) {
  const hello = el("div", "m-lock w-hello");
  hello.append(Object.assign(el("img"), { src: "icon.png", alt: "" }), el("strong", "", "Azerta"), el("p", "", "Место для тёплого общения."),
    el("small", "", "💬 Чаты и группы · 📞 Звонки · 🎁 Подарки · 🎮 Игры"),
    btn("Начать", () => { localStorage.setItem("azerta-welcome", "1"); hello.remove(); }, "w-start"));
  document.body.append(hello);
  onAuthStateChanged(auth, (user) => user && hello.remove());
}
