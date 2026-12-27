// Строка: русский|English|Español. Чтобы добавить фразу, допишите строку.
const ROWS = `Войти|Sign in|Entrar
Регистрация|Sign up|Registro
Ваше имя|Your name|Tu nombre
Никнейм|Username|Usuario
Пароль|Password|Contraseña
СНОВА РАДЫ ВАС ВИДЕТЬ|WELCOME BACK|BIENVENIDO DE NUEVO
Продолжим|Shall we continue|¿Seguimos
разговор?|the talk?|la charla?
или продолжите с помощью|or continue with|o continúa con
Войти через Google|Sign in with Google|Entrar con Google
Чаты|Chats|Chats
Звонки|Calls|Llamadas
Контакты|Contacts|Contactos
Игры|Games|Juegos
Настройки|Settings|Ajustes
Оформление|Appearance|Apariencia
Мини-приложения и боты|Mini apps and bots|Miniapps y bots
Выйти|Log out|Salir
＋ История|＋ Story|＋ Historia
НЕДАВНИЕ|RECENT|RECIENTES
Здесь появятся ваши чаты|Your chats will appear here|Tus chats aparecerán aquí
Звонков пока нет|No calls yet|Aún no hay llamadas
Контактов пока нет|No contacts yet|Aún no hay contactos
Добавить контакт|Add contact|Añadir contacto
Кастомизация|Customization|Personalización
Звёзды и подарки|Stars and gifts|Estrellas y regalos
Выйти из аккаунта|Log out of account|Cerrar sesión
Не в сети|Offline|Desconectado
В сети|Online|En línea
Подарить за звёзды|Send a gift|Enviar regalo
Изменить обои чата|Change wallpaper|Cambiar fondo
Что хотите сделать?|What would you like to do?|¿Qué quieres hacer?
Создать канал|Create channel|Crear canal
Создать группу|Create group|Crear grupo
Добавить в контакты|Add to contacts|Añadir a contactos
Войти в канал|Join a channel|Entrar a un canal
Люди|People|Personas
Боты|Bots|Bots
Начать чат|Start chat|Iniciar chat
Найти|Find|Buscar
Стикеры|Stickers|Stickers
Новая история|New story|Nueva historia
Что нового?|What's new?|¿Qué hay de nuevo?
Фото (до 8 МБ)|Photo (up to 8 MB)|Foto (hasta 8 MB)
Опубликовать|Publish|Publicar
Отправить|Send|Enviar
Уведомления о сообщениях|Message notifications|Notificaciones
Акцентный цвет|Accent color|Color de acento
Фото профиля|Profile photo|Foto de perfil
Выбрать фото|Choose photo|Elegir foto
Убрать фото|Remove photo|Quitar foto
Отклонить|Decline|Rechazar
Принять|Accept|Aceptar
Микрофон|Microphone|Micrófono
Камера|Camera|Cámara
Завершить|End|Finalizar
Поиск|Search|Buscar
Найти в переписке...|Search in chat...|Buscar en el chat...
Напишите сообщение...|Write a message...|Escribe un mensaje...
Фон|Background|Fondo
Выкл|Off|No
Снег|Snow|Nieve
Дождь|Rain|Lluvia
Град|Hail|Granizo
Листопад|Falling leaves|Hojas
Смена пароля|Change password|Cambiar contraseña
Текущий пароль|Current password|Contraseña actual
Новый пароль|New password|Nueva contraseña
Сменить пароль|Change password|Cambiar
Сообщить об ошибке|Report a bug|Informar un error
Что сломалось?|What broke?|¿Qué falló?
Заблокированные|Blocked users|Bloqueados
Заблокировать|Block|Bloquear
Пожаловаться|Report|Denunciar
Причина жалобы|Reason|Motivo
Напишите причину|Enter a reason|Escribe el motivo
Жалоба отправлена|Report sent|Denuncia enviada
Не получилось|Something went wrong|Algo salió mal
Это доступно только в личном чате|Direct chats only|Solo en chats privados
Закрыть|Close|Cerrar`.split("\n").map((r) => r.split("|"));
const index = { en: 1, es: 2 };
let lang = localStorage.getItem("azerta-lang") || "ru";
window.azT = (s) => ROWS.find((r) => r[0] === s)?.[index[lang]] || s;

const select = document.createElement("label");
select.className = "x-box";
select.innerHTML = 'Язык / Language <select><option value="ru">Русский</option><option value="en">English</option><option value="es">Español</option></select>';
document.querySelector("#mobileSettingsPanel").prepend(select);

// переводятся только тексты самого интерфейса, найденные при загрузке (сообщения и имена не трогаются)
const items = [], known = (s) => ROWS.find((r) => r.includes(s));
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let n = walker.nextNode(); n; n = walker.nextNode()) {
  const row = ROWS.find((r) => r[0] === n.nodeValue.trim());
  if (row) items.push([n, "nodeValue", row]);
}
for (const el of document.querySelectorAll("[placeholder]")) {
  const row = ROWS.find((r) => r[0] === el.placeholder);
  if (row) items.push([el, "placeholder", row]);
}
function apply() {
  document.documentElement.lang = lang;
  for (const [obj, key, row] of items) {
    const now = obj[key].trim();
    if (known(now) && row.includes(now)) obj[key] = obj[key].replace(now, row[index[lang] || 0]);
  }
}
const control = select.querySelector("select");
control.value = lang;
control.onchange = () => { lang = control.value; localStorage.setItem("azerta-lang", lang); apply(); };
apply();
