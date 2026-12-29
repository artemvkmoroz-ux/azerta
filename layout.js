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

// разрешения на микрофон и камеру
const permissions = el("div", "x-box"), status = el("small");
const names = { microphone: "🎙 Микрофон", camera: "📷 Камера" };
permissions.append(el("strong", "", "Разрешения"));
for (const [kind, label] of Object.entries(names)) {
  const b = el("button", "x-card", label);
  b.type = "button";
  const mark = (state) => (b.textContent = `${label}: ${{ granted: "разрешено ✓", denied: "запрещено", prompt: "разрешить" }[state] || "разрешить"}`);
  navigator.permissions?.query({ name: kind }).then((p) => { mark(p.state); p.onchange = () => mark(p.state); }).catch(() => mark());
  mark();
  b.onclick = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(kind === "camera" ? { video: true } : { audio: true });
      stream.getTracks().forEach((t) => t.stop()); // только проверяем доступ, ничего не записываем
      mark("granted"); status.textContent = "";
    } catch (error) {
      if (error.name === "NotAllowedError") { mark("denied"); status.textContent = "Доступ запрещён. Включите его в настройках телефона или браузера для Azerta."; }
      else status.textContent = "Не удалось включить: устройство не найдено или занято.";
    }
  };
  permissions.append(b);
}
permissions.append(status);
$("#mobileLogoutButton").before(permissions);
