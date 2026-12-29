// Фирменные дорогие подарки Azerta (оригинальные анимированные SVG)
const anim = (type, values, dur) => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" repeatCount="indefinite" additive="sum"/>`;
const art = (from, to, body) => `<svg class="lux-gift" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="20" fill="${from}"/><circle cx="50" cy="50" r="40" fill="${to}" opacity=".55"><animate attributeName="r" values="34;44;34" dur="2.4s" repeatCount="indefinite"/></circle><g>${anim("translate", "0 0;0 -5;0 0", 2)}${body}</g><path d="M80 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"><animate attributeName="opacity" values="0;1;0" dur="1.3s" repeatCount="indefinite"/></path></svg>`;
export const LUX_GIFTS = [
  ["lux_egg", "Яйцо дракона", "🥚", 1000, art("#3b0d4f", "#b44cff", '<path d="M50 14C30 14 22 48 22 62a28 26 0 0 0 56 0C78 48 70 14 50 14Z" fill="#7b2ff7"/><path d="M28 56l11-9 11 9 11-9 11 9M32 72l9-7 9 7 9-7 9 7" fill="none" stroke="#ffd86b" stroke-width="4"/>')],
  ["lux_pad", "Кристальный геймпад", "🎮", 1500, art("#062c43", "#23c6ff", '<path d="M28 34h44c14 0 22 36 10 40-8 3-13-11-20-11H38c-7 0-12 14-20 11-12-4-4-40 10-40Z" fill="#aef1ff" stroke="#fff" stroke-width="3"/><path d="M30 44v14M23 51h14" stroke="#0a5c82" stroke-width="5"/><circle cx="66" cy="46" r="4" fill="#ff4d8d"/><circle cx="74" cy="54" r="4" fill="#7c5cff"/>')],
  ["lux_board", "Реактивный скейт", "🛹", 2000, art("#2b1400", "#ff8a2b", '<g transform="rotate(-18 50 50)"><rect x="16" y="42" width="68" height="13" rx="6" fill="#2ee6a6"/><circle cx="31" cy="62" r="7" fill="#fff"/><circle cx="69" cy="62" r="7" fill="#fff"/><path d="M16 45L2 49l14 5Z" fill="#ffd23f"><animate attributeName="opacity" values="1;.3;1" dur=".25s" repeatCount="indefinite"/></path></g>')],
  ["lux_phoenix", "Перо феникса", "🪶", 2500, art("#3a0505", "#ff4b2b", '<path d="M26 84C30 48 48 18 80 12C76 46 58 70 26 84Z" fill="#ffb020"/><path d="M26 84C42 58 58 36 74 20" fill="none" stroke="#fff2b0" stroke-width="3"/><path d="M38 68l18-2M46 55l18-4M55 42l15-5" stroke="#ff5a1f" stroke-width="3"/>')],
  ["lux_planet", "Личная планета", "🪐", 3000, art("#050a24", "#3d5bff", '<circle cx="50" cy="50" r="24" fill="#ffb86b"/><path d="M30 42q20 8 41 0M29 57q21 9 42 0" fill="none" stroke="#d9713a" stroke-width="4"/><g transform="rotate(-18 50 50)"><ellipse cx="50" cy="50" rx="42" ry="11" fill="none" stroke="#c4b8ff" stroke-width="4" stroke-dasharray="14 5"><animate attributeName="stroke-dashoffset" values="0;38" dur="1.5s" repeatCount="indefinite"/></ellipse></g>')],
  ["lux_axolotl", "Лавовый аксолотль", "🦎", 4000, art("#1f0a12", "#ff5c8a", '<path d="M26 40L8 30M26 50L6 50M26 60L8 70M74 40l18-10M74 50h20M74 60l18 10" stroke="#ff7a45" stroke-width="6" stroke-linecap="round"/><ellipse cx="50" cy="52" rx="29" ry="24" fill="#ffb3c7"/><circle cx="39" cy="48" r="4" fill="#2b1020"/><circle cx="61" cy="48" r="4" fill="#2b1020"/><path d="M40 60q10 8 20 0" fill="none" stroke="#2b1020" stroke-width="3"/>')],
  ["lux_throne", "Звёздный трон", "💺", 5000, art("#1a1200", "#ffd23f", '<path d="M30 14h40v46H30Z" fill="#8b1e5b" stroke="#ffd23f" stroke-width="5"/><path d="M20 58h60v12H20ZM26 70v18M74 70v18" stroke="#ffd23f" stroke-width="6" fill="#b32b77"/><path d="M50 22l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z" fill="#fff3b0"/>')],
  ["lux_watch", "Серебряные карманные часы", "⌚", 3500, art("#10151f", "#9fb4d0", '<circle cx="50" cy="16" r="7" fill="none" stroke="#dfe6ee" stroke-width="4"/><circle cx="50" cy="54" r="31" fill="#f4f6fa" stroke="#b9c3d1" stroke-width="7"/><path d="M50 29v6M50 73v6M25 54h6M69 54h6" stroke="#4a5568" stroke-width="3"/><path d="M50 54V37" stroke="#1a202c" stroke-width="3">' + anim("rotate", "0 50 54;360 50 54", 6) + '</path><path d="M50 54h13" stroke="#1a202c" stroke-width="4"/>')],
  ["lux_astrocat", "Котик-космонавт", "🐱", 4500, art("#0b1030", "#6a5cff", '<circle cx="50" cy="50" r="33" fill="#cfe8ff" opacity=".45" stroke="#fff" stroke-width="4"/><path d="M30 46l3-22 15 13ZM70 46l-3-22-15 13Z" fill="#ffa24c"/><circle cx="50" cy="53" r="21" fill="#ffa24c"/><circle cx="42" cy="50" r="4" fill="#1c1530"/><circle cx="58" cy="50" r="4" fill="#1c1530"/><path d="M44 62q6 6 12 0" fill="none" stroke="#1c1530" stroke-width="3"/><rect x="30" y="80" width="40" height="10" rx="5" fill="#fff"/>')],
  ["lux_turtle", "Черепаха-хранитель", "🐢", 6000, art("#04201c", "#19c39c", '<path d="M16 64a34 30 0 0 1 68 0Z" fill="#1f8f6b" stroke="#ffd86b" stroke-width="4"/><path d="M33 60l9-18h16l9 18M42 42l-5-6M58 42l5-6" fill="none" stroke="#ffd86b" stroke-width="3"/><circle cx="86" cy="60" r="11" fill="#7fe0a8"/><circle cx="89" cy="57" r="3" fill="#10251c"/><path d="M28 64v12M70 64v12" stroke="#7fe0a8" stroke-width="11" stroke-linecap="round"/>')],
  ["lux_phone", "Azerta Phone", "📱", 8000, art("#120a2e", "#7c5cff", '<g transform="rotate(10 50 50)"><path d="M32 10h36l10 10v60l-10 10H32L22 80V20Z" fill="#2a2150" stroke="#c4b8ff" stroke-width="3"/><rect x="28" y="20" width="44" height="60" rx="4" fill="#10111d"/><path d="M39 42v16M50 34v32M61 40v20" stroke="#c4b8ff" stroke-width="6" stroke-linecap="round">' + anim("translate", "0 0;0 -2;0 2;0 0", 0.9) + '</path><circle cx="50" cy="85" r="2.500" fill="#4df0a6"/></g>')],
].map(([id, name, emoji, price, svg]) => ({ id, name, emoji, price, art: svg }));

