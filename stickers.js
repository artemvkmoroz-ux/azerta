import { auth, db } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Анимированные стикеры Azerta: оригинальные SVG, ключ — эмодзи из сообщения
const svg = (body) => `<svg class="az-sticker" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const move = (type, values, dur) => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" repeatCount="indefinite" additive="sum"/>`;
const line = (d, color = "#2b2140", w = 4) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const heart = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 8C-18-4-10-20 0-9C10-20 18-4 0 8Z" fill="#ff5c7a">${move("scale", "1;1.25;1", 0.8)}</path></g>`;
const eyes = '<g fill="#2b2140"><ellipse cx="36" cy="52" rx="5" ry="7"><animate attributeName="ry" values="7;7;1;7" keyTimes="0;.85;.92;1" dur="3s" repeatCount="indefinite"/></ellipse><ellipse cx="64" cy="52" rx="5" ry="7"><animate attributeName="ry" values="7;7;1;7" keyTimes="0;.85;.92;1" dur="3s" repeatCount="indefinite"/></ellipse></g>';
const happy = line("M30 54q6-9 12 0M58 54q6-9 12 0");
const smile = line("M38 68q12 12 24 0");
const open = '<path d="M34 65h32q-4 20-16 20T34 65Z" fill="#7a2848"/>';
function cat(face, color = "#c4b8ff", ears = "M16 45L18 8L45 25ZM84 45L82 8L55 25Z", motion = move("rotate", "-5 50 60;5 50 60;-5 50 60", 1.6)) {
  return svg(`<g>${motion}<path d="${ears}" fill="${color}"/><ellipse cx="50" cy="56" rx="40" ry="36" fill="${color}"/>${face}</g>`);
}
const tear = (x) => `<circle cx="${x}" cy="62" r="4" fill="#59b8ff"><animate attributeName="cy" values="60;92" dur=".8s" repeatCount="indefinite"/></circle>`;
const jump = move("translate", "0 0;0 -7;0 0", 0.6);
const shape = (d, color, anim) => svg(`<g transform="translate(50 50)"><g>${anim}<path d="${d}" fill="${color}"/></g></g>`);
const MAP = {
  "😀": cat(eyes + open),
  "🥰": cat(happy + smile + heart(20, 25, 0.8) + heart(82, 30, 0.6)),
  "😂": cat(happy + open + tear(20) + tear(80), undefined, undefined, jump),
  "😭": cat(line("M30 52h12M58 52h12M40 76q10-10 20 0") + tear(36) + tear(64), "#9fc7ff"),
  "😍": cat(heart(36, 52, 0.8) + heart(64, 52, 0.8) + open),
  "🤔": cat(eyes + line("M40 72l20-4") + line("M28 40l16-6"), "#ffd98a"),
  "😎": cat('<path d="M22 44h56l-4 16H56l-6-9-6 9H26Z" fill="#171325"/>' + smile),
  "🥳": cat(happy + open + '<path d="M38 24L52 0l12 24Z" fill="#ff8d75"/>', undefined, undefined, jump),
  "🤗": cat(happy + smile + `<g>${move("translate", "0 0;0 -5;0 0", 0.7)}<circle cx="14" cy="78" r="10" fill="#e6dfff"/><circle cx="86" cy="78" r="10" fill="#e6dfff"/></g>`),
  "🐱": cat(eyes + line("M50 64v5q-6 8-12 2M50 69q6 8 12 2") + line("M8 62l20 3M92 62l-20 3", "#2b2140", 2), "#ffb677"),
  "🐰": cat(eyes + smile, "#f3e8f4", "M26 35Q14-8 32 2Q44 14 42 30ZM74 35Q86-8 68 2Q56 14 58 30Z", jump),
  "❤️": svg(heart(50, 56, 3)),
  "🔥": shape("M0-42C8-20 34-10 28 18C24 40-24 40-28 18C-32-2-14-8-14-22C-4-16-4-8-2-4C8-16 0-30 0-42Z", "#ff8a3d", move("scale", "1 1;.92 1.1;1.05 .95;1 1", 0.6)),
  "✨": shape("M0-40L9-9L40 0L9 9L0 40L-9 9L-40 0L-9-9Z", "#ffe27a", move("rotate", "0;90", 1.2)),
  "🌸": shape("M0 0C-30-20-10-48 0-30C10-48 30-20 0 0C20-30 48-10 30 0C48 10 20 30 0 0C30 20 10 48 0 30C-10 48-30 20 0 0C-20 30-48 10-30 0C-48-10-20-30 0 0Z", "#ff9fc4", move("rotate", "0;360", 5)),
  "☕": svg('<path d="M20 45h50v25q-4 22-25 22T20 70Z" fill="#c4b8ff"/>' + line("M70 52q18 0 14 14t-18 12", "#c4b8ff", 6) + `<g>${move("translate", "0 6;0 -8", 1.4)}${line("M34 34q-7-9 0-18M52 34q-7-9 0-18", "#ffffffaa")}</g>`)
};
// стикеры из папки stikers
const FILE = /^stikers\/[A-Za-z0-9_.%~()!*-]+\.(gif|jpe?g|png|webp)$/i;
export const stickerHTML = (emoji) => FILE.test(emoji) ? `<img class="az-sticker" src="${emoji}" alt="Стикер" loading="lazy">` : MAP[emoji] || svg(`<g>${jump}<text x="50" y="72" font-size="64" text-anchor="middle">${String(emoji).replace(/[<>&]/g, "")}</text></g>`);

