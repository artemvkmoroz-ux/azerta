// Разделы настроек: «Безопасность», «Значок приложения», фирменные аватарки
const $ = (s) => document.querySelector(s);
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
function page(title, ...nodes) {
  const d = el("div", "sub-page"), head = el("header"), close = el("button", "", "✕"), body = el("div", "x-box");
  d.hidden = true; close.type = "button"; close.setAttribute("aria-label", "Закрыть"); close.onclick = () => (d.hidden = true);
  head.append(el("strong", "", title), close); body.append(...nodes.filter(Boolean)); d.append(head, body); document.body.append(d);
  return d;
}
function row(icon, title, note, target) {
  const b = el("button", "mobile-setting-action");
  b.type = "button";
  b.innerHTML = `<span class="mobile-setting-icon">${icon}</span><span><strong>${title}</strong><small>${note}</small></span><span class="mobile-setting-chevron">›</span>`;
  b.onclick = () => (target.hidden = false);
  $("#mobileLogoutButton").before(b);
}

// безопасность: пароль, пин-код, сообщения об ошибках
const password = [...($("#pwSave")?.parentElement.children || [])].filter((n) => !n.querySelector?.("#fx") && n.id !== "fx");
const pin = [...document.querySelectorAll("#mobileSettingsPanel button")].find((b) => b.textContent.includes("пин-код"));
const bugs = $("#bugText")?.parentElement;
const security = page("Безопасность", ...password, pin, bugs);
row("🛡", "Безопасность", "Пароль, пин-код, сообщить об ошибке", security);

// значок приложения
const icons = $("#icons");
if (icons) {
  if (icons.previousElementSibling?.tagName === "STRONG") icons.previousElementSibling.remove();
  row("✦", "Значок приложения", "Выбрать значок Azerta", page("Значок приложения", icons));
}

// фирменные аватарки: кнопка рядом с выбором фото в кастомизации
const avatars = $("#avatars"), picker = $('label[for="avatarImageInput"]');
if (avatars && picker) {
  if (avatars.previousElementSibling?.tagName === "STRONG") avatars.previousElementSibling.remove();
  const gallery = page("Фирменные аватарки", avatars);
  const open = el("button", "button button-secondary", "Фирменные аватарки");
  open.type = "button"; open.onclick = () => (gallery.hidden = false);
  picker.after(open);
}

// мелодия звонка переезжает в кастомизацию
const tone = [...document.querySelectorAll("#mobileSettingsPanel label.x-box")].find((n) => n.textContent.includes("Мелодия звонка"));
if (tone) $("#appearanceDialog .modal-card").append(tone);

// одна кнопка: все разрешения (микрофон, камера, уведомления)
const permissions = el("div", "x-box"), status = el("small");
const all = el("button", "x-card", "🔐 Запросить все разрешения");
all.type = "button";
async function media(constraints) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    stream.getTracks().forEach((t) => t.stop()); // только проверяем доступ, ничего не записываем
    return "разрешено ✓";
  } catch (error) { return error.name === "NotAllowedError" ? "запрещено" : "не найдено или занято"; }
}
all.onclick = async () => {
  all.disabled = true;
  // уведомления первыми: iPhone показывает этот запрос только сразу после нажатия
  [...document.querySelectorAll("#mobileSettingsPanel button")].find((b) => b.textContent.includes("Уведомления"))?.click();
  const mic = await media({ audio: true });
  const camera = await media({ video: true });
  const notices = !("Notification" in window) ? "недоступны" : { granted: "разрешены ✓", denied: "запрещены" }[Notification.permission] || "ждут ответа";
  status.textContent = `Микрофон: ${mic} · Камера: ${camera} · Уведомления: ${notices}`;
  all.disabled = false;
};
permissions.append(all, status);
$("#mobileLogoutButton").before(permissions);

// обновить приложение: заново скачать файлы и перезапустить
const update = el("button", "x-card", "🔄 Обновить приложение");
update.type = "button";
update.onclick = async () => {
  update.disabled = true; update.textContent = "Обновляю…";
  const files = [location.pathname, ...[...document.querySelectorAll("script[src], link[rel=stylesheet]")].map((n) => n.src || n.href),
    ...["extras.js", "stickers.js", "gifts.js?v=3", "firebase.js"]].filter((u) => !/^https?:/.test(u) || u.startsWith(location.origin));
  await Promise.allSettled(files.map((url) => fetch(url, { cache: "reload" })));
  location.reload();
};
$("#mobileLogoutButton").before(update);
