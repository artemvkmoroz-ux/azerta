// Подарки из папки gifts: название подарка = имя .gif без расширения
const PRICE = 100;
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
    if (!name || gifts.some((g) => g.id === id)) continue;
    const src = "gifts/" + encodeURIComponent(file).replace(/'/g, "%27");
    gifts.push({ id, name, emoji: "🎁", price: PRICE, art: `<img class="lux-gift" src="${src}" alt="" loading="lazy">` });
  }
  window.azertaRenderGifts?.();
}
// сначала сохранённый список, чтобы подарки в чатах были видны сразу
try { add(JSON.parse(localStorage.getItem("azerta-gift-files")) || []); } catch {}
listGifts().then((files) => {
  localStorage.setItem("azerta-gift-files", JSON.stringify(files));
  add(files);
}).catch((error) => console.warn("Папка gifts не загрузилась", error));