// список файлов: на GitHub Pages берётся из репозитория, иначе из stikers/list.json
let folder;
async function listFiles() {
  let names;
  if (location.hostname.endsWith(".github.io")) {
    const owner = location.hostname.split(".")[0];
    const repo = location.pathname.split("/").filter((p) => p && !p.includes("."))[0] || location.hostname;
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/stikers`);
    if (response.ok) names = (await response.json()).map((f) => f.name);
  }
  if (!names) names = await (await fetch("stikers/list.json", { cache: "no-cache" })).json();
  return names.map((n) => "stikers/" + encodeURIComponent(n).replace(/'/g, "%27")).filter((p) => FILE.test(p));
}
const grid = document.createElement("div"), note = document.createElement("small");
grid.className = "st-folder";
document.querySelector("#stickerGrid").before(grid, note);
const premiumGrid = document.createElement("div");
premiumGrid.className = "st-folder premium-sticker-folder";
premiumGrid.hidden = true;
const premiumNote = document.createElement("small");
premiumNote.textContent = "Смайлы Azerta Premium";
document.querySelector("#stickerGrid").before(premiumGrid, premiumNote);
const PREMIUM_SMILES = ["👑", "💎", "🌟", "🦋", "🪄", "✨", "🫧", "🎀"];
premiumGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-premium-smile]");
  if (!button) return;
  document.querySelector("#closeStickerPicker").click();
  window.azertaSend({ text: button.dataset.premiumSmile, messageKind: "sticker" });
});
premiumGrid.innerHTML = PREMIUM_SMILES.map((smile) => `<button type="button" data-premium-smile="${smile}" aria-label="Premium смайл ${smile}">${smile}</button>`).join("");
onAuthStateChanged(auth, async (user) => {
  premiumGrid.hidden = true;
  premiumNote.hidden = true;
  if (!user) return;
  try {
    const wallet = await getDoc(doc(db, "starWallets", user.uid));
    const enabled = wallet.exists() && wallet.data().premium === true;
    premiumGrid.hidden = !enabled;
    premiumNote.hidden = !enabled;
  } catch (error) {
    console.warn("Не удалось проверить Premium для смайлов.", error);
  }
});
async function showFolder() {
  note.textContent = grid.childElementCount ? "" : "Загружаю стикеры…";
  try {
    folder ||= await listFiles();
    grid.replaceChildren(...folder.map((path) => {
      const b = document.createElement("button");
      b.type = "button"; b.innerHTML = stickerHTML(path);
      b.onclick = () => { document.querySelector("#closeStickerPicker").click(); window.azertaSend({ text: path, messageKind: "sticker" }); };
      return b;
    }));
    note.textContent = folder.length ? "" : "В папке stikers пока нет картинок";
  } catch (error) { console.warn(error); folder = null; note.textContent = "Не удалось загрузить папку stikers"; }
}
document.querySelector("#stickerButton").addEventListener("click", showFolder);