// Read GIF files from the gifts folder when the static host exposes its directory index.
export async function loadFolderGifts() {
  try {
    const response = await fetch(new URL("./gifts/", import.meta.url));
    if (!response.ok) return [];
    let prices = {};
    try {
      const pricesResponse = await fetch(new URL("./gifts/prices.json", import.meta.url));
      if (pricesResponse.ok) prices = await pricesResponse.json();
    } catch {}
    const html = await response.text();
    const document = new DOMParser().parseFromString(html, "text/html");
    const urls = [...document.querySelectorAll("a[href]")]
      .map((link) => new URL(link.getAttribute("href"), response.url))
      .filter((url) => url.origin === location.origin && url.pathname.startsWith(new URL("./gifts/", import.meta.url).pathname) && /\.gif$/i.test(url.pathname));
    const seen = new Set();
    return urls.flatMap((url) => {
      const file = decodeURIComponent(url.pathname.split("/").pop() || "");
      const name = file.replace(/\.gif$/i, "");
      const id = `folder_${encodeURIComponent(name).toLowerCase()}`;
      if (!name || seen.has(id)) return [];
      seen.add(id);
      const configuredPrice = Number(prices[file] ?? prices[name]);
      const price = Number.isSafeInteger(configuredPrice) && configuredPrice >= 0 ? configuredPrice : 15;
      return [{ id, name, emoji: "🎁", price, art: `<img class="folder-gift-image" src="${url.href.replace(/&/g, "&amp;").replace(/\"/g, "&quot;")}" alt="">` }];
    });
  } catch (error) {
    console.info("Каталог gifts недоступен для автозагрузки на этом хостинге.", error);
    return [];
  }
}

LUX_GIFTS.unshift({ id: "premium_gift", name: "Azerta Premium", emoji: "👑", price: 600, art: art("#2a1a4d", "#ffd23f", '<path d="M18 70L14 30l20 17 16-28 16 28 20-17-4 40Z" fill="#ffd23f" stroke="#fff" stroke-width="3"/><rect x="18" y="74" width="64" height="9" rx="4" fill="#ffb020"/><circle cx="50" cy="55" r="6" fill="#7c5cff"/>') });
