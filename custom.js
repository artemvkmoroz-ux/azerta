// Дополнительная кастомизация: хранится на этом устройстве
const $ = (s) => document.querySelector(s);
const mine = ".message-row.mine .message-bubble", other = ".message-row:not(.mine) .message-bubble";
const grad = (a, b) => `linear-gradient(135deg,${a},${b})`;
const colors = { Фиолет: ["#7c5cff", "#4b2f9e"], Океан: ["#00a6d6", "#1d4ed8"], Закат: ["#ff8a3d", "#d6336c"], Мята: ["#10b981", "#0f766e"], Вишня: ["#e11d48", "#7f1d1d"], Золото: ["#d4a017", "#8a5a00"], Неон: ["#d946ef", "#06b6d4"], Графит: ["#4b5563", "#1f2937"], Сакура: ["#f472b6", "#a855f7"], Лес: ["#3f8f4f", "#14532d"] };
const bubble = (selector) => Object.fromEntries(Object.entries(colors).map(([n, [a, b]]) => [n, `${selector}{background:${grad(a, b)}!important;color:#fff}`]));
const dots = (color, size) => `#messages{background-image:radial-gradient(${color} 1.5px,transparent 1.6px);background-size:${size}px ${size}px}`;
const wall = (image) => `#messages{background-image:${image}}`;
const OPTIONS = {
  "Мои сообщения": bubble(mine),
  "Сообщения собеседника": bubble(other),
  "Форма сообщений": { Круглые: ".message-bubble{border-radius:24px!important}", Квадратные: ".message-bubble{border-radius:4px!important}", Листик: ".message-bubble{border-radius:22px 4px!important}", Стекло: ".message-bubble{backdrop-filter:blur(14px);background:#ffffff14!important}", Контур: ".message-bubble{background:transparent!important;border:2px solid var(--accent)!important}", Тень: ".message-bubble{box-shadow:0 8px 24px #000a}", Свечение: ".message-bubble{box-shadow:0 0 16px var(--accent)}" },
  "Размер текста": Object.fromEntries([10, 13, 15, 17, 20].map((s) => [`${s}`, `.message-bubble p{font-size:${s}px!important}`])),
  "Обои чатов": {
    Точки: dots("#ffffff22", 18), Звёзды: dots("#ffffff55", 47), Клетка: wall("linear-gradient(#ffffff12 1px,transparent 1px),linear-gradient(90deg,#ffffff12 1px,transparent 1px);background-size:28px 28px"),
    Полосы: wall("repeating-linear-gradient(45deg,#ffffff0a 0 12px,transparent 12px 24px)"), Minecraft: wall("repeating-conic-gradient(#3f7d3a55 0 25%,#6b4a2b55 0 50%);background-size:48px 48px"),
    Космос: wall("radial-gradient(circle at 20% 20%,#5b21b6aa,transparent 45%),radial-gradient(circle at 80% 70%,#1d4ed8aa,transparent 45%)"),
    Сияние: wall("linear-gradient(160deg,#064e3b,#0f172a 45%,#4c1d95)"), Рассвет: wall("linear-gradient(180deg,#1e1b4b,#9d174d 70%,#ea580c)"), Глубина: wall("linear-gradient(180deg,#082f49,#020617)"), Карбон: wall("repeating-radial-gradient(circle,#ffffff0d 0 2px,transparent 3px 9px)")
  },
  "Фото профиля": { Круг: ".avatar-photo,.avatar-initials{border-radius:50%!important}", Квадрат: ".avatar-photo,.avatar-initials{border-radius:6px!important}", Капля: ".avatar-photo,.avatar-initials{border-radius:50% 50% 8px 50%!important}", Шестиугольник: ".avatar-photo,.avatar-initials{clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%)}", Рамка: ".avatar-photo,.avatar-initials{box-shadow:0 0 0 2px var(--accent)}" },
  "Нижняя панель": { Парящая: ".mobile-bottom-nav{margin:0 12px 10px;border-radius:26px!important}", Без_подписей: ".mobile-nav-item span{display:none}", Крупная: ".mobile-nav-item svg{width:30px;height:30px}", Цветная: ".mobile-bottom-nav{background:linear-gradient(90deg,#4b2f9e,#9d174d)!important}" },
  "Анимация сообщений": { Всплытие: ".message-row{animation:az-up .35s}", Слева: ".message-row{animation:az-side .35s}", Отскок: ".message-row{animation:az-up .5s cubic-bezier(.2,1.8,.4,1)}" },
  "Фильтр приложения": { Сочный: "#appView{filter:saturate(1.5)}", Мягкий: "#appView{filter:saturate(.7)}", Контраст: "#appView{filter:contrast(1.2)}", Тёплый: "#appView{filter:sepia(.3)}", Холодный: "#appView{filter:hue-rotate(20deg)}", Чёрно_белый: "#appView{filter:grayscale(1)}" }
};
let saved = {};
try { saved = JSON.parse(localStorage.getItem("azerta-custom")) || {}; } catch {}
const style = document.createElement("style"); document.head.append(style);
const apply = () => (style.textContent = Object.entries(saved).map(([group, name]) => OPTIONS[group]?.[name] || "").join("\n"));
const store = () => { localStorage.setItem("azerta-custom", JSON.stringify(saved)); apply(); };
const box = document.createElement("div"); box.className = "x-box";
const selects = Object.entries(OPTIONS).map(([group, list]) => {
  const label = document.createElement("label"), select = document.createElement("select");
  label.textContent = group;
  select.add(new Option("Обычно", ""));
  Object.keys(list).forEach((n) => select.add(new Option(n.replace("_", " "), n)));
  select.value = saved[group] || "";
  select.onchange = () => { saved[group] = select.value; store(); };
  label.className = "c-row"; label.append(select); box.append(label);
  return [group, select, Object.keys(list)];
});
const all = (text, pick) => {
  const b = document.createElement("button"); b.type = "button"; b.className = "x-card"; b.textContent = text;
  b.onclick = () => { selects.forEach(([group, select, names]) => (saved[group] = select.value = pick(names))); store(); };
  box.append(b);
};
// фильтры и крупный текст не выпадают случайно слишком часто: есть кнопка сброса
all("🎲 Случайный стиль", (names) => names[Math.floor(Math.random() * names.length)]);
all("Сбросить всё", () => "");
$("#appearanceDialog .modal-card").append(box);
apply();

// свой цвет фильтра
const tint = document.createElement("div"); tint.className = "c-tint"; document.body.append(tint);
const picker = document.createElement("label"); picker.className = "c-row";
picker.innerHTML = 'Свой цвет фильтра <input type="color"><button type="button" class="x-card">Убрать</button>';
const input = picker.querySelector("input");
const paintTint = (color) => { tint.style.background = color || "transparent"; if (color) input.value = color; };
input.oninput = () => { localStorage.setItem("azerta-tint", input.value); paintTint(input.value); };
picker.querySelector("button").onclick = () => { localStorage.removeItem("azerta-tint"); paintTint(""); };
box.append(picker);
paintTint(localStorage.getItem("azerta-tint"));
