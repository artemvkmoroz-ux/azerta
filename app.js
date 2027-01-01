import { auth, db } from "./firebase.js";
import { LUX_GIFTS } from "./gifts.js?v=4";
import { stickerHTML } from "./stickers.js?v=2";
import { showStatus, attachVideo, playStory } from "./extras.js";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (selector) => document.querySelector(selector);
const authView = $("#authView");
const appView = $("#appView");
const authForm = $("#authForm");
const authError = $("#authError");
const authTitle = $("#authTitle");
const authSubtitle = $("#authSubtitle");
const authEyebrow = $("#authEyebrow");
const nameField = $("#nameField");
const nicknameInput = $("#nickname");
const passwordInput = $("#password");
const displayNameInput = $("#displayName");
const authSubmit = $("#authSubmit");
const toast = $("#toast");
const chatListElement = $("#chatList");
const mobileCallsList = $("#mobileCallsList");
const mobileContactsList = $("#mobileContactsList");
const messagesElement = $("#messages");
const typingIndicator = $("#typingIndicator");
const messageInput = $("#messageInput");
const imageInput = $("#imageInput");
const uploadStatus = $("#uploadStatus");
const incomingCall = $("#incomingCall");
const activeCall = $("#activeCall");
const imageViewer = $("#imageViewer");
const addContactDialog = $("#addContactDialog");
const contactNicknameInput = $("#contactNickname");
const contactError = $("#contactError");
const contactPreview = $("#contactPreview");
const contactDisplayNameField = $("#contactDisplayNameField");
const mediaRecorderDialog = $("#mediaRecorderDialog");
const appearanceDialog = $("#appearanceDialog");
const starsDialog = $("#starsDialog");
const UPDATES_CHANNEL_ID = "azerta_updates";
const BOT_CHAT_SUFFIX = "_azerta_bot";
const STICKERS = ["😀", "🥰", "😂", "😭", "😍", "🤔", "😎", "🥳", "🤗", "👍", "❤️", "🔥", "✨", "🎉", "🐱", "🐰", "🌸", "☕"];
const callConfiguration = {
  iceServers: [
    { urls: "stun:stun.relay.metered.ca:80" },
    { urls: ["turn:global.relay.metered.ca:80", "turn:global.relay.metered.ca:80?transport=tcp", "turn:global.relay.metered.ca:443", "turns:global.relay.metered.ca:443?transport=tcp"], username: "21e0b6eed53ebe1f87134a4c", credential: "E/G4LwdNQhfFYPMz" }
  ]
};

let authMode = "signin";
let currentUser = null;
let currentProfile = null;
let activeChat = null;
let activeChatData = null;
let directorySearchRequest = 0;
let appearanceWallpaperChatId = "";
let activeChannel = false;
let activeChannelId = "";
let activeChannelData = null;
let channelListData = [];
let channelListLoaded = false;
let channelListError = null;
let storiesData = [];
let storiesUnsubscribe = null;
let storiesExpiryTimer = null;
let channelListUnsubscribe = null;
let storyUnsubscribe = null;
let verifiedUsersUnsubscribe = null;
let verifiedUsers = new Map();
let roleBadgesUnsubscribe = null;
let roleBadges = new Map();
let renderedMessageDocs = [];
let updatesChannelData = null;
let chatUnsubscribe = null;
let messagesUnsubscribe = null;
let typingUnsubscribe = null;
let peerProfileUnsubscribe = null;
let peerStarsUnsubscribe = null;
let activePeerUid = null;
let chatListUnsubscribe = null;
let callListUnsubscribe = null;
let callHistoryData = [];
let mobileCallsRenderVersion = 0;
let mobileContactsRenderVersion = 0;
let callDocUnsubscribe = null;
let candidateUnsubscribe = null;
let contactLookupUser = null;
let contactLookupTimer = null;
let contactLookupRequest = 0;
let typingTimer = null;
let toastTimer = null;
let renderChatsVersion = 0;
let callState = null;
let callSoundTimer = null;
let callDurationTimer = null;
let callStartedAt = 0;
let directoryCache = new Map();
let chatListData = [];
let notificationLastMessageIds = new Map();
let notificationsPrimed = false;
let pendingMediaRecording = null;
let mediaRecorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingTimer = null;
let recordingStartedAt = 0;
let recordingKind = null;
let recordingChatId = null;
let mediaPermissionPending = false;
let mediaObserver = null;
let messageSearchResults = [];
let messageSearchIndex = -1;
const mediaObjectUrlCache = new Map();
const DEFAULT_ACCENT = "#a293ff";
const APPEARANCE_PREFERENCES_KEY = "azerta-visual-preferences";
const APPEARANCE_ASSETS_DB = "azerta-local-appearance";
const NOTIFICATIONS_ENABLED_KEY = "azerta-notifications-enabled";
const FIRESTORE_MEDIA_CHUNK_SIZE = 450 * 1024;
const FIRESTORE_MEDIA_BATCH_CHUNKS = 8;
const MAX_INLINE_APPEARANCE_CHARS = 300000;
const STAR_TASKS = [
  { id: "daily_checkin", title: "Ежедневная награда за активность", description: "Получайте 10 звёзд раз в 20 часов.", amount: 10 },
  { id: "profile_photo", title: "Добавить фото профиля", description: "Покажите друзьям, как вы выглядите.", amount: 20 },
  { id: "first_chat", title: "Начать первое общение", description: "Создайте личный чат и отправьте привет.", amount: 25 }
];
const STAR_GIFTS = [
  ...LUX_GIFTS,
  { id: "heart", emoji: "💝", name: "Сердце с бантом", price: 15 },
  { id: "teddy", emoji: "🧸", name: "Плюшевый мишка", price: 15 },
  { id: "lollipop", emoji: "🍭", name: "Леденец", price: 15 },
  { id: "present", emoji: "🎁", name: "Подарочная коробка", price: 25 },
  { id: "blossom", emoji: "🌸", name: "Цветок сакуры", price: 25 },
  { id: "rose", emoji: "🌹", name: "Роза", price: 25 },
  { id: "cake", emoji: "🎂", name: "Торт со свечами", price: 50 },
  { id: "bouquet", emoji: "💐", name: "Букет цветов", price: 50 },
  { id: "rocket", emoji: "🚀", name: "Ракета", price: 50 },
  { id: "trophy", emoji: "🏆", name: "Кубок", price: 100 },
  { id: "ring", emoji: "💍", name: "Кольцо", price: 100 },
  { id: "diamond", emoji: "💎", name: "Бриллиант", price: 100 },
  { id: "aurora", emoji: "💫", name: "Аврора Azerta", price: 20 },
  { id: "moon_lantern", emoji: "🏮", name: "Лунный фонарь", price: 30 },
  { id: "nebula", emoji: "🪐", name: "Далёкая туманность", price: 40 },
  { id: "sunrise", emoji: "🌅", name: "Тёплый рассвет", price: 40 },
  { id: "cloud_tea", emoji: "☁️", name: "Облачный чай", price: 60 },
  { id: "crystal_garden", emoji: "🪴", name: "Кристальный сад", price: 80 },
  { id: "comet", emoji: "☄️", name: "Комета желаний", price: 120 },
  { id: "star_compass", emoji: "🧭", name: "Компас созвездий", price: 150 },
  { id: "night_sky", emoji: "🌌", name: "Ночное сияние", price: 200 },
  { id: "aurora_crown", emoji: "👑", name: "Корона Авроры", price: 300 }
];
const PREMIUM_PRICE = 500;
const DAILY_REWARD_COOLDOWN_MS = 20 * 60 * 60 * 1000;
let activeCustomFont = null;
let customFontObjectURL = "";
let appearancePreferences = { gradient: false, blur: 0, spectrum: false };
let starsWallet = null;
let starsWalletUnsubscribe = null;
let receivedGiftsUnsubscribe = null;
let soldGiftsUnsubscribe = null;
let receivedGiftDocs = [];
let soldGiftIds = new Set();
const premiumWalletCache = new Map();

function normalizeNickname(value) {
  return value.trim().replace(/^@/, "").toLowerCase();
}

function uploadGif(file) {
  if (!file) return;
  if (file.type !== "image/gif" && !file.name.toLowerCase().endsWith(".gif")) {
    showToast("Выберите файл GIF.", "error");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast("GIF должен быть не больше 10 МБ.", "error");
    return;
  }
  if (!activeChat || (activeChannel && !canPostActiveChannel())) {
    showToast("Сначала откройте чат, где можно отправлять сообщения.", "error");
    return;
  }
  return uploadChatMedia(file, { imageURL: true, fileName: file.name });
}

function friendlyDeviceError(error, purpose) {
  if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
    return `Разрешите доступ к микрофону${purpose === "видеозвонка" || purpose === "видеокружка" ? " и камере" : ""} для ${purpose}.`;
  }
  if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
    return `Не найдено устройство, необходимое для ${purpose}.`;
  }
  if (error?.name === "NotReadableError" || error?.name === "TrackStartError") {
    return `Не удалось включить устройство для ${purpose}. Закройте другие приложения, использующие камеру или микрофон.`;
  }
  if (error?.name === "SecurityError") return "Для доступа к камере и микрофону откройте Azerta через HTTPS или localhost.";
  if (error?.name === "OverconstrainedError") return `Камера или микрофон не поддерживают настройки для ${purpose}.`;
  return friendlyAuthError(error);
}

function nicknameEmail(nickname) {
  return `${nickname}@azerta.local`;
}

function showAuthError(message) {
  authError.textContent = message;
  authError.classList.remove("hidden");
}

function clearAuthError() {
  authError.textContent = "";
  authError.classList.add("hidden");
}

function showToast(message, kind = "info") {
  toast.textContent = message;
  toast.className = `toast toast-${kind} visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3800);
}

function friendlyAuthError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "Этот ник уже занят. Попробуйте войти.",
    "auth/invalid-email": "Неверный ник. Используйте латинские буквы, цифры, точки или подчёркивания.",
    "auth/weak-password": "Придумайте пароль не короче 6 символов.",
    "auth/user-not-found": "Аккаунт с таким ником не найден. Проверьте ник или зарегистрируйтесь.",
    "auth/wrong-password": "Пароль не подходит к этому нику.",
    "auth/invalid-credential": "Неверный ник или пароль.",
    "auth/too-many-requests": "Слишком много попыток. Подождите немного и попробуйте снова.",
    "auth/popup-closed-by-user": "Окно входа Google закрыто до завершения.",
    "auth/popup-blocked": "Браузер заблокировал окно входа Google. Разрешите всплывающие окна.",
    "auth/cancelled-popup-request": "Вход через Google отменён.",
    "auth/network-request-failed": "Не удалось подключиться к сети. Проверьте интернет.",
    "auth/operation-not-allowed": "Этот способ входа не включён в Firebase Authentication.",
    "firestore/permission-denied": "Firestore запретил операцию. Опубликуйте актуальные firestore.rules, включая поля медиа и правила звонков.",
    "permission-denied": "Firebase запретил операцию. Проверьте опубликованные правила Firestore.",
    "unauthenticated": "Сессия входа истекла. Войдите в Azerta заново.",
    "unavailable": "Firebase временно недоступен. Проверьте соединение и попробуйте ещё раз.",
    "failed-precondition": "Firebase не настроен для этой операции. Проверьте, что Firestore создан и включён."
  };
  if (code === "auth/invalid-login-credentials") return messages["auth/invalid-credential"];
  if (messages[code]) return messages[code];
  if (/[А-Яа-яЁё]/.test(error?.message || "")) return error.message;
  return code
    ? `Ошибка Firebase (${code}). Проверьте опубликованные правила и консоль браузера.`
    : "Что-то пошло не так. Попробуйте ещё раз.";
}

function setAuthMode(mode) {
  authMode = mode;
  clearAuthError();
  document.querySelectorAll(".auth-tab").forEach((tab) => {
    const active = tab.dataset.authMode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const signup = mode === "signup";
  nameField.classList.toggle("hidden", !signup);
  displayNameInput.required = signup;
  passwordInput.autocomplete = signup ? "new-password" : "current-password";
  authTitle.innerHTML = signup ? "Создайте аккаунт<br>Azerta" : "Войдите в Azerta";
  authSubtitle.textContent = signup
    ? "Придумайте ник и пароль, чтобы начать общаться."
    : "Введите ник и пароль, чтобы продолжить.";
  authEyebrow.textContent = signup ? "СОЗДАЙТЕ СВОЙ АККАУНТ" : "С ВОЗВРАЩЕНИЕМ";
  authSubmit.querySelector("span:first-child").textContent = signup ? "Зарегистрироваться" : "Войти";
}

function initials(name = "?") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
}

function verifiedBadgeMarkup(uid) {
  return uid && verifiedUsers.has(uid)
    ? `<img class="verified-badge" src="G/verified.svg" alt="Подтверждённый аккаунт" title="Подтверждённый аккаунт">`
    : "";
}

function roleBadgeMarkup(uid) {
  const role = roleBadges.get(uid)?.role;
  if (role === "developer") return '<span class="role-badge role-developer" title="Разработчик Azerta" aria-label="Разработчик Azerta">DEV</span>';
  if (role === "creator") return '<span class="role-badge role-creator" title="Создатель" aria-label="Создатель">★</span>';
  if (role === "support") return '<span class="role-badge role-support" title="Поддержка Azerta" aria-label="Поддержка Azerta">SUP</span>';
  return "";
}

function setVerifiedName(element, name, uid) {
  element.innerHTML = `${escapeHTML(name || "Пользователь Azerta")}${premiumBadgeMarkup(uid)}${roleBadgeMarkup(uid)}${verifiedBadgeMarkup(uid)}`;
}

function canManageVerifiedAccounts() {
  return normalizeNickname(currentProfile?.nickname || "") === "moroz";
}

function hasInfiniteStars() {
  return ["moroz", "zima9773"].includes(normalizeNickname(currentProfile?.nickname || ""));
}

function premiumBadgeMarkup(uid) {
  if (uid === currentUser?.uid) {
    return starsWallet?.premium ? '<span class="premium-name-star" title="Azerta Premium" aria-label="Azerta Premium">★</span>' : "";
  }
  if (premiumWalletCache.get(uid) === true) {
    return '<span class="premium-name-star" title="Azerta Premium" aria-label="Azerta Premium">★</span>';
  }
  if (!premiumWalletCache.has(uid)) {
    premiumWalletCache.set(uid, null);
    getDoc(doc(db, "starWallets", uid)).then((walletSnapshot) => {
      const premium = walletSnapshot.exists() && walletSnapshot.data().premium === true;
      premiumWalletCache.set(uid, premium);
      if (premium && activeChat && !activeChannel && renderedMessageDocs.length) renderMessages(renderedMessageDocs);
    }).catch((error) => {
      premiumWalletCache.delete(uid);
      console.warn("Не удалось проверить статус Azerta Premium.", error);
    });
  }
  return "";
}

function avatarMarkup(person, sizeClass = "") {
  const photo = person?.photoURL;
  const name = person?.name || person?.nickname || "?";
  if (photo) return `<img class="avatar-photo" src="${escapeHTML(photo)}" alt="">`;
  const color = avatarColor(person?.uid || name);
  return `<span class="avatar-initials ${sizeClass}" style="--avatar-color:${color}">${escapeHTML(initials(name))}</span>`;
}

function avatarColor(seed) {
  const colors = ["#8576f5", "#ee8d7a", "#57bda8", "#db76a8", "#d4a84e", "#6e9de9", "#c477df", "#59a9b5"];
  let hash = 0;
  for (const char of String(seed)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return colors[hash % colors.length];
}

function applyAccent(color) {
  const validColor = /^#[\da-f]{6}$/i.test(color) ? color : DEFAULT_ACCENT;
  document.documentElement.style.setProperty("--accent", validColor);
  document.documentElement.style.setProperty("--accent-bright", `color-mix(in srgb, ${validColor}, white 20%)`);
  $("#accentColorPicker").value = validColor;
  document.querySelectorAll(".accent-swatch").forEach((swatch) => {
    swatch.classList.toggle("selected", swatch.dataset.accent.toLowerCase() === validColor.toLowerCase());
  });
  localStorage.setItem("azerta-accent", validColor);
}

function readAppearancePreferences() {
  const raw = localStorage.getItem(APPEARANCE_PREFERENCES_KEY);
  if (!raw) return { gradient: false, blur: 0, spectrum: false };
  try {
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object") return { gradient: false, blur: 0, spectrum: false };
    return {
      gradient: saved.gradient === true,
      blur: Number.isFinite(saved.blur) ? Math.min(20, Math.max(0, saved.blur)) : 0,
      spectrum: saved.spectrum === true
    };
  } catch (error) {
    if (error instanceof SyntaxError) return { gradient: false, blur: 0, spectrum: false };
    throw error;
  }
}

function applyAppearancePreferences(preferences) {
  appearancePreferences = {
    gradient: preferences.gradient === true,
    blur: Number.isFinite(preferences.blur) ? Math.min(20, Math.max(0, preferences.blur)) : 0,
    spectrum: preferences.spectrum === true
  };
  document.body.classList.toggle("appearance-gradient-enabled", appearancePreferences.gradient);
  document.body.classList.toggle("azerta-spectrum-active", appearancePreferences.spectrum);
  document.body.classList.toggle("appearance-blur-enabled", appearancePreferences.blur > 0);
  document.documentElement.style.setProperty("--appearance-blur", `${appearancePreferences.blur}px`);
  $("#gradientAppearanceToggle").checked = appearancePreferences.gradient;
  $("#spectrumAppearanceToggle").checked = appearancePreferences.spectrum;
  $("#appearanceBlurRange").value = String(appearancePreferences.blur);
  $("#appearanceBlurValue").textContent = `${appearancePreferences.blur} px`;
}

function saveAppearancePreferences(patch) {
  const preferences = { ...appearancePreferences, ...patch };
  applyAppearancePreferences(preferences);
  try {
    localStorage.setItem(APPEARANCE_PREFERENCES_KEY, JSON.stringify(preferences));
  } catch (error) {
    showToast(`Не удалось сохранить настройки оформления: ${error.message}`, "error");
  }
}

function openAppearanceAssetDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("В этом браузере недоступно локальное хранилище шрифтов."));
      return;
    }
    const request = indexedDB.open(APPEARANCE_ASSETS_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("assets");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Не удалось открыть хранилище шрифтов."));
  });
}

async function saveAppearanceAsset(key, value) {
  const database = await openAppearanceAssetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("assets", "readwrite");
    transaction.objectStore("assets").put(value, key);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Не удалось сохранить файл шрифта."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Сохранение файла шрифта было отменено."));
    };
  });
}

async function readAppearanceAsset(key) {
  const database = await openAppearanceAssetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("assets", "readonly");
    const request = transaction.objectStore("assets").get(key);
    request.onsuccess = () => {
      database.close();
      resolve(request.result);
    };
    request.onerror = () => {
      database.close();
      reject(request.error || new Error("Не удалось прочитать сохранённый шрифт."));
    };
  });
}

async function deleteAppearanceAsset(key) {
  const database = await openAppearanceAssetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("assets", "readwrite");
    transaction.objectStore("assets").delete(key);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Не удалось удалить сохранённый шрифт."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Удаление файла шрифта было отменено."));
    };
  });
}

async function loadCustomFontFace(blob) {
  if (typeof FontFace === "undefined") throw new Error("Этот браузер не поддерживает пользовательские шрифты.");
  const objectURL = URL.createObjectURL(blob);
  const font = new FontFace("AzertaCustom", `url("${objectURL}")`);
  try {
    await font.load();
    return { font, objectURL };
  } catch (error) {
    URL.revokeObjectURL(objectURL);
    throw new Error("Не удалось прочитать файл. Выберите корректный файл шрифта WOFF2, WOFF, TTF или OTF.");
  }
}

function activateCustomFont(loadedFont, name) {
  if (activeCustomFont) document.fonts.delete(activeCustomFont);
  if (customFontObjectURL) URL.revokeObjectURL(customFontObjectURL);
  activeCustomFont = loadedFont.font;
  customFontObjectURL = loadedFont.objectURL;
  document.fonts.add(activeCustomFont);
  document.documentElement.style.setProperty("--custom-font-family", '"AzertaCustom"');
  document.documentElement.style.setProperty("--display-font-family", '"AzertaCustom"');
  $("#customFontStatus").textContent = `Сейчас используется: ${name}`;
  $("#removeCustomFontButton").classList.remove("hidden");
}

function resetCustomFont() {
  if (activeCustomFont) document.fonts.delete(activeCustomFont);
  if (customFontObjectURL) URL.revokeObjectURL(customFontObjectURL);
  activeCustomFont = null;
  customFontObjectURL = "";
  document.documentElement.style.removeProperty("--custom-font-family");
  document.documentElement.style.removeProperty("--display-font-family");
  $("#customFontStatus").textContent = "WOFF2, WOFF, TTF или OTF · до 5 МБ.";
  $("#removeCustomFontButton").classList.add("hidden");
}

async function restoreCustomFont() {
  const saved = await readAppearanceAsset("custom-font");
  if (!saved) return;
  const loadedFont = await loadCustomFontFace(saved.blob);
  activateCustomFont(loadedFont, saved.name);
}

async function chooseCustomFont(file) {
  if (!file) return;
  const extension = file.name.split(".").pop().toLowerCase();
  if (!["woff2", "woff", "ttf", "otf"].includes(extension)) {
    showAppearanceError("Выберите файл шрифта WOFF2, WOFF, TTF или OTF.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showAppearanceError("Размер файла шрифта не должен превышать 5 МБ.");
    return;
  }
  clearAppearanceError();
  let loadedFont;
  try {
    loadedFont = await loadCustomFontFace(file);
    await saveAppearanceAsset("custom-font", { blob: file, name: file.name });
    activateCustomFont(loadedFont, file.name);
    showToast("Свой шрифт применён на этом устройстве.");
  } catch (error) {
    if (loadedFont) URL.revokeObjectURL(loadedFont.objectURL);
    showAppearanceError(`Не удалось применить шрифт: ${error.message}`);
  }
}

async function removeCustomFont() {
  try {
    await deleteAppearanceAsset("custom-font");
    resetCustomFont();
    showToast("Стандартный шрифт восстановлен.");
  } catch (error) {
    showAppearanceError(`Не удалось сбросить шрифт: ${error.message}`);
  }
}

function applyCircleTheme(theme) {
  const allowed = ["bunny", "poop", "square"];
  const value = allowed.includes(theme) ? theme : "bunny";
  document.querySelectorAll("[data-circle-theme]").forEach((button) => {
    button.classList.toggle("selected", button.dataset.circleTheme === value);
  });
  return value;
}

async function saveCircleTheme(theme) {
  const value = applyCircleTheme(theme);
  if (!currentUser) return;
  try {
    await updateDoc(doc(db, "users", currentUser.uid), { "appearance.circleTheme": value });
    currentProfile = { ...currentProfile, appearance: { ...currentProfile.appearance, circleTheme: value } };
    showToast("Тема видеокружков сохранена.");
  } catch (error) {
    showToast(`Не удалось сохранить тему: ${friendlyAuthError(error)}`, "error");
  }
}

async function saveAccent(color) {
  applyAccent(color);
  if (!currentUser) return;
  try {
    await updateDoc(doc(db, "users", currentUser.uid), { "appearance.accent": color });
    currentProfile = { ...currentProfile, appearance: { ...currentProfile.appearance, accent: color } };
  } catch (error) {
    showToast(`Не удалось сохранить цвет: ${friendlyAuthError(error)}`, "error");
  }
}

function showAppearanceError(message) {
  const error = $("#appearanceError");
  error.textContent = message;
  error.classList.remove("hidden");
}

function clearAppearanceError() {
  const error = $("#appearanceError");
  error.textContent = "";
  error.classList.add("hidden");
}

function updateAppearanceWallpaper() {
  const wallpaperChat = chatListData.find((chat) => chat.id === appearanceWallpaperChatId)
    || (activeChatData?.id === appearanceWallpaperChatId ? activeChatData : null);
  const wallpaperURL = wallpaperChat?.wallpapers?.[currentUser?.uid];
  const wallpaper = $("#chatWallpaper");
  if (activeChannel && activeChat === appearanceWallpaperChatId) {
    $("#chatWallpaperImage").removeAttribute("src");
    wallpaper.classList.add("hidden");
  } else if (activeChat === appearanceWallpaperChatId && wallpaperURL) {
    $("#chatWallpaperImage").src = wallpaperURL;
    wallpaper.classList.remove("hidden");
  } else if (activeChat === appearanceWallpaperChatId || activeChannel) {
    $("#chatWallpaperImage").removeAttribute("src");
    wallpaper.classList.add("hidden");
  }
  const canChange = Boolean(wallpaperChat && !["group", "bot", "customBot"].includes(wallpaperChat.type));
  $("#wallpaperPickerLabel").classList.toggle("disabled", !canChange);
  $("#wallpaperImageInput").disabled = !canChange;
  $("#wallpaperContactSelect").disabled = !chatListData.some((chat) => chat.id === appearanceWallpaperChatId);
  $("#removeWallpaperButton").classList.toggle("hidden", !wallpaperURL || !canChange);
  const contactName = $("#wallpaperContactSelect").selectedOptions[0]?.textContent;
  $("#wallpaperChatName").textContent = canChange
    ? `Фон для: ${contactName || "выбранного контакта"}`
    : "Выберите личный чат";
}

async function populateWallpaperContacts() {
  const select = $("#wallpaperContactSelect");
  const chats = chatListData.filter((chat) => !["group", "bot", "customBot"].includes(chat.type)
    && chat.participants?.includes(currentUser.uid));
  const contacts = await Promise.all(chats.map(async (chat) => {
    const otherUid = chat.participants.find((uid) => uid !== currentUser.uid);
    const person = otherUid ? await getDirectoryUser(otherUid) : null;
    return { chat, person };
  }));
  select.replaceChildren();
  if (!contacts.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Сначала добавьте контакт";
    select.append(option);
    appearanceWallpaperChatId = "";
    updateAppearanceWallpaper();
    return;
  }
  contacts.forEach(({ chat, person }) => {
    const option = document.createElement("option");
    option.value = chat.id;
    option.textContent = `${chat.displayNames?.[currentUser.uid] || person?.name || "Контакт"}${person?.nickname ? ` · @${person.nickname}` : ""}`;
    select.append(option);
  });
  const selectedChat = contacts.some(({ chat }) => chat.id === activeChat && !activeChannel)
    ? activeChat
    : contacts.some(({ chat }) => chat.id === appearanceWallpaperChatId)
      ? appearanceWallpaperChatId
      : contacts[0].chat.id;
  appearanceWallpaperChatId = selectedChat;
  select.value = selectedChat;
  updateAppearanceWallpaper();
}

async function openAppearanceDialog() {
  clearAppearanceError();
  updateNotificationsSettings();
  $("#settingsAvatarPreview").innerHTML = avatarMarkup(currentProfile);
  updateSettingsVideoBanner(currentProfile).catch((error) => console.warn("Не удалось загрузить видео-баннер профиля.", error));
  $("#chatActionsMenu").classList.add("hidden");
  $("#profileMenu").classList.add("hidden");
  appearanceDialog.classList.remove("hidden");
  try {
    await populateWallpaperContacts();
  } catch (error) {
    console.error("Не удалось загрузить список контактов для фона.", error);
    showAppearanceError(`Не удалось загрузить контакты: ${friendlyAuthError(error)}`);
  }
}

function closeAppearanceDialog() {
  appearanceDialog.classList.add("hidden");
  clearAppearanceError();
  $("#appearanceProgress").classList.add("hidden");
}

async function optimizeAppearanceImage(file, maxDimension) {
  const image = await createImageBitmap(file);
  let scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  try {
    while (scale >= 0.25) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Браузер не смог обработать изображение.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
        const dataURL = canvas.toDataURL("image/jpeg", quality);
        if (dataURL.length <= MAX_INLINE_APPEARANCE_CHARS) return dataURL;
      }
      scale *= 0.8;
    }
  } finally {
    image.close();
  }
  throw new Error("Сожмите фото или выберите изображение меньшего размера.");
}

async function uploadAppearanceImage(file, kind) {
  if (!file) return;
  clearAppearanceError();
  if (!file.type.startsWith("image/")) {
    showAppearanceError("Выберите файл изображения.");
    return;
  }
  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    showAppearanceError("Исходное изображение должно быть не больше 20 МБ.");
    return;
  }
  if (kind === "wallpaper" && !chatListData.some((chat) => chat.id === appearanceWallpaperChatId
    && !["group", "bot", "customBot"].includes(chat.type))) {
    showAppearanceError("Выберите личный контакт для фона.");
    return;
  }
  const wallpaperChatId = kind === "wallpaper" ? appearanceWallpaperChatId : null;
  const progress = $("#appearanceProgress");
  const progressBar = progress.querySelector(".upload-track i");
  const progressText = progress.querySelector("strong");
  progress.classList.remove("hidden");
  progress.querySelector("span").textContent = kind === "avatar" ? "Подготовка аватара" : "Подготовка фона";
  progressBar.style.width = "35%";
  progressText.textContent = "35%";
  try {
    const dataURL = await optimizeAppearanceImage(file, kind === "avatar" ? 512 : 1280);
    progressBar.style.width = "75%";
    progressText.textContent = "75%";
    if (kind === "avatar") await saveAvatar(dataURL);
    else await saveWallpaper(dataURL, wallpaperChatId);
    progressBar.style.width = "100%";
    progressText.textContent = "100%";
  } catch (error) {
    console.error("Не удалось сохранить фото оформления.", error);
    showAppearanceError(error.message || friendlyAuthError(error));
  } finally {
    progress.classList.add("hidden");
    progressBar.style.width = "0%";
  }
}

async function saveAvatar(photoURL) {
  await updateDoc(doc(db, "users", currentUser.uid), { photoURL });
  await setDoc(doc(db, "userDirectory", currentUser.uid), { photoURL }, { merge: true });
  currentProfile = { ...currentProfile, photoURL };
  directoryCache.set(currentUser.uid, { ...directoryCache.get(currentUser.uid), photoURL });
  $("#myAvatar").innerHTML = avatarMarkup(currentProfile);
  $("#settingsAvatarPreview").innerHTML = avatarMarkup(currentProfile);
  $("#mobileSettingsAvatar").innerHTML = avatarMarkup(currentProfile);
  showToast("Фото профиля обновлено.");
}

async function removeAvatar() {
  clearAppearanceError();
  const providerPhoto = currentUser.providerData.find((provider) => provider.photoURL)?.photoURL || "";
  try {
    await updateDoc(doc(db, "users", currentUser.uid), { photoURL: providerPhoto, avatarPath: deleteField() });
    await setDoc(doc(db, "userDirectory", currentUser.uid), { photoURL: providerPhoto }, { merge: true });
    currentProfile = { ...currentProfile, photoURL: providerPhoto, avatarPath: "" };
    directoryCache.set(currentUser.uid, { ...directoryCache.get(currentUser.uid), photoURL: providerPhoto });
    $("#myAvatar").innerHTML = avatarMarkup(currentProfile);
    $("#settingsAvatarPreview").innerHTML = avatarMarkup(currentProfile);
    $("#mobileSettingsAvatar").innerHTML = avatarMarkup(currentProfile);
    showToast("Фото профиля удалено.");
  } catch (error) {
    console.error("Не удалось удалить фото профиля.", error);
    showAppearanceError(friendlyAuthError(error));
  }
}

async function saveWallpaper(photoURL, chatId) {
  if (!chatId || !currentUser) return;
  await updateDoc(doc(db, "chats", chatId), {
    [`wallpapers.${currentUser.uid}`]: photoURL,
    [`wallpaperPaths.${currentUser.uid}`]: deleteField()
  });
  const chatIndex = chatListData.findIndex((chat) => chat.id === chatId);
  if (chatIndex >= 0) {
    chatListData[chatIndex] = {
      ...chatListData[chatIndex],
      wallpapers: { ...chatListData[chatIndex].wallpapers, [currentUser.uid]: photoURL }
    };
  }
  if (activeChatData?.id === chatId) activeChatData = chatListData[chatIndex] || activeChatData;
  updateAppearanceWallpaper();
  showToast("Фото установлено на ваш фон переписки.");
}

async function removeWallpaper() {
  const chatId = appearanceWallpaperChatId;
  if (!chatId || !chatListData.some((chat) => chat.id === chatId)) return;
  clearAppearanceError();
  try {
    await updateDoc(doc(db, "chats", chatId), {
      [`wallpapers.${currentUser.uid}`]: deleteField(),
      [`wallpaperPaths.${currentUser.uid}`]: deleteField()
    });
    const chatIndex = chatListData.findIndex((chat) => chat.id === chatId);
    const wallpapers = { ...(chatListData[chatIndex]?.wallpapers || {}) };
    delete wallpapers[currentUser.uid];
    if (chatIndex >= 0) chatListData[chatIndex] = { ...chatListData[chatIndex], wallpapers };
    if (activeChatData?.id === chatId) activeChatData = { ...activeChatData, wallpapers };
    updateAppearanceWallpaper();
    showToast("Фон чата сброшен.");
  } catch (error) {
    console.error("Не удалось удалить фон чата.", error);
    showAppearanceError(friendlyAuthError(error));
  }
}

function probeVideoDuration(file) {
  const sourceURL = URL.createObjectURL(file);
  const probe = document.createElement("video");
  probe.preload = "metadata";
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      URL.revokeObjectURL(sourceURL);
    };
    probe.onloadedmetadata = () => {
      const duration = probe.duration;
      cleanup();
      resolve(duration);
    };
    probe.onerror = () => {
      cleanup();
      reject(new Error("Не удалось прочитать видео. Выберите MP4 или WebM."));
    };
    probe.src = sourceURL;
    probe.load();
  });
}

async function deleteVideoBannerChunks(uid, bannerId, chunkCount) {
  if (!bannerId || !chunkCount) return;
  for (let offset = 0; offset < chunkCount; offset += FIRESTORE_MEDIA_BATCH_CHUNKS) {
    const batch = writeBatch(db);
    const end = Math.min(chunkCount, offset + FIRESTORE_MEDIA_BATCH_CHUNKS);
    for (let index = offset; index < end; index += 1) {
      batch.delete(doc(db, "users", uid, "videoBanners", bannerId, "chunks", String(index)));
    }
    await batch.commit();
  }
}

async function updateSettingsVideoBanner(profile) {
  const preview = $("#settingsVideoBannerPreview");
  const removeButton = $("#removeVideoBannerButton");
  preview.pause();
  preview.removeAttribute("src");
  preview.classList.add("hidden");
  removeButton.classList.toggle("hidden", !profile?.videoBannerReady);
  if (!profile?.videoBannerReady || !profile.videoBannerId || !profile.videoBannerChunkCount) return;
  const bannerURL = await loadChunkedAsset(
    `users/${profile.uid}/videoBanners/${profile.videoBannerId}`,
    collection(db, "users", profile.uid, "videoBanners", profile.videoBannerId, "chunks"),
    profile.videoBannerChunkCount,
    profile.videoBannerMimeType || "video/webm"
  );
  if (currentProfile?.videoBannerId !== profile.videoBannerId) return;
  preview.src = bannerURL;
  preview.classList.remove("hidden");
  preview.load();
  preview.play().catch((error) => console.warn("Не удалось запустить предпросмотр видео-баннера.", error));
}

async function updateChatVideoBanner(profile, chatId) {
  const banner = $("#chatVideoBanner");
  const video = $("#chatVideoBannerPlayer");
  clearChatVideoBanner();
  return;
  if (activeChannel || activeChat !== chatId || !profile?.videoBannerReady || !profile.videoBannerId || !profile.videoBannerChunkCount) {
    if (activeChat === chatId) clearChatVideoBanner();
    return;
  }
  const bannerURL = await loadChunkedAsset(
    `users/${profile.uid}/videoBanners/${profile.videoBannerId}`,
    collection(db, "users", profile.uid, "videoBanners", profile.videoBannerId, "chunks"),
    profile.videoBannerChunkCount,
    profile.videoBannerMimeType || "video/webm"
  );
  if (activeChat !== chatId || activeChannel || activePeerUid !== profile.uid) return;
  video.src = bannerURL;
  $("#chatVideoBannerLabel").textContent = profile.name || "Видео-баннер";
  banner.classList.remove("hidden");
  video.load();
  video.play().catch((error) => console.warn("Не удалось воспроизвести видео-баннер собеседника.", error));
}

function clearChatVideoBanner() {
  const video = $("#chatVideoBannerPlayer");
  if (!video) return;
  video.pause();
  video.removeAttribute("src");
  video.load();
  $("#chatVideoBanner").classList.add("hidden");
}

async function uploadVideoBanner(file) {
  if (!file) return;
  clearAppearanceError();
  if (!file.type.startsWith("image/")) {
    showAppearanceError("Выберите видео в формате MP4 или WebM.");
    return;
  }
  if (!file.size || file.size > 5 * 1024 * 1024) {
    showAppearanceError("Размер видео-баннера должен быть не больше 5 МБ.");
    return;
  }
  const progress = $("#appearanceProgress");
  const progressBar = progress.querySelector(".upload-track i");
  const progressText = progress.querySelector("strong");
  progress.classList.remove("hidden");
  progress.querySelector("span").textContent = "Сохранение видео-баннера";
  const bannerId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let chunkCount = 0;
  try {
    const duration = await probeVideoDuration(file);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 15) {
      throw new Error("Видео должно длиться не более 15 секунд.");
    }
    const chunks = await encodeMediaChunks(file, (percent) => {
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${percent}%`;
    });
    chunkCount = chunks.length;
    for (let offset = 0; offset < chunks.length; offset += FIRESTORE_MEDIA_BATCH_CHUNKS) {
      const batch = writeBatch(db);
      const group = chunks.slice(offset, offset + FIRESTORE_MEDIA_BATCH_CHUNKS);
      group.forEach((data, index) => {
        const chunkIndex = offset + index;
        batch.set(doc(db, "users", currentUser.uid, "videoBanners", bannerId, "chunks", String(chunkIndex)), {
          index: chunkIndex,
          data
        });
      });
      await batch.commit();
      const percent = 80 + Math.round((offset + group.length) / chunks.length * 15);
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${percent}%`;
    }
    const bannerFields = {
      videoBannerId: bannerId,
      videoBannerChunkCount: chunks.length,
      videoBannerMimeType: file.type || "video/webm",
      videoBannerReady: true
    };
    const batch = writeBatch(db);
    batch.update(doc(db, "users", currentUser.uid), bannerFields);
    batch.set(doc(db, "userDirectory", currentUser.uid), bannerFields, { merge: true });
    await batch.commit();
    const oldBannerId = currentProfile.videoBannerId;
    const oldChunkCount = currentProfile.videoBannerChunkCount;
    currentProfile = { ...currentProfile, ...bannerFields };
    directoryCache.set(currentUser.uid, { ...directoryCache.get(currentUser.uid), ...bannerFields });
    await updateSettingsVideoBanner(currentProfile).catch((error) => {
      console.warn("Баннер сохранён, но предпросмотр не загрузился.", error);
    });
    if (oldBannerId) {
      await deleteVideoBannerChunks(currentUser.uid, oldBannerId, oldChunkCount)
        .catch((error) => console.warn("Не удалось удалить прежний видео-баннер.", error));
    }
    showToast("Видео-баннер обновлён.");
  } catch (error) {
    if (chunkCount) {
      await deleteVideoBannerChunks(currentUser.uid, bannerId, chunkCount)
        .catch((cleanupError) => console.error("Не удалось очистить незавершённый видео-баннер.", cleanupError));
    }
    console.error("Не удалось сохранить видео-баннер.", error);
    showAppearanceError(error.message || friendlyAuthError(error));
  } finally {
    progress.classList.add("hidden");
    progressBar.style.width = "0%";
  }
}

async function removeVideoBanner() {
  if (!currentProfile?.videoBannerId) return;
  clearAppearanceError();
  const oldBannerId = currentProfile.videoBannerId;
  const oldChunkCount = currentProfile.videoBannerChunkCount || 0;
  const bannerFields = {
    videoBannerId: "",
    videoBannerChunkCount: 0,
    videoBannerMimeType: "",
    videoBannerReady: false
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "users", currentUser.uid), bannerFields);
    batch.set(doc(db, "userDirectory", currentUser.uid), bannerFields, { merge: true });
    await batch.commit();
    currentProfile = { ...currentProfile, ...bannerFields };
    directoryCache.set(currentUser.uid, { ...directoryCache.get(currentUser.uid), ...bannerFields });
    await updateSettingsVideoBanner(currentProfile);
    await deleteVideoBannerChunks(currentUser.uid, oldBannerId, oldChunkCount);
    showToast("Видео-баннер удалён.");
  } catch (error) {
    console.error("Не удалось удалить видео-баннер.", error);
    showAppearanceError(friendlyAuthError(error));
  }
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function linkifyMessageText(value = "") {
  const buttons = [];
  const body = String(value).replace(/\[\[([^|\]]{1,40})\|(https:\/\/[^\]\s]+)\]\]/g, (m, title, url) => {
    buttons.push(`<a class="post-button" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(title)}</a>`);
    return "";
  });
  const html = formatText(body.trim()).replace(/\{\{([^{}<>]{1,40})\}\}/g, '<button type="button" class="bot-button">$1</button>');
  return html + buttons.join("");
}

function formatText(value = "") {
  // **жирный**, __курсив__, ~~зачёркнутый~~, ||спойлер||
  return linkifyPlain(value).split(/(<a [\s\S]*?<\/a>)/).map((part, i) => (i % 2 ? part : part
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/__([^_]+)__/g, "<i>$1</i>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>"))).join("")
    .replace(/\|\|([\s\S]+?)\|\|/g, '<span class="spoiler">$1</span>');
}

function linkifyPlain(value = "") {
  const text = String(value);
  const links = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  let html = "";
  let cursor = 0;
  for (const match of text.matchAll(links)) {
    const raw = match[0];
    let url = raw;
    let trailing = "";
    while (/[.,!?;:]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    while ((url.endsWith(")") && (url.match(/\)/g) || []).length > (url.match(/\(/g) || []).length)
      || (url.endsWith("]") && (url.match(/\]/g) || []).length > (url.match(/\[/g) || []).length)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    const href = /^www\./i.test(url) ? `https://${url}` : url;
    let validURL = false;
    try {
      const parsed = new URL(href);
      validURL = (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
    } catch {
      validURL = false;
    }
    html += escapeHTML(text.slice(cursor, match.index));
    html += validURL
      ? `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(url)}</a>${escapeHTML(trailing)}`
      : escapeHTML(raw);
    cursor = match.index + raw.length;
  }
  return `${html}${escapeHTML(text.slice(cursor))}`.replace(/\n/g, "<br>");
}

function timeLabel(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : timestamp instanceof Date ? timestamp : null;
  if (!date) return "";
  return new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function dateDividerLabel(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : timestamp instanceof Date ? timestamp : new Date();
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Сегодня";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Вчера";
  return new Intl.DateTimeFormat("ru-RU", { month: "long", day: "numeric" }).format(date);
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.classList.toggle("is-loading", busy);
  if (label) button.querySelector("span:first-child").textContent = label;
}

function validateNickname(nickname) {
  return /^(?=.{3,24}$)(?!.*\.\.)[a-z0-9_][a-z0-9._]*[a-z0-9_]$/.test(nickname);
}

async function reserveNickname(nickname, uid) {
  const claimRef = doc(db, "usernameClaims", nickname);
  await runTransaction(db, async (transaction) => {
    const claim = await transaction.get(claimRef);
    if (claim.exists() && claim.data().uid !== uid) {
      throw new Error("Этот ник уже занят. Выберите другой.");
    }
    if (!claim.exists()) transaction.set(claimRef, { uid });
  });
}

async function writeUserProfile(user, { name, nickname } = {}) {
  let userRef = doc(db, "users", user.uid);
  let directoryRef = doc(db, "userDirectory", user.uid);
  const stored = await getDoc(userRef);
  let profile = stored.exists() ? stored.data() : null;
  if (!profile) {
    const display = name || user.displayName || "Пользователь Azerta";
    let handle = nickname ? normalizeNickname(nickname) : "";
    if (!handle) {
      const base = (display.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 18) || "friend").replace(/^[._]+|[._]+$/g, "");
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const suffix = `${Math.floor(1000 + Math.random() * 9000)}`;
        const candidate = `${base || "friend"}${suffix}`;
        try {
          await reserveNickname(candidate, user.uid);
          handle = candidate;
          break;
        } catch (error) {
          if (attempt === 29) throw error;
        }
      }
    } else {
      await reserveNickname(handle, user.uid);
    }
    profile = {
      uid: user.uid,
      name: display,
      nickname: handle,
      email: user.email || "",
      photoURL: user.photoURL || "",
      videoBannerId: "",
      videoBannerChunkCount: 0,
      videoBannerMimeType: "",
      videoBannerReady: false,
      isOnline: true,
      lastActive: serverTimestamp()
    };
    await setDoc(userRef, profile);
  } else {
    profile = {
      ...profile,
      name: name || profile.name || user.displayName || "Пользователь Azerta",
      nickname: profile.nickname || nickname || "",
      email: user.email || profile.email || "",
      photoURL: profile.photoURL?.startsWith("data:image/") ? profile.photoURL : user.photoURL || profile.photoURL || "",
      videoBannerId: profile.videoBannerId || "",
      videoBannerChunkCount: Number(profile.videoBannerChunkCount || 0),
      videoBannerMimeType: profile.videoBannerMimeType || "",
      videoBannerReady: Boolean(profile.videoBannerReady),
      isOnline: true,
      lastActive: serverTimestamp()
    };
    await updateDoc(userRef, {
      name: profile.name,
      nickname: profile.nickname,
      email: profile.email,
      photoURL: profile.photoURL,
      videoBannerId: profile.videoBannerId,
      videoBannerChunkCount: profile.videoBannerChunkCount,
      videoBannerMimeType: profile.videoBannerMimeType,
      videoBannerReady: profile.videoBannerReady,
      avatarPath: deleteField(),
      isOnline: true,
      lastActive: serverTimestamp()
    });
  }
  const directoryProfile = {
    uid: user.uid,
    name: profile.name,
    nickname: profile.nickname,
    nicknameLower: normalizeNickname(profile.nickname || ""),
    photoURL: profile.photoURL,
    videoBannerId: profile.videoBannerId || "",
    videoBannerChunkCount: Number(profile.videoBannerChunkCount || 0),
    videoBannerMimeType: profile.videoBannerMimeType || "",
    videoBannerReady: Boolean(profile.videoBannerReady),
    isOnline: true,
    lastActive: serverTimestamp()
  };
  await setDoc(directoryRef, directoryProfile, { merge: true });
  currentProfile = { ...profile, email: user.email || profile.email || "" };
  directoryCache.set(user.uid, { ...directoryProfile, lastActive: profile.lastActive });
  return currentProfile;
}

async function ensureStarsWallet() {
  const walletRef = doc(db, "starWallets", currentUser.uid);
  let walletData;
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(walletRef);
    if (snapshot.exists()) {
      walletData = snapshot.data();
      return;
    }
    walletData = {
      uid: currentUser.uid,
      balance: 0,
      premium: false,
      dailyClaimAt: null,
      profileRewardClaimed: false,
      chatRewardClaimed: false,
      lastOperationId: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    transaction.set(walletRef, walletData);
  });
  starsWallet = walletData;
  premiumWalletCache.set(currentUser.uid, starsWallet.premium === true);
  document.body.classList.toggle("premium-active", starsWallet.premium === true);
}

function listenForStars() {
  starsWalletUnsubscribe?.();
  receivedGiftsUnsubscribe?.();
  soldGiftsUnsubscribe?.();
  starsWalletUnsubscribe = onSnapshot(doc(db, "starWallets", currentUser.uid), (snapshot) => {
    if (!snapshot.exists()) return;
    starsWallet = snapshot.data();
    premiumWalletCache.set(currentUser.uid, starsWallet.premium === true);
    document.body.classList.toggle("premium-active", starsWallet.premium === true);
    setVerifiedName($("#myNickname"), `@${currentProfile.nickname}`, currentUser.uid);
    setVerifiedName($("#mobileSettingsNickname"), `● В сети · @${currentProfile.nickname}`, currentUser.uid);
    renderStarsDialog();
  }, (error) => {
    console.error("Не удалось следить за балансом звёзд.", error);
    showToast(`Не удалось загрузить звёзды: ${friendlyAuthError(error)}`, "error");
  });
  receivedGiftsUnsubscribe = onSnapshot(
    query(collection(db, "starGifts"), where("recipientId", "==", currentUser.uid)),
    (snapshot) => {
      receivedGiftDocs = snapshot.docs.map((giftDoc) => ({ id: giftDoc.id, ...giftDoc.data() }));
      renderReceivedGifts();
    },
    (error) => {
      console.error("Не удалось загрузить полученные подарки.", error);
      showToast(`Не удалось загрузить подарки: ${friendlyAuthError(error)}`, "error");
    }
  );
  soldGiftsUnsubscribe = onSnapshot(
    query(collection(db, "starGiftSales"), where("sellerId", "==", currentUser.uid)),
    (snapshot) => {
      soldGiftIds = new Set(snapshot.docs.map((saleDoc) => saleDoc.id));
      renderReceivedGifts();
    },
    (error) => {
      console.error("Не удалось загрузить проданные подарки.", error);
      showToast(`Не удалось обновить статусы подарков: ${friendlyAuthError(error)}`, "error");
    }
  );
}

function eligibleFirstChat() {
  return chatListData.find((chat) => !["group", "bot", "customBot"].includes(chat.type)
    && Array.isArray(chat.participants)
    && chat.participants.length === 2
    && typeof chat.lastMessagesByUid?.[currentUser?.uid] === "string"
    && chat.lastMessagesByUid[currentUser.uid].length > 0);
}

function taskCanBeClaimed(task) {
  if (!starsWallet) return false;
  if (task.id === "daily_checkin") {
    const lastClaim = starsWallet.dailyClaimAt?.toDate?.().getTime?.() || 0;
    return Date.now() - lastClaim >= DAILY_REWARD_COOLDOWN_MS;
  }
  if (task.id === "profile_photo") return !starsWallet.profileRewardClaimed && Boolean(currentProfile?.photoURL);
  if (task.id === "first_chat") return !starsWallet.chatRewardClaimed && Boolean(eligibleFirstChat());
  return false;
}

function taskAlreadyClaimed(task) {
  if (task.id === "profile_photo") return starsWallet?.profileRewardClaimed === true;
  if (task.id === "first_chat") return starsWallet?.chatRewardClaimed === true;
  return false;
}

function renderStarTasks() {
  const target = $("#starTasksList");
  if (!target || !starsWallet) return;
  target.innerHTML = STAR_TASKS.map((task) => {
    const completed = taskAlreadyClaimed(task);
    const canClaim = taskCanBeClaimed(task);
    const dailyLastClaim = starsWallet.dailyClaimAt?.toDate?.().getTime?.() || 0;
    const waiting = task.id === "daily_checkin" && !canClaim;
    const status = completed ? "Выполнено" : canClaim ? "Можно забрать" : waiting ? "Вернитесь позже" : "Осталось выполнить";
    const disabled = !canClaim;
    return `<article class="star-task-card${completed ? " completed" : ""}">
      <span class="star-task-icon">${task.id === "daily_checkin" ? "☀" : task.id === "profile_photo" ? "▣" : "✉"}</span>
      <span class="star-task-copy"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(task.description)}</small><small class="star-task-status">${escapeHTML(status)}${waiting && dailyLastClaim ? ` · ${Math.max(1, Math.ceil((DAILY_REWARD_COOLDOWN_MS - (Date.now() - dailyLastClaim)) / 3600000))} ч` : ""}</small></span>
      <button type="button" class="star-task-claim" data-claim-star-task="${escapeHTML(task.id)}"${disabled ? " disabled" : ""}>${completed ? "✓" : `Забрать · ${task.amount} ⭐`}</button>
    </article>`;
  }).join("");
}

function renderStarGiftCatalog() {
  const target = $("#starGiftCatalog");
  if (!target) return;
  const recipient = giftRecipient();
  $("#giftRecipientLabel").textContent = recipient
    ? `Для ${recipient.name || "собеседника"}`
    : "Откройте личный чат, чтобы выбрать получателя";
  target.innerHTML = STAR_GIFTS.map((gift) => `<article class="star-gift-card">
    <span class="star-gift-emoji" aria-hidden="true">${gift.art || gift.emoji}</span>
    <strong>${escapeHTML(gift.name)}</strong>
    <small>⭐ ${gift.price}</small>
    <button type="button" data-send-star-gift="${escapeHTML(gift.id)}"${recipient ? "" : " disabled"}>Подарить</button>
${gift.id === "premium_gift" ? "" : `<button type="button" data-buy-self="${escapeHTML(gift.id)}">Купить себе</button>`}
  </article>`).join("");
}

function giftRecipient() {
  if (!activeChat || activeChannel || ["group", "bot", "customBot"].includes(activeChatData?.type)) return null;
  const recipientId = activeChatData?.participants?.find((uid) => uid !== currentUser?.uid);
  if (!recipientId) return null;
  return { uid: recipientId, name: $("#chatHeaderName").textContent || activeChatData?.title || directoryCache.get(recipientId)?.name };
}

function renderReceivedGifts() {
  const target = $("#receivedGiftsList");
  if (!target) return;
  const sorted = [...receivedGiftDocs].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  if (!sorted.length) {
    target.innerHTML = '<span class="setting-note">Пока подарков нет.</span>';
    return;
  }
  target.innerHTML = sorted.map((gift) => {
    const item = STAR_GIFTS.find((candidate) => candidate.id === gift.itemId);
    if (!item) return "";
    const sold = soldGiftIds.has(gift.id);
    const resaleValue = Math.floor(item.price / 2);
    return `<article class="received-gift-row">
      <span class="received-gift-emoji">${item.art || item.emoji}</span>
      <div><strong>${escapeHTML(item.name)}</strong><small>От ${escapeHTML(gift.senderName || "пользователя Azerta")} · цена ⭐ ${item.price}</small></div>
      ${sold
        ? '<span class="gift-sold-label">Продано</span>'
        : `<button type="button" class="gift-sell-button" data-sell-star-gift="${escapeHTML(gift.id)}" aria-label="Продать ${escapeHTML(item.name)} за ${resaleValue} звёзд">Продать · +${resaleValue} ⭐</button>`}
    </article>`;
  }).join("");
}

async function sellStarGift(giftId) {
  const gift = receivedGiftDocs.find((item) => item.id === giftId);
  const item = STAR_GIFTS.find((candidate) => candidate.id === gift?.itemId);
  if (!gift || !item || !currentUser || soldGiftIds.has(giftId)) {
    showStarsError("Этот подарок уже продан или недоступен.");
    return;
  }
  const resaleValue = Math.floor(item.price / 2);
  if (resaleValue < 1) {
    showStarsError("Стоимость этого подарка слишком мала для продажи.");
    return;
  }
  const walletRef = doc(db, "starWallets", currentUser.uid);
  const giftRef = doc(db, "starGifts", giftId);
  const saleRef = doc(db, "starGiftSales", giftId);
  const operationRef = doc(collection(db, "starOperations"));
  try {
    await runTransaction(db, async (transaction) => {
      const [walletSnapshot, giftSnapshot, saleSnapshot] = await Promise.all([
        transaction.get(walletRef),
        transaction.get(giftRef),
        transaction.get(saleRef)
      ]);
      if (!walletSnapshot.exists() || !giftSnapshot.exists()) {
        throw new Error("Не удалось загрузить баланс или подарок.");
      }
      if (saleSnapshot.exists()) throw new Error("Этот подарок уже продан.");
      const savedGift = giftSnapshot.data();
      if (savedGift.recipientId !== currentUser.uid || savedGift.itemId !== item.id) {
        throw new Error("Этот подарок вам не принадлежит.");
      }
      const wallet = walletSnapshot.data();
      const sale = {
        sellerId: currentUser.uid,
        giftId,
        itemId: item.id,
        amount: resaleValue,
        operationId: operationRef.id,
        createdAt: serverTimestamp()
      };
      transaction.set(operationRef, {
        senderId: currentUser.uid,
        type: "gift_sale",
        giftId,
        itemId: item.id,
        amount: resaleValue,
        createdAt: serverTimestamp()
      });
      transaction.set(saleRef, sale);
      transaction.update(walletRef, {
        balance: hasInfiniteStars() ? wallet.balance : wallet.balance + resaleValue,
        lastOperationId: operationRef.id,
        updatedAt: serverTimestamp()
      });
    });
    showToast(`Подарок продан: +${resaleValue} ⭐.`);
  } catch (error) {
    console.error("Не удалось продать подарок.", error);
    showStarsError(`Не удалось продать подарок: ${error.message || friendlyAuthError(error)}`);
  }
}

function renderStarsDialog() {
  if (!starsWallet) return;
  const unlimited = hasInfiniteStars();
  $("#starsBalance").textContent = unlimited ? "∞" : String(starsWallet.balance || 0);
  $("#infiniteStarsLabel").classList.toggle("hidden", !unlimited);
  $("#buyPremiumButton").classList.toggle("hidden", starsWallet.premium === true);
  $("#premiumOwnedLabel").classList.toggle("hidden", starsWallet.premium !== true);
  $("#premiumCard").classList.toggle("premium-owned", starsWallet.premium === true);
  renderStarTasks();
  renderStarGiftCatalog();
  renderReceivedGifts();
}

function openStarsDialog() {
  $("#starsError").classList.add("hidden");
  renderStarsDialog();
  starsDialog.classList.remove("hidden");
}

function showStarsError(message) {
  const element = $("#starsError");
  element.textContent = message;
  element.classList.remove("hidden");
}

async function claimStarTask(taskId) {
  const task = STAR_TASKS.find((candidate) => candidate.id === taskId);
  if (!task || !currentUser || !starsWallet) return;
  const walletRef = doc(db, "starWallets", currentUser.uid);
  const profileRef = doc(db, "users", currentUser.uid);
  const operationRef = doc(collection(db, "starOperations"));
  const firstChat = task.id === "first_chat" ? eligibleFirstChat() : null;
  try {
    await runTransaction(db, async (transaction) => {
      const walletSnapshot = await transaction.get(walletRef);
      if (!walletSnapshot.exists()) throw new Error("Кошелёк ещё не готов. Закройте окно и попробуйте снова.");
      const wallet = walletSnapshot.data();
      if (task.id === "daily_checkin") {
        const lastClaim = wallet.dailyClaimAt?.toDate?.().getTime?.() || 0;
        if (Date.now() - lastClaim < DAILY_REWARD_COOLDOWN_MS) throw new Error("Ежедневную награду можно забрать раз в 20 часов.");
      }
      if (task.id === "profile_photo") {
        const profileSnapshot = await transaction.get(profileRef);
        if (wallet.profileRewardClaimed) throw new Error("Награда за фото уже получена.");
        if (!profileSnapshot.exists() || !profileSnapshot.data().photoURL) throw new Error("Сначала добавьте фото профиля в настройках.");
      }
      if (task.id === "first_chat") {
        if (wallet.chatRewardClaimed) throw new Error("Награда за первое общение уже получена.");
        if (!firstChat) throw new Error("Сначала начните личный чат с контактом.");
        const chatSnapshot = await transaction.get(doc(db, "chats", firstChat.id));
        if (!chatSnapshot.exists() || !chatSnapshot.data().participants?.includes(currentUser.uid)) {
          throw new Error("Не удалось подтвердить личный чат.");
        }
        const lastMessageId = chatSnapshot.data().lastMessagesByUid?.[currentUser.uid];
        if (!lastMessageId) {
          throw new Error("Отправьте сообщение в личном чате, чтобы выполнить задание.");
        }
        const messageSnapshot = await transaction.get(doc(db, "chats", firstChat.id, "messages", lastMessageId));
        if (!messageSnapshot.exists() || messageSnapshot.data().senderId !== currentUser.uid) {
          throw new Error("Не удалось подтвердить ваше сообщение.");
        }
        firstChat.messageId = lastMessageId;
      }
      const operation = { senderId: currentUser.uid, type: "task", taskId, amount: task.amount, createdAt: serverTimestamp() };
      if (task.id === "first_chat") {
        operation.chatId = firstChat.id;
        operation.messageId = firstChat.messageId;
      }
      const patch = {
        balance: hasInfiniteStars() ? wallet.balance : wallet.balance + task.amount,
        lastOperationId: operationRef.id,
        updatedAt: serverTimestamp()
      };
      if (task.id === "daily_checkin") patch.dailyClaimAt = serverTimestamp();
      if (task.id === "profile_photo") patch.profileRewardClaimed = true;
      if (task.id === "first_chat") patch.chatRewardClaimed = true;
      transaction.set(operationRef, operation);
      transaction.update(walletRef, patch);
    });
    showToast(`Задание выполнено: +${task.amount} ⭐`);
  } catch (error) {
    showStarsError(error.message || friendlyAuthError(error));
  }
}

async function buyAzertaPremium() {
  if (!currentUser || !starsWallet) return;
  const walletRef = doc(db, "starWallets", currentUser.uid);
  const operationRef = doc(collection(db, "starOperations"));
  try {
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(walletRef);
      if (!snapshot.exists()) throw new Error("Кошелёк не найден.");
      const wallet = snapshot.data();
      if (wallet.premium) throw new Error("Azerta Premium уже подключён.");
      if (!hasInfiniteStars() && wallet.balance < PREMIUM_PRICE) throw new Error(`Для покупки нужно ${PREMIUM_PRICE} ⭐.`);
      transaction.set(operationRef, { senderId: currentUser.uid, type: "premium", amount: PREMIUM_PRICE, createdAt: serverTimestamp() });
      transaction.update(walletRef, {
        balance: hasInfiniteStars() ? wallet.balance : wallet.balance - PREMIUM_PRICE,
        premium: true,
        lastOperationId: operationRef.id,
        updatedAt: serverTimestamp()
      });
    });
    showToast("Azerta Premium подключён!");
  } catch (error) {
    showStarsError(error.message || friendlyAuthError(error));
  }
}

async function sendStarGift(itemId) {
  const item = STAR_GIFTS.find((gift) => gift.id === itemId);
  const recipient = giftRecipient();
  if (!item || !recipient || !currentUser || !starsWallet) {
    showStarsError("Подарки можно отправлять только в личном чате.");
    return;
  }
  const walletRef = doc(db, "starWallets", currentUser.uid);
  const chatRef = doc(db, "chats", activeChat);
  const operationRef = doc(collection(db, "starOperations"));
  const giftRef = doc(db, "starGifts", operationRef.id);
  const messageRef = doc(collection(db, "chats", activeChat, "messages"));
  try {
    await runTransaction(db, async (transaction) => {
      const [walletSnapshot, chatSnapshot] = await Promise.all([
        transaction.get(walletRef),
        transaction.get(chatRef)
      ]);
      if (!walletSnapshot.exists() || !chatSnapshot.exists()) throw new Error("Не удалось загрузить кошелёк или чат.");
      const wallet = walletSnapshot.data();
      const chat = chatSnapshot.data();
      if (!chat.participants?.includes(currentUser.uid) || !chat.participants.includes(recipient.uid) || chat.participants.length !== 2) {
        throw new Error("Получатель больше не состоит в этом личном чате.");
      }
      if (!hasInfiniteStars() && wallet.balance < item.price) throw new Error(`Не хватает звёзд. Нужно ${item.price} ⭐.`);
      const text = `Подарок: ${item.name} ${item.emoji}`;
      const message = {
        senderId: currentUser.uid,
        senderName: currentProfile.name,
        text,
        imageURL: "",
        mediaURL: "",
        mediaType: "",
        messageKind: "gift",
        giftOperationId: operationRef.id,
        giftItemId: item.id,
        circleTheme: "",
        imageChunkCount: 0,
        imageMimeType: "",
        mediaChunkCount: 0,
        mediaMimeType: "",
        duration: 0,
        mediaReady: true,
        createdAt: serverTimestamp(),
        readBy: [currentUser.uid],
        hiddenFor: [],
        deleted: false
      };
      transaction.set(operationRef, {
        senderId: currentUser.uid,
        recipientId: recipient.uid,
        chatId: activeChat,
        type: "gift",
        itemId: item.id,
        messageId: messageRef.id,
        amount: item.price,
        createdAt: serverTimestamp()
      });
      transaction.set(giftRef, {
        senderId: currentUser.uid,
        recipientId: recipient.uid,
        chatId: activeChat,
        operationId: operationRef.id,
        itemId: item.id,
        amount: item.price,
        senderName: currentProfile.name,
        createdAt: serverTimestamp()
      });
      transaction.set(messageRef, message);
      transaction.update(walletRef, {
        balance: hasInfiniteStars() ? wallet.balance : wallet.balance - item.price,
        lastOperationId: operationRef.id,
        updatedAt: serverTimestamp()
      });
      transaction.update(chatRef, {
        lastMessage: { text, senderId: currentUser.uid, senderName: currentProfile.name, mediaType: "", messageKind: "gift" },
        lastMessageId: messageRef.id,
        lastSenderId: currentUser.uid,
        updatedAt: serverTimestamp(),
        [`unread.${currentUser.uid}`]: 0,
        [`unread.${recipient.uid}`]: increment(1),
        [`lastMessagesByUid.${currentUser.uid}`]: messageRef.id
      });
    });
    starsDialog.classList.add("hidden");
    showToast(`Подарок «${item.name}» отправлен!`);
  } catch (error) {
    showStarsError(error.message || friendlyAuthError(error));
  }
}

async function submitAuth(event) {
  event.preventDefault();
  clearAuthError();
  const nickname = normalizeNickname(nicknameInput.value);
  const password = passwordInput.value;
  if (!validateNickname(nickname)) {
    showAuthError("Ник должен содержать от 3 до 24 символов: латинские буквы, цифры, точки или подчёркивания.");
    return;
  }
  if (password.length < 6) {
    showAuthError("Пароль должен содержать не менее 6 символов.");
    return;
  }
  setBusy(authSubmit, true, authMode === "signup" ? "Регистрация..." : "Входим...");
  try {
    if (authMode === "signup") {
      const name = displayNameInput.value.trim();
      if (!name) throw new Error("Укажите ваше имя.");
      const credential = await createUserWithEmailAndPassword(auth, nicknameEmail(nickname), password);
      try {
        await updateProfile(credential.user, { displayName: name });
        await writeUserProfile(credential.user, { name, nickname });
      } catch (error) {
        await deleteUser(credential.user);
        throw error;
      }
    } else {
      await signInWithEmailAndPassword(auth, nicknameEmail(nickname), password);
    }
    authForm.reset();
  } catch (error) {
    showAuthError(friendlyAuthError(error));
  } finally {
    setBusy(authSubmit, false, authMode === "signup" ? "Зарегистрироваться" : "Войти");
  }
}

async function signInGoogle() {
  clearAuthError();
  const button = $("#googleSignIn");
  button.disabled = true;
  try {
    const credential = await signInWithPopup(auth, new GoogleAuthProvider());
    await writeUserProfile(credential.user);
  } catch (error) {
    showAuthError(friendlyAuthError(error));
  } finally {
    button.disabled = false;
  }
}

async function ensureSignedInProfile(user) {
  currentUser = user;
  await writeUserProfile(user);
  await ensureStarsWallet();
  listenForStars();
  applyAccent(currentProfile.appearance?.accent || localStorage.getItem("azerta-accent") || DEFAULT_ACCENT);
  applyCircleTheme(currentProfile.appearance?.circleTheme || "bunny");
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  $("#myName").textContent = currentProfile.name;
  $("#myNickname").textContent = `@${currentProfile.nickname}`;
  $("#myAvatar").innerHTML = avatarMarkup(currentProfile);
  $("#settingsAvatarPreview").innerHTML = avatarMarkup(currentProfile);
  $("#mobileSettingsAvatar").innerHTML = avatarMarkup(currentProfile);
  $("#mobileSettingsName").textContent = currentProfile.name;
  setVerifiedName($("#myNickname"), `@${currentProfile.nickname}`, currentUser.uid);
  setVerifiedName($("#mobileSettingsNickname"), `● В сети · @${currentProfile.nickname}`, currentUser.uid);
  $("#verifiedSettingsSection").classList.toggle("hidden", !canManageVerifiedAccounts());
  updateSettingsVideoBanner(currentProfile).catch((error) => console.warn("Не удалось загрузить видео-баннер профиля.", error));
  setMobileTab("chats");
  listenForChats();
  listenForCalls();
  listenForChannels();
  listenForStories();
  listenForVerifiedUsers();
  listenForRoleBadges();
  ensureUpdatesChannel().catch((error) => {
    console.error("Не удалось подготовить канал обновлений.", error);
    showToast(`Канал обновлений недоступен: ${friendlyAuthError(error)}`, "error");
  });
}

function stopChatListeners() {
  chatUnsubscribe?.();
  messagesUnsubscribe?.();
  typingUnsubscribe?.();
  peerProfileUnsubscribe?.();
  peerStarsUnsubscribe?.();
  mediaObserver?.disconnect();
  mediaObserver = null;
  for (const cachedMedia of mediaObjectUrlCache.values()) {
    Promise.resolve(cachedMedia).then((url) => URL.revokeObjectURL(url), () => {});
  }
  mediaObjectUrlCache.clear();
  clearChatVideoBanner();
  chatUnsubscribe = null;
  messagesUnsubscribe = null;
  typingUnsubscribe = null;
  peerProfileUnsubscribe = null;
  peerStarsUnsubscribe = null;
  activePeerUid = null;
  activeChannel = false;
  activeChannelId = "";
  activeChannelData = null;
}

function stopAppListeners() {
  stopChatListeners();
  starsWalletUnsubscribe?.();
  receivedGiftsUnsubscribe?.();
  soldGiftsUnsubscribe?.();
  chatListUnsubscribe?.();
  callListUnsubscribe?.();
  channelListUnsubscribe?.();
  storyUnsubscribe?.();
  verifiedUsersUnsubscribe?.();
  roleBadgesUnsubscribe?.();
  clearTimeout(storiesExpiryTimer);
  chatListUnsubscribe = null;
  callListUnsubscribe = null;
  channelListUnsubscribe = null;
  storyUnsubscribe = null;
  verifiedUsersUnsubscribe = null;
  roleBadgesUnsubscribe = null;
  starsWalletUnsubscribe = null;
  receivedGiftsUnsubscribe = null;
  soldGiftsUnsubscribe = null;
  starsWallet = null;
  roleBadges = new Map();
  receivedGiftDocs = [];
  soldGiftIds.clear();
  premiumWalletCache.clear();
  document.body.classList.remove("premium-active");
  verifiedUsers.clear();
  renderedMessageDocs = [];
  notificationLastMessageIds.clear();
  notificationsPrimed = false;
}

function listenForChats() {
  chatListUnsubscribe?.();
  notificationLastMessageIds.clear();
  notificationsPrimed = false;
  const chatsQuery = query(collection(db, "chats"), where("participants", "array-contains", currentUser.uid));
  chatListUnsubscribe = onSnapshot(chatsQuery, async (snapshot) => {
    chatListData = snapshot.docs.map((chatDoc) => ({ id: chatDoc.id, ...chatDoc.data() }));
    for (const chatDoc of snapshot.docs) {
      const chat = { id: chatDoc.id, ...chatDoc.data() };
      const previousMessageId = notificationLastMessageIds.get(chat.id);
      const lastMessageId = chat.lastMessageId || "";
      if (notificationsPrimed && previousMessageId && lastMessageId
        && previousMessageId !== lastMessageId
        && (chat.lastSenderId || chat.lastMessage?.senderId) !== currentUser.uid) {
        notifyIncomingChatMessage(chat);
      }
      notificationLastMessageIds.set(chat.id, lastMessageId);
    }
    if (!snapshot.metadata.fromCache) notificationsPrimed = true;
    chatListData.sort((a, b) => timestampMillis(b.updatedAt) - timestampMillis(a.updatedAt));
    renderStarTasks();
    $("#chatCount").textContent = String(chatListData.length);
    $("#emptyChats").classList.add("hidden");
    await renderChatList();
  }, (error) => showToast(`Не удалось загрузить чаты: ${friendlyAuthError(error)}`, "error"));
}

async function ensureUpdatesChannel() {
  const channelRef = doc(db, "channels", UPDATES_CHANNEL_ID);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(channelRef);
    if (!snapshot.exists()) {
      transaction.set(channelRef, {
        title: "Обновления Azerta",
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null
      });
    }
  });
  const snapshot = await getDoc(channelRef);
  if (snapshot.exists()) updatesChannelData = { id: snapshot.id, ...snapshot.data() };
  await renderChatList();
}

function listenForChannels() {
  channelListUnsubscribe?.();
  channelListUnsubscribe = onSnapshot(collection(db, "channels"), (snapshot) => {
    channelListLoaded = true;
    channelListError = null;
    channelListData = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((channel) => channel.id !== UPDATES_CHANNEL_ID)
      .sort((a, b) => timestampMillis(b.updatedAt) - timestampMillis(a.updatedAt));
    renderChannelDirectory();
    renderChatList();
  }, (error) => {
    channelListLoaded = true;
    channelListError = error;
    renderChannelDirectory(error);
    showToast(`Не удалось загрузить каналы: ${friendlyAuthError(error)}`, "error");
  });
}

function listenForStories() {
  storyUnsubscribe?.();
  const activeStoriesQuery = query(collection(db, "stories"), where("expiresAt", ">", Timestamp.now()));
  storyUnsubscribe = onSnapshot(activeStoriesQuery, (snapshot) => {
    clearTimeout(storiesExpiryTimer);
    const now = Date.now();
    storiesData = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((story) => timestampMillis(story.expiresAt) > now)
      .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
    renderStories();
    const nextExpiry = storiesData.reduce((nearest, story) => Math.min(nearest, timestampMillis(story.expiresAt)), Infinity);
    if (Number.isFinite(nextExpiry)) {
      storiesExpiryTimer = setTimeout(() => {
        storiesData = storiesData.filter((story) => timestampMillis(story.expiresAt) > Date.now());
        renderStories();
      }, Math.max(0, nextExpiry - Date.now() + 100));
    }
  }, (error) => showToast(`Не удалось загрузить истории: ${friendlyAuthError(error)}`, "error"));
}

function renderStories() {
  const ownStory = storiesData.find((story) => story.ownerUid === currentUser.uid);
  const others = storiesData.filter((story) => story.ownerUid !== currentUser.uid);
  const button = (story, own = false) => `<button class="story-chip${own ? ` own-story${story ? " has-own-story" : ""}` : ""}" type="button" ${story ? `data-story-id="${escapeHTML(story.id)}"` : 'data-create-story'}>
    <span class="story-ring"><span class="avatar">${story?.authorPhoto ? `<img class="avatar-photo" src="${escapeHTML(story.authorPhoto)}" alt="">` : escapeHTML(initials(story?.authorName || currentProfile?.name || "Я"))}</span></span>
    <small>${own ? (story ? `Моя история${verifiedBadgeMarkup(story.ownerUid)}` : "Добавить") : `${escapeHTML(story.authorName || "История")}${verifiedBadgeMarkup(story.ownerUid)}`}</small>
  </button>`;
  $("#storiesStrip").innerHTML = button(ownStory, true) + others.map((story) => button(story)).join("");
  $("#storiesStrip").querySelector("[data-create-story]")?.addEventListener("click", openStoryDialog);
  $("#storiesStrip").querySelectorAll("[data-story-id]").forEach((item) => item.addEventListener("click", () => showStory(item.dataset.storyId)));
}

function openStoryDialog() {
  $("#storyError").classList.add("hidden");
  $("#storyTextInput").value = "";
  $("#storyVideoInput").value = "";
  $("#storyDialog").classList.remove("hidden");
  $("#storyTextInput").focus();
}

async function publishStory(event) {
  event.preventDefault();
  const text = $("#storyTextInput").value.trim();
  if (!text) return;
  const button = $("#storyForm button[type='submit']");
  button.disabled = true;
  try {
    const file = $("#storyVideoInput").files[0];
    if (file && (!file.type.startsWith("video/") || file.size > 8e6)) throw new Error("Фото должно быть не больше 8 МБ.");
    const ref = doc(collection(db, "stories"));
    ref.data = {
      videoChunkCount: file ? Math.ceil(file.size / FIRESTORE_MEDIA_CHUNK_SIZE) : 0,
      videoType: file?.type || "",
      ownerUid: currentUser.uid,
      authorName: currentProfile.name,
      authorPhoto: currentProfile.photoURL || "",
      text,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000)
    };
    if (file) await attachVideo(ref, file, encodeMediaChunks);
    else await setDoc(ref, ref.data);
    $("#storyDialog").classList.add("hidden");
    showToast("История опубликована на 24 часа.");
  } catch (error) {
    $("#storyError").textContent = friendlyAuthError(error);
    $("#storyError").classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

function showStory(storyId) {
  const story = storiesData.find((item) => item.id === storyId);
  if (!story) return;
  $("#storyViewerAuthor").textContent = story.authorName || "Пользователь Azerta";
  $("#storyViewerText").textContent = story.text;
  $("#storyViewerTime").textContent = `История исчезнет ${new Date(timestampMillis(story.expiresAt)).toLocaleString("ru-RU")}`;
  $("#storyViewer").classList.remove("hidden");
  playStory(story, loadChunkedAsset).catch((e) => showToast(e.message, "error"));
  window.azertaStory?.(story).catch(console.warn);
}

function timestampMillis(timestamp) {
  return timestamp?.toMillis ? timestamp.toMillis() : timestamp?.seconds ? timestamp.seconds * 1000 : 0;
}

function notificationsEnabled() {
  return typeof window.Notification !== "undefined"
    && Notification.permission === "granted"
    && localStorage.getItem(NOTIFICATIONS_ENABLED_KEY) === "true";
}

function updateNotificationsSettings() {
  const button = $("#enableNotificationsButton");
  const status = $("#notificationsStatus");
  if (!("Notification" in window)) {
    status.textContent = "Этот браузер не поддерживает уведомления";
    button.textContent = "Уведомления недоступны";
    button.disabled = true;
    return;
  }
  button.disabled = false;
  if (Notification.permission === "denied") {
    status.textContent = "Запрещены в настройках браузера";
    button.textContent = "Разрешите в настройках браузера";
    button.disabled = true;
  } else if (notificationsEnabled()) {
    status.textContent = "Включены на этом устройстве";
    button.textContent = "Выключить уведомления";
  } else {
    status.textContent = "Выключены";
    button.textContent = "Включить уведомления";
  }
}

async function toggleBrowserNotifications() {
  if (!("Notification" in window)) {
    showToast("Этот браузер не поддерживает уведомления.", "error");
    updateNotificationsSettings();
    return;
  }
  if (notificationsEnabled()) {
    localStorage.removeItem(NOTIFICATIONS_ENABLED_KEY);
    updateNotificationsSettings();
    showToast("Уведомления выключены на этом устройстве.");
    return;
  }
  if (!window.isSecureContext) {
    showToast("Для уведомлений откройте Azerta через HTTPS или localhost.", "error");
    return;
  }
  try {
    const permission = Notification.permission === "default"
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== "granted") {
      showToast(permission === "denied"
        ? "Разрешите уведомления для Azerta в настройках браузера."
        : "Разрешение на уведомления не выдано.", "error");
      updateNotificationsSettings();
      return;
    }
    localStorage.setItem(NOTIFICATIONS_ENABLED_KEY, "true");
    updateNotificationsSettings();
    showToast("Уведомления о новых сообщениях включены.");
  } catch (error) {
    console.error("Не удалось включить уведомления браузера.", error);
    showToast(`Не удалось включить уведомления: ${friendlyAuthError(error)}`, "error");
  }
}

async function notifyIncomingChatMessage(chat) {
  if (!notificationsEnabled() || document.visibilityState !== "hidden") return;
  const senderId = chat.lastSenderId || chat.lastMessage?.senderId;
  if (!senderId || senderId === currentUser.uid) return;
  const peerUid = chat.participants?.find((uid) => uid !== currentUser.uid);
  const isGroup = chat.type === "group";
  if (!peerUid && !isGroup) return;
  try {
    const person = isGroup ? null : await getDirectoryUser(peerUid);
    if (!notificationsEnabled() || document.visibilityState !== "hidden") return;
    const title = isGroup
      ? `${chat.title || "Группа"} · ${chat.lastMessage?.senderName || "Новое сообщение"}`
      : chat.displayNames?.[currentUser.uid] || person?.name || "Новое сообщение";
    const lastMessage = chat.lastMessage || {};
    const body = lastMessage.text
      || (lastMessage.messageKind === "gift" ? "Отправил(а) вам подарок" : "")
      || (lastMessage.mediaType === "image" ? "Отправил(а) фото" : "")
      || (lastMessage.mediaType === "video" ? "Отправил(а) видео" : "")
      || (lastMessage.mediaType === "audio" ? "Отправил(а) голосовое сообщение" : "")
      || (lastMessage.mediaType === "video-circle" ? "Отправил(а) видеокружок" : "")
      || (lastMessage.mediaType === "file" ? `Отправил(а) файл: ${lastMessage.fileName || "Файл"}` : "")
      || "Новое сообщение";
    const notification = new Notification(title, {
      body: body.slice(0, 180),
      icon: "icon.png",
      tag: `azerta-chat-${chat.id}`
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      if (chat.type === "channel") openChannel(chat.id);
      else openChat(chat.id);
    };
  } catch (error) {
    console.warn("Не удалось показать уведомление о сообщении.", error);
  }
}

async function getDirectoryUser(uid) {
  if (directoryCache.has(uid)) return directoryCache.get(uid);
  const snapshot = await getDoc(doc(db, "userDirectory", uid));
  if (!snapshot.exists()) return { uid, name: "Пользователь Azerta", nickname: "" };
  const user = snapshot.data();
  directoryCache.set(uid, user);
  return user;
}

function listenForPeerPremium(uid) {
  peerStarsUnsubscribe?.();
  peerStarsUnsubscribe = onSnapshot(doc(db, "starWallets", uid), (snapshot) => {
    premiumWalletCache.set(uid, snapshot.exists() && snapshot.data().premium === true);
    renderChatList();
    renderMobileContacts();
    if (activeChat && !activeChannel && renderedMessageDocs.length) renderMessages(renderedMessageDocs);
    if (activeChatData?.participants?.includes(uid)) {
      setVerifiedName($("#chatHeaderName"), activeChatData.displayNames?.[currentUser.uid] || directoryCache.get(uid)?.name, uid);
    }
  }, (error) => {
    console.error("Не удалось следить за статусом Premium собеседника.", error);
    showToast(`Не удалось обновить статус Premium: ${friendlyAuthError(error)}`, "error");
  });
}

function listenForRoleBadges() {
  roleBadgesUnsubscribe?.();
  roleBadgesUnsubscribe = onSnapshot(collection(db, "roleBadges"), (snapshot) => {
    roleBadges = new Map(snapshot.docs.map((item) => [item.id, item.data()]));
    renderChatList();
    renderMobileContacts();
    if (renderedMessageDocs.length) renderMessages(renderedMessageDocs);
  }, (error) => console.warn("Не удалось загрузить значки ролей.", error));
}

function listenForVerifiedUsers() {
  verifiedUsersUnsubscribe?.();
  verifiedUsersUnsubscribe = onSnapshot(collection(db, "verifiedUsers"), (snapshot) => {
    verifiedUsers = new Map(snapshot.docs.map((item) => [item.id, item.data()]));
    $("#verifiedSettingsSection").classList.toggle("hidden", !canManageVerifiedAccounts());
    renderVerifiedAdminList();
    renderChatList();
    if (renderedMessageDocs.length) renderMessages(renderedMessageDocs);
    if (activeChat && !activeChannel && !["group", "bot", "customBot"].includes(activeChatData?.type)) {
      const peerUid = activeChatData?.participants?.find((uid) => uid !== currentUser.uid);
      if (peerUid) setVerifiedName($("#chatHeaderName"), activeChatData.displayNames?.[currentUser.uid] || directoryCache.get(peerUid)?.name, peerUid);
    }
    setVerifiedName($("#myNickname"), `@${currentProfile.nickname}`, currentUser.uid);
    setVerifiedName($("#mobileSettingsNickname"), `● В сети · @${currentProfile.nickname}`, currentUser.uid);
  }, (error) => showToast(`Не удалось загрузить отметки аккаунтов: ${friendlyAuthError(error)}`, "error"));
}

function renderVerifiedAdminList() {
  const list = $("#verifiedUsersList");
  if (!list) return;
  const entries = [...verifiedUsers.values()].sort((a, b) => (a.nickname || "").localeCompare(b.nickname || ""));
  if (!entries.length) {
    list.innerHTML = `<span class="setting-note">Подтверждённых аккаунтов пока нет.</span>`;
    return;
  }
  list.innerHTML = entries.map((entry) => `<div class="verified-user-row">
    <span><strong>${escapeHTML(entry.name || entry.nickname || "Пользователь")}</strong><small>@${escapeHTML(entry.nickname || "")}</small></span>
    <button type="button" data-revoke-verified="${escapeHTML(entry.uid)}">Снять</button>
  </div>`).join("");
  list.querySelectorAll("[data-revoke-verified]").forEach((button) => {
    button.addEventListener("click", () => revokeVerifiedUser(button.dataset.revokeVerified));
  });
}

async function grantVerifiedUser(event) {
  event.preventDefault();
  const error = $("#verifiedAdminError");
  error.textContent = "";
  error.classList.add("hidden");
  if (!canManageVerifiedAccounts()) {
    showToast("Выдавать отметку может только @moroz.", "error");
    return;
  }
  const nickname = normalizeNickname($("#verifiedNicknameInput").value);
  if (!validateNickname(nickname)) {
    error.textContent = "Введите точный ник длиной 3–24 символа.";
    error.classList.remove("hidden");
    return;
  }
  const button = $("#verifiedGrantButton");
  button.disabled = true;
  try {
    const claim = await getDoc(doc(db, "usernameClaims", nickname));
    if (!claim.exists()) throw new Error("Пользователь с таким ником не найден.");
    const uid = claim.data().uid;
    const profileSnapshot = await getDoc(doc(db, "userDirectory", uid));
    if (!profileSnapshot.exists()) throw new Error("Профиль пользователя недоступен.");
    const profile = profileSnapshot.data();
    const badgeRef = doc(db, "verifiedUsers", uid);
    const existing = await getDoc(badgeRef);
    if (existing.exists()) throw new Error("У этого пользователя уже есть галочка.");
    await setDoc(badgeRef, {
      uid,
      nickname: profile.nickname || nickname,
      name: profile.name || "",
      grantedBy: currentUser.uid,
      grantedAt: serverTimestamp()
    });
    $("#verifiedNicknameInput").value = "";
    showToast(`Галочка выдана пользователю @${nickname}.`);
  } catch (reason) {
    error.textContent = reason.code ? friendlyAuthError(reason) : reason.message;
    error.classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

async function revokeVerifiedUser(uid) {
  if (!canManageVerifiedAccounts()) {
    showToast("Снимать отметку может только @moroz.", "error");
    return;
  }
  try {
    await deleteDoc(doc(db, "verifiedUsers", uid));
    showToast("Галочка снята.");
  } catch (error) {
    showToast(`Не удалось снять галочку: ${friendlyAuthError(error)}`, "error");
  }
}

async function renderChatList() {
  const version = ++renderChatsVersion;
  const rows = await Promise.all(chatListData.filter((chat) => !["bot", "support"].includes(chat.type)).map(async (chat) => {
    if (chat.type === "miniApp") {
      return { chat, person: { uid: chat.id, name: chat.title || "Мини-приложение", nickname: "Мини-приложение" } };
    }
    if (chat.type === "channelContact") {
      const channel = chat.channelId === UPDATES_CHANNEL_ID
        ? updatesChannelData
        : channelListData.find((item) => item.id === chat.channelId);
      return {
        chat: {
          ...chat,
          title: channel?.title || chat.title || "Канал",
          lastMessage: channel?.lastMessage || chat.lastMessage,
          updatedAt: channel?.updatedAt || chat.updatedAt
        },
        person: { uid: chat.id, name: channel?.title || chat.title || "Канал", nickname: "Канал" }
      };
    }
    if (chat.type === "customBot") {
      return { chat, person: { uid: chat.botNickname, name: chat.title || "Бот Azerta", nickname: chat.botNickname } };
    }
    if (chat.type === "group") return { chat, person: { uid: chat.id, photoURL: chat.photo || "", name: chat.title || "Группа", nickname: `${chat.participants.length} участника` } };
    const otherId = chat.participants.find((uid) => uid !== currentUser.uid);
    const person = otherId ? await getDirectoryUser(otherId) : { name: "Чат" };
    return { chat, person: { ...person, name: chat.displayNames?.[currentUser.uid] || person.name } };
  }));
  if (version !== renderChatsVersion) return;
  const botChat = chatListData.find((chat) => chat.type === "bot");
  const supportRow = `<button class="chat-row support-chat-row" type="button" data-open-support><span class="avatar chat-avatar support-avatar">?</span><span class="chat-row-copy"><span class="chat-row-top"><strong>Чат поддержки</strong><small>ПОМОЩЬ</small></span><span class="chat-row-bottom"><span>Помощь и ответы на вопросы</span></span></span></button>`;
  const botRow = `<button class="chat-row bot-chat-row${activeChat === botChat?.id ? " selected" : ""}" type="button" data-open-bot><span class="avatar chat-avatar bot-avatar">✦</span><span class="chat-row-copy"><span class="chat-row-top"><strong>Azerta Бот</strong><small>ПОМОЩНИК</small></span><span class="chat-row-bottom"><span>Подсказки и команды</span></span></span></button>`;
  chatListElement.innerHTML = supportRow + botRow + rows.map(({ chat, person }) => {
    const preview = messagePreview(chat.lastMessage);
    const unread = Number(chat.unread?.[currentUser.uid] || 0);
    const selected = activeChat === chat.id
      || (chat.type === "channelContact" && activeChannel && activeChannelId === chat.channelId)
      ? " selected"
      : "";
    const typeClass = chat.type === "group" ? " group-chat-row"
      : chat.type === "customBot" ? " custom-bot-chat-row"
        : ["miniApp", "channelContact"].includes(chat.type) ? ` ${chat.type}-chat-row` : "";
    const contactIcon = chat.type === "miniApp" ? "⌘" : chat.type === "channelContact" ? "▤" : "";
    return `<button class="chat-row${selected}${typeClass}" type="button" data-chat-id="${escapeHTML(chat.id)}">
      <span class="avatar chat-avatar">${chat.type === "customBot" ? `<span class="bot-avatar-mark">🤖</span>` : contactIcon ? `<span class="saved-contact-mark">${contactIcon}</span>` : avatarMarkup(person)}</span>
      <span class="chat-row-copy"><span class="chat-row-top"><strong>${escapeHTML(person.name || "Пользователь Azerta")}${premiumBadgeMarkup(person.uid)}${roleBadgeMarkup(person.uid)}${verifiedBadgeMarkup(person.uid)}</strong><time>${escapeHTML(timeLabel(chat.updatedAt))}</time></span>
      <span class="chat-row-bottom"><span>${escapeHTML(preview)}</span>${unread ? `<i class="unread-badge">${unread > 99 ? "99+" : unread}</i>` : ""}</span></span>
    </button>`;
  }).join("");
  chatListElement.querySelectorAll("[data-chat-id]").forEach((row) => {
    row.addEventListener("click", () => openChat(row.dataset.chatId));
  });
  chatListElement.querySelector("[data-open-bot]").addEventListener("click", openBotChat);
  chatListElement.querySelector("[data-open-support]").addEventListener("click", openSupportChat);
  filterConversationList();
  const unreadTotal = chatListData.reduce((total, chat) => total + Number(chat.unread?.[currentUser.uid] || 0), 0);
  const badge = $("#mobileChatsBadge");
  badge.textContent = unreadTotal > 99 ? "99+" : String(unreadTotal);
  badge.classList.toggle("hidden", unreadTotal === 0);
  renderMobileContacts();
  renderMobileCalls();
}

function filterConversationList() {
  const search = $("#conversationListSearch");
  if (!search) return;
  const queryText = search.value.trim().toLocaleLowerCase("ru");
  const rows = [...chatListElement.querySelectorAll(".chat-row")];
  let visibleCount = 0;
  rows.forEach((row) => {
    const matches = !queryText || row.textContent.toLocaleLowerCase("ru").includes(queryText);
    row.classList.toggle("hidden", !matches);
    if (matches) visibleCount += 1;
  });
  $("#chatCount").textContent = String(visibleCount);
  $("#clearConversationSearch").classList.toggle("hidden", !search.value);
  const noResults = queryText && visibleCount === 0;
  $("#emptyChats").classList.toggle("hidden", visibleCount > 0);
  $("#emptyChats").classList.toggle("search-empty", Boolean(noResults));
  if (noResults) {
    $("#emptyChats").querySelector("strong").textContent = "Ничего не найдено";
    $("#emptyChats").querySelector("span:last-child").textContent = "Попробуйте изменить запрос.";
  } else {
    $("#emptyChats").querySelector("strong").textContent = "Здесь появятся ваши чаты";
    $("#emptyChats").querySelector("span:last-child").textContent = "Нажмите «+», чтобы добавить контакт, создать группу или найти канал.";
  }
}

async function renderMobileContacts() {
  const version = ++mobileContactsRenderVersion;
  const rows = await Promise.all(chatListData.filter((chat) => !["group", "bot", "customBot", "support"].includes(chat.type)).map(async (chat) => {
    if (chat.type === "miniApp") {
      return {
        chat,
        person: { uid: chat.id, name: chat.title || "Мини-приложение", nickname: "" },
        subtitle: "Мини-приложение"
      };
    }
    if (chat.type === "channelContact") {
      const channel = chat.channelId === UPDATES_CHANNEL_ID
        ? updatesChannelData
        : channelListData.find((item) => item.id === chat.channelId);
      return {
        chat,
        person: { uid: chat.id, name: channel?.title || chat.title || "Канал", nickname: "" },
        subtitle: "Канал"
      };
    }
    const otherId = chat.participants.find((uid) => uid !== currentUser.uid);
    const person = otherId ? await getDirectoryUser(otherId) : { name: "Пользователь Azerta" };
    return {
      chat,
      person: { ...person, name: chat.displayNames?.[currentUser.uid] || person.name },
      subtitle: `@${person.nickname || ""}`
    };
  }));
  if (version !== mobileContactsRenderVersion) return;
  mobileContactsList.innerHTML = rows.map(({ chat, person, subtitle }) => {
    const contactIcon = chat.type === "miniApp" ? "⌘" : chat.type === "channelContact" ? "▤" : "";
    return `<button class="mobile-contact-row" type="button" data-contact-chat-id="${escapeHTML(chat.id)}">
    <span class="avatar chat-avatar">${contactIcon ? `<span class="saved-contact-mark">${contactIcon}</span>` : avatarMarkup(person)}</span>
    <span class="mobile-action-copy"><strong>${escapeHTML(person.name || "Пользователь Azerta")}${premiumBadgeMarkup(person.uid)}${roleBadgeMarkup(person.uid)}${verifiedBadgeMarkup(person.uid)}</strong><small>${escapeHTML(subtitle)}</small></span>
    <span class="mobile-setting-chevron">›</span>
  </button>`;
  }).join("");
  mobileContactsList.querySelectorAll("[data-contact-chat-id]").forEach((row) => {
    row.addEventListener("click", () => openChat(row.dataset.contactChatId));
  });
  $("#emptyContacts").classList.toggle("hidden", rows.length > 0);
}

async function renderMobileCalls() {
  const version = ++mobileCallsRenderVersion;
  const calls = [...callHistoryData]
    .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt))
    .slice(0, 40);
  const rows = await Promise.all(calls.map(async (call) => {
    const peerUid = call.participants?.find((uid) => uid !== currentUser.uid);
    if (!peerUid) return null;
    const person = await getDirectoryUser(peerUid);
    const chatId = [...call.participants].sort().join("_");
    const chat = chatListData.find((item) => item.id === chatId);
    const name = chat?.displayNames?.[currentUser.uid] || person.name || person.nickname || "Пользователь Azerta";
    const status = call.status === "ringing" || call.status === "preparing"
      ? (call.calleeId === currentUser.uid ? "Входящий вызов" : "Исходящий вызов")
      : call.status === "declined"
        ? (call.calleeId === currentUser.uid ? "Пропущен" : "Отклонён")
        : call.status === "ended" ? "Завершён" : "Вызов";
    const direction = call.callerId === currentUser.uid ? "↗" : "↙";
    const kind = call.kind === "video" ? "Видеозвонок" : "Аудиозвонок";
    return `<div class="mobile-action-row">
      <button class="mobile-action-main" type="button" data-call-chat-id="${escapeHTML(chatId)}">
        <span class="avatar chat-avatar">${avatarMarkup(person)}</span>
        <span class="mobile-action-copy"><strong>${escapeHTML(name)}${verifiedBadgeMarkup(peerUid)}</strong><small><i class="call-direction">${direction}</i>${escapeHTML(status)} · ${kind}</small></span>
        <time>${escapeHTML(timeLabel(call.createdAt))}</time>
      </button>
      <button class="mobile-row-call" type="button" data-recall-peer="${escapeHTML(peerUid)}" data-recall-kind="${call.kind === "video" ? "video" : "audio"}" aria-label="Перезвонить ${escapeHTML(name)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1.03-.24c1.13.37 2.34.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.23.2 2.44.57 3.57a1 1 0 0 1-.25 1.03l-2.22 2.2Z"/></svg>
      </button>
    </div>`;
  }));
  if (version !== mobileCallsRenderVersion) return;
  mobileCallsList.innerHTML = rows.filter(Boolean).join("");
  $("#emptyCalls").classList.toggle("hidden", mobileCallsList.childElementCount > 0);
  mobileCallsList.querySelectorAll("[data-call-chat-id]").forEach((row) => {
    row.addEventListener("click", () => openChat(row.dataset.callChatId));
  });
  mobileCallsList.querySelectorAll("[data-recall-peer]").forEach((button) => {
    button.addEventListener("click", () => callMobilePeer(button.dataset.recallPeer, button.dataset.recallKind));
  });
}

function setMobileTab(tab) {
  const allowedTabs = ["chats", "calls", "contacts", "settings", "games"];
  if (!allowedTabs.includes(tab)) return;
  appView.dataset.mobileTab = tab;
  document.querySelectorAll(".mobile-nav-item").forEach((button) => {
    const active = button.dataset.mobileTab === tab;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  $("#profileMenu").classList.add("hidden");
  if (tab === "contacts") renderMobileContacts();
  if (tab === "calls") renderMobileCalls();
}

async function callMobilePeer(peerUid, kind) {
  if (callState) {
    showToast("Сначала завершите текущий звонок.", "error");
    return;
  }
  try {
    const chatId = [currentUser.uid, peerUid].sort().join("_");
    let chat = chatListData.find((item) => item.id === chatId);
    if (!chat) {
      const snapshot = await getDoc(doc(db, "chats", chatId));
      if (!snapshot.exists()) {
        showToast("Чат не найден. Добавьте человека на вкладке «Контакты».", "error");
        return;
      }
      chat = { id: snapshot.id, ...snapshot.data() };
      chatListData.push(chat);
    }
    await openChat(chatId);
    if (activeChat === chatId && activeChatData) await beginCall(kind);
  } catch (error) {
    showToast(`Не удалось начать звонок: ${friendlyAuthError(error)}`, "error");
  }
}

function messagePreview(...args) {
  return String(messagePreviewRaw(...args) ?? "").replace(/stikers\/\S+/g, "🖼").replace(/\[\[([^|\]]+)\|[^\]]*\]\]/g, "[$1]").replace(/\|\|[\s\S]+?\|\|/g, "▒▒▒");
}

function messagePreviewRaw(message) {
  if (!message) return "Начните разговор";
  if (message.messageKind === "sticker") return `${message.text || "☺"} Стикер`;
  if (message.text) return message.text;
  if (message.mediaType === "audio") return "🎙 Голосовое сообщение";
  if (message.mediaType === "video-circle") return "◉ Видеокружок";
  if (message.mediaType === "video") return "🎬 Видео";
  if (message.mediaType === "file") return `📎 ${message.fileName || "Файл"}`;
  if (message.imageURL || message.imageChunkCount) return "Изображение";
  return "Сообщение";
}

function formatDuration(seconds = 0) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function resetContactDialog() {
  contactLookupRequest += 1;
  directorySearchRequest += 1;
  $("#addContactForm").reset();
  setDirectoryMode("people");
  contactError.textContent = "";
  contactError.classList.add("hidden");
  contactPreview.classList.add("hidden");
  contactDisplayNameField.classList.add("hidden");
  $("#contactDisplayName").required = false;
  $("#createContactChat").classList.add("hidden");
  $("#lookupContactButton").disabled = false;
  $("#lookupContactButton").textContent = "Проверить ник";
  $("#publicDirectorySearch").value = "";
  $("#publicDirectoryResults").replaceChildren();
  $("#publicDirectoryStatus").textContent = "Введите не менее двух символов для поиска.";
  contactLookupUser = null;
}

function openContactDialog() {
  resetContactDialog();
  addContactDialog.classList.remove("hidden");
  contactNicknameInput.focus();
}

function openPlusMenu() {
  $("#plusMenuDialog").classList.remove("hidden");
}

function closeContactDialog() {
  addContactDialog.classList.add("hidden");
  resetContactDialog();
}

function setDirectoryMode(mode) {
  const activeMode = ["people", "miniApps", "bots"].includes(mode) ? mode : "people";
  contactLookupRequest += 1;
  directorySearchRequest += 1;
  document.querySelectorAll("[data-directory-mode]").forEach((button) => {
    const active = button.dataset.directoryMode === activeMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#contactPeoplePanel").classList.toggle("hidden", activeMode !== "people");
  $("#publicDirectoryPanel").classList.toggle("hidden", activeMode === "people");
  contactNicknameInput.required = activeMode === "people";
  $("#contactDisplayName").required = false;
  contactError.classList.add("hidden");
  contactLookupUser = null;
  contactPreview.classList.add("hidden");
  contactDisplayNameField.classList.add("hidden");
  $("#createContactChat").classList.add("hidden");
  $("#publicDirectorySearchLabel").textContent = activeMode === "bots" ? "Название или ник бота" : "Название мини-приложения";
  $("#publicDirectorySearch").placeholder = activeMode === "bots" ? "Например, bot_pomoshnik" : "Начните вводить название";
  $("#publicDirectoryResults").replaceChildren();
  $("#publicDirectoryStatus").textContent = activeMode === "people"
    ? ""
    : "Введите не менее двух символов для поиска.";
  if (activeMode !== "people") $("#publicDirectorySearch").focus();
}

async function lookupContact() {
  const requestId = ++contactLookupRequest;
  const nickname = normalizeNickname(contactNicknameInput.value);
  contactError.classList.add("hidden");
  contactPreview.classList.add("hidden");
  contactDisplayNameField.classList.add("hidden");
  $("#contactDisplayName").required = false;
  $("#createContactChat").classList.add("hidden");
  contactLookupUser = null;
  if (!validateNickname(nickname)) {
    contactError.textContent = "Введите точный ник длиной 3–24 символа.";
    contactError.classList.remove("hidden");
    return;
  }
  const lookupButton = $("#lookupContactButton");
  lookupButton.disabled = true;
  lookupButton.textContent = "Ищем...";
  try {
    const claim = await getDoc(doc(db, "usernameClaims", nickname));
    if (requestId !== contactLookupRequest) return;
    if (!claim.exists()) throw new Error("Пользователь с таким ником не найден.");
    const uid = claim.data().uid;
    if (uid === currentUser.uid) throw new Error("Это ваш ник. Введите ник другого человека.");
    const personSnapshot = await getDoc(doc(db, "userDirectory", uid));
    if (requestId !== contactLookupRequest) return;
    if (!personSnapshot.exists()) throw new Error("Профиль пока недоступен. Попробуйте позже.");
    contactLookupUser = personSnapshot.data();
    $("#contactPreviewAvatar").innerHTML = avatarMarkup(contactLookupUser);
    setVerifiedName($("#contactPreviewName"), contactLookupUser.name || "Пользователь Azerta", uid);
    $("#contactPreviewNickname").textContent = `@${contactLookupUser.nickname}`;
    $("#contactDisplayName").value = contactLookupUser.name || contactLookupUser.nickname;
    contactPreview.classList.remove("hidden");
    contactDisplayNameField.classList.remove("hidden");
    $("#contactDisplayName").required = true;
    $("#createContactChat").classList.remove("hidden");
    $("#contactDisplayName").focus();
  } catch (error) {
    contactError.textContent = error.code === "permission-denied"
      ? "Не удалось выполнить поиск. Опубликуйте актуальные firestore.rules и проверьте, что профиль найденного пользователя доступен."
      : error.code ? friendlyAuthError(error) : error.message;
    contactError.classList.remove("hidden");
  } finally {
    if (requestId === contactLookupRequest) {
      lookupButton.disabled = false;
      lookupButton.textContent = "Проверить ник";
    }
  }
}

async function searchPublicDirectory() {
  const requestId = ++directorySearchRequest;
  const mode = document.querySelector("[data-directory-mode].active")?.dataset.directoryMode;
  if (!["miniApps", "bots"].includes(mode)) return;
  const term = $("#publicDirectorySearch").value.trim().replace(/^@/, "").toLocaleLowerCase("ru");
  const status = $("#publicDirectoryStatus");
  const results = $("#publicDirectoryResults");
  results.replaceChildren();
  if (term.length < 2) {
    status.textContent = "Введите не менее двух символов для поиска.";
    return;
  }
  status.textContent = "Ищем…";
  const searches = mode === "bots"
    ? [["bots", "nameLower"], ["bots", "nicknameLower"]]
    : [["miniApps", "nameLower"]];
  try {
    const snapshots = await Promise.all(searches.map(([collectionName, field]) =>
      getDocs(query(
        collection(db, collectionName),
        orderBy(field),
        where(field, ">=", term),
        where(field, "<=", `${term}\uf8ff`),
        limit(12)
      ))
    ));
    if (requestId !== directorySearchRequest) return;
    const records = new Map();
    snapshots.forEach((snapshot, index) => {
      snapshot.docs.forEach((item) => records.set(`${searches[index][0]}/${item.id}`, {
        id: item.id,
        type: searches[index][0],
        ...item.data()
      }));
    });
    const matches = [...records.values()].sort((a, b) => a.nameLower.localeCompare(b.nameLower, "ru"));
    status.textContent = matches.length
      ? `Найдено: ${matches.length}. Добавьте мини-приложение в контакты или откройте бота.`
      : "Ничего не найдено. Попробуйте другое начало названия или ника.";
    results.innerHTML = matches.map((item) => {
      const isBot = item.type === "bots";
      const alreadyAdded = isBot
        ? chatListData.some((chat) => chat.type === "customBot" && chat.botId === item.id)
        : chatListData.some((chat) => chat.type === "miniApp" && chat.miniAppId === item.id);
      const subtitle = isBot
        ? `@${item.nickname} · бот`
        : (() => {
          try { return new URL(item.url).hostname; } catch { return "Мини-приложение"; }
        })();
      const action = isBot ? "Открыть" : alreadyAdded ? "Запустить" : "Добавить";
      return `<button class="public-directory-result" type="button" data-directory-type="${item.type}" data-directory-id="${escapeHTML(item.id)}">
        <span class="public-directory-mark">${isBot ? "🤖" : "⌘"}</span>
        <span class="public-directory-copy"><strong>${escapeHTML(item.name || "Без названия")}</strong><small>${escapeHTML(subtitle)}</small></span>
        <span class="public-directory-arrow">${action} ›</span>
      </button>`;
    }).join("");
  } catch (error) {
    console.error("Не удалось выполнить поиск мини-приложений и ботов.", error);
    if (requestId !== directorySearchRequest) return;
    status.textContent = error.code === "permission-denied"
      ? "Поиск запрещён правилами Firestore. Опубликуйте актуальные firestore.rules."
      : `Не удалось выполнить поиск: ${friendlyAuthError(error)}`;
  }
}

function validateMiniAppURL(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Введите корректную ссылку, например https://example.com.");
  }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
    throw new Error("Разрешены только безопасные HTTPS-ссылки без логина и пароля.");
  }
  return url.href;
}

function openMiniAppRecord(record) {
  let url;
  try {
    url = validateMiniAppURL(record.url || "");
  } catch (error) {
    showToast(error.message, "error");
    return;
  }
  $("#miniAppViewerTitle").textContent = record.name || "Мини-приложение";
  $("#openMiniAppExternal").href = url;
  const frame = $("#miniAppFrame");
  frame.onerror = () => $("#miniAppFrameNotice").classList.remove("hidden");
  frame.src = url;
  $("#miniAppViewerDialog").classList.remove("hidden");
}

function closeMiniAppViewer() {
  $("#miniAppFrame").removeAttribute("src");
  $("#miniAppFrame").onload = null;
  $("#miniAppFrame").onerror = null;
  $("#miniAppViewerDialog").classList.add("hidden");
}

async function addMiniAppContact(app) {
  const chatId = `${currentUser.uid}_miniapp_${app.id}`;
  const chatRef = doc(db, "chats", chatId);
  let alreadyAdded = false;
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(chatRef);
    if (snapshot.exists()) {
      const saved = snapshot.data();
      if (saved.type !== "miniApp" || saved.miniAppId !== app.id
        || !saved.participants?.includes(currentUser.uid)) {
        throw new Error("Не удалось проверить сохранённый контакт мини-приложения.");
      }
      alreadyAdded = true;
      return;
    }
    transaction.set(chatRef, {
      type: "miniApp",
      title: app.name,
      miniAppId: app.id,
      url: app.url,
      createdBy: currentUser.uid,
      participants: [currentUser.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: null
    });
  });
  return alreadyAdded;
}

async function openDirectoryEntry(type, id) {
  if (!["miniApps", "bots"].includes(type) || !id) return;
  try {
    const snapshot = await getDoc(doc(db, type, id));
    if (!snapshot.exists()) {
      showToast("Эта запись уже удалена.", "error");
      searchPublicDirectory();
      return;
    }
    const record = { id: snapshot.id, ...snapshot.data() };
    closeContactDialog();
    if (type === "miniApps") {
      if (await addMiniAppContact(record)) openMiniAppRecord(record);
      else showToast("Мини-приложение добавлено в контакты. Откройте его из списка чатов.");
    } else {
      await openCustomBotChat(record);
    }
  } catch (error) {
    console.error("Не удалось открыть выбранную запись каталога.", error);
    showToast(`Не удалось открыть: ${friendlyAuthError(error)}`, "error");
  }
}

async function openMiniAppsSettings() {
  $("#profileMenu").classList.add("hidden");
  $("#miniAppCreateError").classList.add("hidden");
  $("#customBotCreateError").classList.add("hidden");
  $("#miniAppsSettingsDialog").classList.remove("hidden");
  await loadOwnedDirectoryItems();
}

async function loadOwnedDirectoryItems() {
  const list = $("#ownedDirectoryItems");
  list.innerHTML = `<span class="setting-note">Загружаем ваши приложения и ботов…</span>`;
  try {
    const [apps, bots] = await Promise.all(["miniApps", "bots"].map((name) =>
      getDocs(query(collection(db, name), where("ownerUid", "==", currentUser.uid)))
    ));
    const records = [
      ...apps.docs.map((item) => ({ id: item.id, type: "miniApps", ...item.data() })),
      ...bots.docs.map((item) => ({ id: item.id, type: "bots", ...item.data() }))
    ].sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
    list.innerHTML = records.length
      ? records.map((item) => `<div class="owned-directory-item">
        <span>${item.type === "bots" ? "🤖" : "⌘"} ${escapeHTML(item.name || "Без названия")} <small>${item.type === "bots" ? `@${escapeHTML(item.nickname)}` : "мини-приложение"}</small></span>
        <button type="button" data-delete-directory="${item.type}" data-directory-id="${escapeHTML(item.id)}">Удалить</button>
      </div>`).join("")
      : `<span class="setting-note">Вы пока ничего не создали.</span>`;
  } catch (error) {
    console.error("Не удалось загрузить созданные мини-приложения и ботов.", error);
    list.innerHTML = `<span class="setting-note">Не удалось загрузить список: ${escapeHTML(friendlyAuthError(error))}</span>`;
  }
}

async function createMiniApp(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const errorElement = $("#miniAppCreateError");
  const button = $("#createMiniAppButton");
  errorElement.classList.add("hidden");
  const name = $("#miniAppNameInput").value.trim();
  let url;
  try {
    if (!name || name.length > 50) throw new Error("Название должно содержать от 1 до 50 символов.");
    url = validateMiniAppURL($("#miniAppUrlInput").value);
  } catch (error) {
    errorElement.textContent = error.message;
    errorElement.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  try {
    await addDoc(collection(db, "miniApps"), {
      ownerUid: currentUser.uid,
      name,
      nameLower: name.toLocaleLowerCase("ru"),
      url,
      createdAt: serverTimestamp()
    });
    form.reset();
    showToast("Мини-приложение добавлено в поиск контактов.");
    await loadOwnedDirectoryItems();
  } catch (error) {
    console.error("Не удалось создать мини-приложение.", error);
    errorElement.textContent = `Не удалось создать мини-приложение: ${friendlyAuthError(error)}`;
    errorElement.classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

function parseBotResponses(value) {
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 20) throw new Error("Добавьте от 1 до 20 ответов.");
  return lines.map((line) => {
    const separator = line.indexOf("=>");
    if (separator < 1) throw new Error(`В строке «${line.slice(0, 60)}» нет разделителя «=>».`);
    const trigger = line.slice(0, separator).trim().toLocaleLowerCase("ru");
    const reply = line.slice(separator + 2).trim();
    if (!trigger || trigger.length > 60 || !reply || reply.length > 240) {
      throw new Error("Ключевая фраза — до 60 символов, ответ — до 240.");
    }
    return { trigger, reply };
  });
}

async function createCustomBot(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const errorElement = $("#customBotCreateError");
  const button = $("#createCustomBotButton");
  errorElement.classList.add("hidden");
  const name = $("#customBotNameInput").value.trim();
  const greeting = $("#customBotGreetingInput").value.trim();
  let responses;
  try {
    if (!name || name.length > 50) throw new Error("Название должно содержать от 1 до 50 символов.");
    if (!greeting || greeting.length > 500) throw new Error("Введите приветствие длиной до 500 символов.");
    responses = parseBotResponses($("#customBotResponsesInput").value);
  } catch (error) {
    errorElement.textContent = error.message;
    errorElement.classList.remove("hidden");
    return;
  }
  button.disabled = true;
  try {
    const botRef = doc(collection(db, "bots"));
    const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "assistant";
    const nickname = `bot_${slug}_${botRef.id.slice(0, 7).toLowerCase()}`;
    await setDoc(botRef, {
      ownerUid: currentUser.uid,
      name,
      nameLower: name.toLocaleLowerCase("ru"),
      nickname,
      nicknameLower: nickname,
      greeting,
      responses,
      createdAt: serverTimestamp()
    });
    form.reset();
    showToast(`Бот создан. Его ник: @${nickname}`);
    await loadOwnedDirectoryItems();
  } catch (error) {
    console.error("Не удалось создать бота.", error);
    errorElement.textContent = `Не удалось создать бота: ${friendlyAuthError(error)}`;
    errorElement.classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

async function deleteOwnedDirectoryEntry(type, id) {
  if (!["miniApps", "bots"].includes(type) || !id) return;
  try {
    const snapshot = await getDoc(doc(db, type, id));
    if (!snapshot.exists() || snapshot.data().ownerUid !== currentUser.uid) {
      showToast("Можно удалять только свои записи.", "error");
      return;
    }
    if (!window.confirm(`Удалить «${snapshot.data().name || "запись"}»?`)) return;
    await deleteDoc(snapshot.ref);
    showToast("Запись удалена из каталога.");
    await loadOwnedDirectoryItems();
  } catch (error) {
    console.error("Не удалось удалить запись каталога.", error);
    showToast(`Не удалось удалить: ${friendlyAuthError(error)}`, "error");
  }
}

async function startChat(otherUid, displayName) {
  const createButton = $("#createContactChat");
  createButton.disabled = true;
  const buttonLabel = createButton.querySelector("span:first-child");
  buttonLabel.textContent = "Создаём чат...";
  try {
    if (!currentUser || !otherUid || otherUid === currentUser.uid) {
      throw new Error("Выберите другого пользователя.");
    }
    const participants = [currentUser.uid, otherUid].sort();
    const chatId = participants.join("_");
    const chatRef = doc(db, "chats", chatId);
    const person = contactLookupUser?.uid === otherUid ? contactLookupUser : await getDirectoryUser(otherUid);
    const alias = displayName.trim().slice(0, 40) || person.name || person.nickname;
    if (!alias) throw new Error("Введите имя для списка чатов.");
    let created = false;
    await runTransaction(db, async (transaction) => {
      const chatSnapshot = await transaction.get(chatRef);
      if (chatSnapshot.exists()) {
        const data = chatSnapshot.data();
        if (!Array.isArray(data.participants) || !data.participants.includes(currentUser.uid)
          || !data.participants.includes(otherUid)) {
          throw new Error("Не удалось проверить участников этого чата.");
        }
        transaction.update(chatRef, {
          [`displayNames.${currentUser.uid}`]: alias,
          [`contacts.${currentUser.uid}`]: true
        });
      } else {
        created = true;
        transaction.set(chatRef, {
          participants,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastMessage: null,
          unread: { [currentUser.uid]: 0, [otherUid]: 0 },
          displayNames: { [currentUser.uid]: alias },
          contacts: { [currentUser.uid]: true, [otherUid]: false }
        });
      }
    });
    const chatSnapshot = await getDoc(chatRef);
    if (!chatSnapshot.exists()) throw new Error("Чат не появился в базе. Повторите попытку.");
    const chatData = { id: chatId, ...chatSnapshot.data() };
    const cachedIndex = chatListData.findIndex((chat) => chat.id === chatId);
    if (cachedIndex === -1) chatListData.unshift(chatData);
    else chatListData[cachedIndex] = chatData;
    activeChatData = chatData;
    directoryCache.set(otherUid, person);
    closeContactDialog();
    await openChat(chatId);
    if (created) showToast("Контакт добавлен. Напишите первое сообщение!");
  } catch (error) {
    console.error("Не удалось добавить контакт и создать чат.", error);
    const message = error.code === "permission-denied"
      ? "Firebase запретил создание чата. Опубликуйте актуальные firestore.rules и проверьте, что оба профиля доступны."
      : friendlyAuthError(error);
    contactError.textContent = message;
    contactError.classList.remove("hidden");
    showToast(message, "error");
  } finally {
    createButton.disabled = false;
    buttonLabel.textContent = "Начать чат";
  }
}

async function openChat(chatId) {
  const selectedChat = chatListData.find((chat) => chat.id === chatId);
  if (selectedChat?.type === "miniApp") {
    saveCurrentDraft();
    openMiniAppRecord({
      id: selectedChat.miniAppId,
      name: selectedChat.title,
      url: selectedChat.url
    });
    return;
  }
  if (selectedChat?.type === "channelContact") {
    openChannel(selectedChat.channelId);
    return;
  }
  saveCurrentDraft();
  stopChatListeners();
  activeChannel = false;
  activeChannelId = "";
  activeChat = chatId;
  restoreDraft(chatId);
  closeMessageSearch();
  setComposerReadOnly(false);
  $("#chatActionsMenu").classList.add("hidden");
  $("#chatHeaderActions").classList.remove("hidden");
  setMobileTab("chats");
  const cachedChat = chatListData.find((chat) => chat.id === chatId);
  if (cachedChat) activeChatData = cachedChat;
  else if (activeChatData?.id !== chatId) activeChatData = null;
  $("#welcomeScreen").classList.add("hidden");
  $("#chatScreen").classList.remove("hidden");
  $("#unknownContactWarning").classList.add("hidden");
  appView.classList.add("chat-open");
  chatListElement.querySelectorAll(".chat-row").forEach((row) => row.classList.toggle("selected", row.dataset.chatId === chatId));
  messagesElement.innerHTML = `  <div class="message-loading"><span></span><span></span><span></span></div>`;
  const chatRef = doc(db, "chats", chatId);
  chatUnsubscribe = onSnapshot(chatRef, async (snapshot) => {
    if (!snapshot.exists()) return;
    activeChatData = { id: snapshot.id, ...snapshot.data() };
    if (["group", "bot", "customBot", "support"].includes(activeChatData.type)) {
      const isBot = ["bot", "customBot", "support"].includes(activeChatData.type);
      const chatTitle = activeChatData.type === "bot"
        ? "Azerta Бот"
        : activeChatData.type === "support"
          ? "Чат поддержки"
          : activeChatData.title || "Группа";
      $("#chatHeaderName").textContent = chatTitle;
      $("#chatHeaderAvatar").innerHTML = isBot
        ? `<span class="channel-header-mark">${activeChatData.type === "customBot" ? "🤖" : "✦"}</span>`
        : `<span class="group-header-mark">${escapeHTML(initials(activeChatData.title || "Группа"))}</span>`;
      $("#chatHeaderStatus").textContent = activeChatData.type === "bot"
        ? "Помощник Azerta · /помощь"
        : activeChatData.type === "support"
          ? "Помощь по приложению"
          : activeChatData.type === "customBot"
            ? `Бот · @${activeChatData.botNickname}`
            : `Групповой чат · ${activeChatData.participants.length} участников`;
      $("#chatHeaderActions").classList.add("hidden");
      clearChatVideoBanner();
      updateAppearanceWallpaper();
      if (Number(activeChatData.unread?.[currentUser.uid] || 0) > 0) {
        updateDoc(chatRef, { [`unread.${currentUser.uid}`]: 0 }).catch((error) => showToast(`Не удалось обновить счётчик сообщений: ${friendlyAuthError(error)}`, "error"));
      }
      renderChatList();
      return;
    }
    const otherUid = activeChatData.participants.find((uid) => uid !== currentUser.uid);
    const person = await getDirectoryUser(otherUid);
    if (activeChat !== chatId) return;
    $("#chatHeaderActions").classList.remove("hidden");
    if (activePeerUid !== otherUid) {
      peerProfileUnsubscribe?.();
      listenForPeerPremium(otherUid);
      activePeerUid = otherUid;
      peerProfileUnsubscribe = onSnapshot(doc(db, "userDirectory", otherUid), (profileSnapshot) => {
        if (!profileSnapshot.exists()) return;
        const freshProfile = profileSnapshot.data();
        directoryCache.set(otherUid, freshProfile);
        if (activeChat !== chatId) return;
        setVerifiedName($("#chatHeaderName"), activeChatData.displayNames?.[currentUser.uid] || freshProfile.name, otherUid);
        $("#chatHeaderAvatar").innerHTML = avatarMarkup(freshProfile);
        showStatus(freshProfile);
        updateChatVideoBanner(freshProfile, chatId).catch((error) => console.warn("Не удалось загрузить видео-баннер собеседника.", error));
        renderChatList();
      }, (error) => console.warn("Не удалось обновить профиль собеседника.", error));
    }
    setVerifiedName($("#chatHeaderName"), activeChatData.displayNames?.[currentUser.uid] || person.name, otherUid);
    $("#chatHeaderAvatar").innerHTML = avatarMarkup(person);
    const isSavedContact = activeChatData.contacts?.[currentUser.uid] === true
      || Boolean(activeChatData.displayNames?.[currentUser.uid]);
    $("#unknownContactWarning").classList.toggle("hidden", isSavedContact);
    const presence = person.isOnline ? "В сети" : "Не в сети";
    showStatus(person);
    updateChatVideoBanner(person, chatId).catch((error) => console.warn("Не удалось загрузить видео-баннер собеседника.", error));
    updateAppearanceWallpaper();
    if (Number(activeChatData.unread?.[currentUser.uid] || 0) > 0) {
      updateDoc(chatRef, { [`unread.${currentUser.uid}`]: 0 }).catch((error) => showToast(`Не удалось обновить счётчик сообщений: ${friendlyAuthError(error)}`, "error"));
    }
    renderChatList();
  }, (error) => showToast(`Чат недоступен: ${friendlyAuthError(error)}`, "error"));
  const channelConversation = activeChannel;
  const messagesQuery = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
  messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
    renderMessages(snapshot.docs);
    const unreadDocs = channelConversation ? [] : snapshot.docs.filter((item) => item.data().mediaReady !== false
      && item.data().senderId !== currentUser.uid
      && !(item.data().readBy || []).includes(currentUser.uid));
    unreadDocs.forEach((item) => updateDoc(item.ref, { readBy: arrayUnion(currentUser.uid) }).catch((error) => console.warn("Не удалось обновить отметку о прочтении.", error)));
  }, (error) => {
    showToast(`Не удалось загрузить сообщения: ${friendlyAuthError(error)}`, "error");
    messagesElement.innerHTML = `<div class="chat-error">Не удалось загрузить переписку. Проверьте правила Firestore.</div>`;
  });
  typingUnsubscribe = onSnapshot(collection(db, "chats", chatId, "typing"), async (snapshot) => {
    const other = snapshot.docs.find((item) => item.id !== currentUser.uid && !item.data().idle && Date.now() - timestampMillis(item.data().updatedAt) < 12000);
    if (!other) {
      typingIndicator.classList.add("hidden");
      return;
    }
    const person = await getDirectoryUser(other.id);
    const action = other.data().recording === "video-circle"
      ? "записывает видеокружок"
      : other.data().recording
        ? "записывает голосовое"
        : "печатает";
    typingIndicator.querySelector("span:last-child").textContent = `${person.name || "Пользователь"} ${action}`;
    typingIndicator.classList.remove("hidden");
  }, (error) => console.warn("Не удалось подписаться на статус набора текста.", error));
}

function openUpdatesChannel() {
  openChannel(UPDATES_CHANNEL_ID);
}

function renderChannelDirectory(error = channelListError) {
  const list = $("#channelDirectoryList");
  if (!list) return;
  if (error) {
    list.innerHTML = `<div class="channel-directory-state">Не удалось загрузить список каналов. Проверьте подключение и правила Firestore.</div>`;
    return;
  }
  if (!channelListLoaded) {
    list.innerHTML = `<div class="channel-directory-state"><span class="message-loading"><span></span><span></span><span></span></span>Загружаем каналы Azerta…</div>`;
    return;
  }
  const channels = [
    { id: UPDATES_CHANNEL_ID, title: updatesChannelData?.title || "Обновления Azerta", lastMessage: updatesChannelData?.lastMessage },
    ...channelListData
  ];
  if (!channels.length) {
    list.innerHTML = `<div class="channel-directory-state">Каналов пока нет. Создайте первый через меню «+».</div>`;
    return;
  }
  list.innerHTML = channels.map((channel) => {
    const isOfficial = channel.id === UPDATES_CHANNEL_ID;
    const preview = channel.lastMessage?.text || (isOfficial ? "Новости и объявления Azerta" : "Пока нет публикаций");
    return `<button type="button" class="channel-directory-row${isOfficial ? " official" : ""}" data-directory-channel="${escapeHTML(channel.id)}">
      <span class="channel-directory-icon">${isOfficial ? "✦" : "▤"}</span>
      <span class="channel-directory-copy"><strong>${escapeHTML(channel.title || "Канал")}</strong><small>${escapeHTML(preview)}</small></span>
      <span class="channel-directory-enter">Войти <i>›</i></span>
    </button>`;
  }).join("");
  list.querySelectorAll("[data-directory-channel]").forEach((button) => {
    button.addEventListener("click", () => {
      const channelId = button.dataset.directoryChannel;
      $("#channelDirectoryDialog").classList.add("hidden");
      if (channelId === UPDATES_CHANNEL_ID) openUpdatesChannel();
      else openChannel(channelId);
    });
  });
}

function openChannelDirectory() {
  $("#plusMenuDialog").classList.add("hidden");
  renderChannelDirectory();
  $("#channelDirectoryDialog").classList.remove("hidden");
}

async function addChannelContact(channel) {
  const chatId = `${currentUser.uid}_channel_${channel.id}`;
  const chatRef = doc(db, "chats", chatId);
  let alreadyAdded = false;
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(chatRef);
    if (snapshot.exists()) {
      const saved = snapshot.data();
      if (saved.type !== "channelContact" || saved.channelId !== channel.id
        || !saved.participants?.includes(currentUser.uid)) {
        throw new Error("Не удалось проверить сохранённый контакт канала.");
      }
      alreadyAdded = true;
      return;
    }
    transaction.set(chatRef, {
      type: "channelContact",
      title: channel.title || "Канал",
      channelId: channel.id,
      createdBy: currentUser.uid,
      participants: [currentUser.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: null
    });
  });
  return alreadyAdded;
}

function openChannel(channelId) {
  saveCurrentDraft();
  stopChatListeners();
  activeChannel = true;
  activeChannelId = channelId;
  activeChat = channelId;
  const channel = channelId === UPDATES_CHANNEL_ID
    ? updatesChannelData || { id: UPDATES_CHANNEL_ID, title: "Обновления Azerta" }
    : channelListData.find((item) => item.id === channelId);
  if (!channel) {
    showToast("Канал не найден.", "error");
    return;
  }
  addChannelContact(channel).then((alreadyAdded) => {
    if (!alreadyAdded) showToast("Канал добавлен в контакты и список чатов.");
  }).catch((error) => {
    console.error("Не удалось добавить канал в контакты.", error);
    showToast(`Канал открыт, но не удалось сохранить контакт: ${friendlyAuthError(error)}`, "error");
  });
  activeChannelData = channel;
  activeChatData = channel;
  restoreDraft(channelId);
  closeMessageSearch();
  setComposerReadOnly(!canPostActiveChannel());
  $("#chatActionsMenu").classList.add("hidden");
  $("#chatHeaderActions").classList.add("hidden");
  $("#chatHeaderName").textContent = channel.title || "Канал";
  $("#chatHeaderAvatar").innerHTML = `<span class="channel-header-mark">✦</span>`;
  $("#chatHeaderStatus").textContent = channelId === UPDATES_CHANNEL_ID ? "Официальный канал" : "Канал публикаций";
  $("#welcomeScreen").classList.add("hidden");
  $("#chatScreen").classList.remove("hidden");
  $("#chatWallpaper").classList.add("hidden");
  $("#chatVideoBanner").classList.add("hidden");
  $("#typingIndicator").classList.add("hidden");
  appView.classList.add("chat-open");
  setMobileTab("chats");
  messagesElement.innerHTML = `<div class="message-loading"><span></span><span></span><span></span></div>`;

  const channelRef = doc(db, "channels", channelId);
  chatUnsubscribe = onSnapshot(channelRef, (snapshot) => {
    if (!snapshot.exists()) return;
    const updatedChannel = { id: snapshot.id, ...snapshot.data() };
    if (channelId === UPDATES_CHANNEL_ID) updatesChannelData = updatedChannel;
    activeChannelData = updatedChannel;
    activeChatData = updatedChannel;
    setComposerReadOnly(!canPostActiveChannel());
    renderChatList();
  }, (error) => showToast(`Канал недоступен: ${friendlyAuthError(error)}`, "error"));
  const messagesQuery = query(collection(db, "channels", channelId, "messages"), orderBy("createdAt", "asc"));
  messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
    renderMessages(snapshot.docs);
  }, (error) => {
    showToast(`Не удалось загрузить обновления: ${friendlyAuthError(error)}`, "error");
    messagesElement.innerHTML = `<div class="chat-error">Не удалось загрузить канал. Проверьте правила Firestore.</div>`;
  });
}

function canPostUpdatesChannel() {
  const nickname = normalizeNickname(currentProfile?.nickname || "");
  return nickname === "moroz" || nickname === "zima9773";
}

function canPostActiveChannel() {
  if (!activeChannelData) return false;
  return activeChannelData.id === UPDATES_CHANNEL_ID
    ? canPostUpdatesChannel()
    : activeChannelData.createdBy === currentUser.uid;
}

async function createGroup(event) {
  event.preventDefault();
  const errorElement = $("#groupError");
  errorElement.classList.add("hidden");
  const title = $("#groupTitleInput").value.trim();
  const nicknames = [...new Set($("#groupMembersInput").value.split(/[,\s]+/).map(normalizeNickname).filter(Boolean))];
  if (!title || !nicknames.length) {
    errorElement.textContent = "Укажите название и хотя бы один ник участника.";
    errorElement.classList.remove("hidden");
    return;
  }
  const button = $("#createGroupSubmit");
  button.disabled = true;
  try {
    const participants = new Set([currentUser.uid]);
    for (const nickname of nicknames) {
      const claim = await getDoc(doc(db, "usernameClaims", nickname));
      if (!claim.exists()) throw new Error(`Пользователь @${nickname} не найден.`);
      const uid = claim.data().uid;
      if (uid === currentUser.uid) continue;
      const profile = await getDoc(doc(db, "userDirectory", uid));
      if (!profile.exists()) throw new Error(`Профиль @${nickname} пока недоступен.`);
      participants.add(uid);
    }
    if (participants.size < 2) throw new Error("Добавьте в группу хотя бы одного другого пользователя.");
    if (participants.size > 100) throw new Error("В группе может быть не более 100 участников.");
    const id = `group_${currentUser.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const participantList = [...participants].sort();
    const unread = Object.fromEntries(participantList.map((uid) => [uid, 0]));
    const chat = {
      type: "group",
      title: title.slice(0, 50),
      createdBy: currentUser.uid,
      participants: participantList,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: null,
      unread
    };
    await setDoc(doc(db, "chats", id), chat);
    $("#groupDialog").classList.add("hidden");
    $("#groupForm").reset();
    await openChat(id);
    showToast("Группа создана.");
  } catch (error) {
    errorElement.textContent = error.code ? friendlyAuthError(error) : error.message;
    errorElement.classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

async function createChannel(event) {
  event.preventDefault();
  const errorElement = $("#channelError");
  errorElement.classList.add("hidden");
  const title = $("#channelTitleInput").value.trim().slice(0, 50);
  if (!title) return;
  const button = $("#channelForm button[type='submit']");
  button.disabled = true;
  try {
    const channelRef = doc(collection(db, "channels"));
    await setDoc(channelRef, {
      title,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: null
    });
    channelListData.unshift({ id: channelRef.id, title, createdBy: currentUser.uid });
    channelListLoaded = true;
    $("#channelForm").reset();
    $("#channelDialog").classList.add("hidden");
    showToast("Канал создан. Публиковать в нём можете только вы.");
    openChannelDirectory();
    renderChannelDirectory();
  } catch (error) {
    errorElement.textContent = friendlyAuthError(error);
    errorElement.classList.remove("hidden");
  } finally {
    button.disabled = false;
  }
}

async function openSupportChat() {
  if (!currentUser) return;
  const id = `${currentUser.uid}_support`;
  const ref = doc(db, "chats", id);
  try {
    const snapshot = await getDoc(ref);
    if (!snapshot.exists()) {
      await setDoc(ref, {
        type: "support",
        title: "Чат поддержки",
        createdBy: currentUser.uid,
        participants: [currentUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
        unread: { [currentUser.uid]: 0 },
        contacts: { [currentUser.uid]: true }
      });
      await saveBotReply(id, "Здравствуйте! Напишите, с чем нужна помощь: вход, звонок, уведомления или настройки.", {
        nickname: "azerta-support",
        name: "Чат поддержки"
      });
    }
    await openChat(id);
  } catch (error) {
    showToast(`Не удалось открыть поддержку: ${friendlyAuthError(error)}`, "error");
  }
}

async function openBotChat() {
  const id = `${currentUser.uid}${BOT_CHAT_SUFFIX}`;
  const ref = doc(db, "chats", id);
  try {
    const snapshot = await getDoc(ref);
    if (!snapshot.exists()) {
      await setDoc(ref, {
        type: "bot",
        title: "Azerta Бот",
        createdBy: currentUser.uid,
        participants: [currentUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
        unread: { [currentUser.uid]: 0 }
      });
    }
    await openChat(id);
  } catch (error) {
    showToast(`Не удалось открыть бота: ${friendlyAuthError(error)}`, "error");
  }
}

async function openCustomBotChat(bot) {
  if (!currentUser || !bot?.id || !String(bot.nickname || "").startsWith("bot_")) {
    showToast("Карточка бота недействительна.", "error");
    return;
  }
  const chatId = `${currentUser.uid}_bot_${bot.id}`;
  const chatRef = doc(db, "chats", chatId);
  try {
    const snapshot = await getDoc(chatRef);
    let chatData;
    if (snapshot.exists()) {
      chatData = { id: snapshot.id, ...snapshot.data() };
    } else {
      chatData = {
        id: chatId,
        type: "customBot",
        title: bot.name,
        botId: bot.id,
        botNickname: bot.nickname,
        botGreeting: bot.greeting,
        botResponses: Array.isArray(bot.responses) ? bot.responses : [],
        createdBy: currentUser.uid,
        participants: [currentUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
        unread: { [currentUser.uid]: 0 }
      };
      await setDoc(chatRef, chatData);
    }
    const cachedIndex = chatListData.findIndex((chat) => chat.id === chatId);
    if (cachedIndex < 0) chatListData.unshift(chatData);
    else chatListData[cachedIndex] = chatData;
    await renderChatList();
    await openChat(chatId);
    if (!snapshot.exists()) {
      await saveBotReply(chatId, bot.greeting, { nickname: bot.nickname, name: bot.name });
    }
  } catch (error) {
    console.error("Не удалось открыть пользовательского бота.", error);
    showToast(`Не удалось открыть бота: ${friendlyAuthError(error)}`, "error");
  }
}

function getCustomBotReply(botChat, text) {
  const normalizedText = text.trim().toLocaleLowerCase("ru");
  const response = (botChat.botResponses || []).find((item) =>
    typeof item.trigger === "string" && item.trigger.trim()
      && normalizedText.includes(item.trigger.toLocaleLowerCase("ru"))
  );
  return response?.reply || botChat.botGreeting || "Автор пока не настроил ответ на эту фразу.";
}

function getSupportReply(text) {
  const normalized = text.toLocaleLowerCase("ru");
  if (normalized.includes("вход") || normalized.includes("парол")) return "Для входа проверьте ник и пароль. Если пароль забыт, используйте смену пароля в настройках после входа.";
  if (normalized.includes("уведом")) return "Откройте Настройки → Уведомления и разрешите уведомления браузера.";
  if (normalized.includes("звон") || normalized.includes("микрофон")) return "Разрешите доступ к микрофону или камере в браузере и проверьте выбранное устройство.";
  if (normalized.includes("фото") || normalized.includes("изображ")) return "Прикрепите фото через скрепку в строке сообщения. Поддерживаются изображения до 25 МБ.";
  return "Получил обращение. Опишите проблему, устройство и браузер — так я быстрее подберу решение.";
}

function getBotReply(text) {
  const command = text.trim().toLowerCase();
  if (command === "/помощь" || command === "/help") {
    return "Я помощник Azerta. Могу подсказать команды: /помощь, /время, /привет. Я работаю прямо в браузере и не использую внешний ИИ.";
  }
  if (command === "/время") return `Сейчас ${new Date().toLocaleString("ru-RU")}.`;
  if (command === "/привет") return `Привет, ${currentProfile.name}! Чем могу помочь?`;
  if (command.startsWith("/")) return "Не знаю такую команду. Напишите /помощь, чтобы увидеть список.";
  return "Получил ваше сообщение! Я локальный помощник Azerta. Напишите /помощь, чтобы узнать доступные команды.";
}

function sendSticker(emoji) {
  $("#stickerPicker").classList.add("hidden");
  if (activeChannel && !canPostActiveChannel()) {
    showToast("У вас нет права публиковать в этом канале.", "error");
    return;
  }
  saveMessage({ text: emoji, messageKind: "sticker" });
}

function setComposerReadOnly(readOnly) {
  const composer = $("#messageForm");
  const notice = $("#channelWriteNotice");
  if (activeChannelId === UPDATES_CHANNEL_ID) {
    notice.textContent = "Публиковать в канале могут только moroz и zima9773.";
  } else {
    notice.textContent = "Публиковать в этом канале может только его владелец.";
  }
  composer.classList.toggle("read-only-channel", readOnly);
  messageInput.disabled = readOnly;
  $("#sendButton").disabled = readOnly;
  imageInput.disabled = readOnly;
  $("#voiceRecordButton").disabled = readOnly;
  $("#videoCircleButton").disabled = readOnly;
  $("#stickerButton").disabled = readOnly;
  $("#gifButton").disabled = readOnly;
  document.querySelector(".attach-button").classList.toggle("disabled", readOnly);
  notice.classList.toggle("hidden", !readOnly);
}

function renderMessages(messageDocs) {
  renderedMessageDocs = messageDocs;
  const previousScroll = messagesElement.scrollHeight - messagesElement.scrollTop - messagesElement.clientHeight;
  const mediaCollection = activeChannel ? "channels" : "chats";
  const mediaParentId = activeChannel ? activeChannelId : activeChat;
  const visible = messageDocs.filter((item) => item.data().mediaReady !== false && !item.data().deleted
    && !(item.data().hiddenFor || []).includes(currentUser.uid));
  let lastDate = "";
  const markup = visible.map((item) => {
    const message = item.data();
    const mine = message.senderId === currentUser.uid;
    const timestamp = message.createdAt?.toDate ? message.createdAt.toDate() : new Date();
    const dateKey = timestamp.toDateString();
    let divider = "";
    if (dateKey !== lastDate) {
      divider = `<div class="date-divider"><span>${escapeHTML(dateDividerLabel(timestamp))}</span></div>`;
      lastDate = dateKey;
    }
    const imageMarkup = message.imageURL
      ? `<button class="message-image-button" type="button" data-image-url="${escapeHTML(message.imageURL)}"><img class="message-image" src="${escapeHTML(message.imageURL)}" alt="Изображение из чата" loading="lazy"></button>`
      : message.imageChunkCount
      ? `<button class="message-image-button" type="button" data-firestore-image data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="image" data-media-mime="${escapeHTML(message.imageMimeType || "image/jpeg")}" data-media-chunk-count="${message.imageChunkCount}"><img class="message-image" data-firestore-media data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="image" data-media-mime="${escapeHTML(message.imageMimeType || "image/jpeg")}" data-media-chunk-count="${message.imageChunkCount}" alt="Изображение из чата" loading="lazy"></button>`
        : "";
    const audioMarkup = message.mediaType === "audio" && (message.mediaURL || message.mediaChunkCount)
      ? `<div class="voice-message"><span class="voice-icon">🎙</span><audio controls preload="none"${message.mediaURL ? ` src="${escapeHTML(message.mediaURL)}"` : ` data-firestore-media data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="media" data-media-mime="${escapeHTML(message.mediaMimeType || "audio/webm")}" data-media-chunk-count="${message.mediaChunkCount}"`}></audio><small>${formatDuration(message.duration)}</small></div>`
      : "";
    const videoMarkup = message.mediaType === "video-circle" && (message.mediaURL || message.mediaChunkCount)
      ? `<div class="video-circle-wrap circle-theme-${escapeHTML(message.circleTheme || "round")}"><video class="video-circle" playsinline preload="none"${message.mediaURL ? ` src="${escapeHTML(message.mediaURL)}"` : ` data-firestore-media data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="media" data-media-mime="${escapeHTML(message.mediaMimeType || "video/webm")}" data-media-chunk-count="${message.mediaChunkCount}"`} aria-label="Видеокружок"></video><span class="circle-theme-decor">${message.circleTheme === "bunny" ? "🐰" : message.circleTheme === "poop" ? "💩" : ""}</span><button class="video-circle-toggle" type="button" aria-label="Воспроизвести видеокружок">▶</button><span class="video-circle-duration">${formatDuration(message.duration)}</span></div>`
      : "";
    const regularVideoMarkup = message.mediaType === "video" && (message.mediaURL || message.mediaChunkCount)
      ? `<video class="message-video" controls playsinline preload="metadata"${message.mediaURL ? ` src="${escapeHTML(message.mediaURL)}"` : ` data-firestore-media data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="media" data-media-mime="${escapeHTML(message.mediaMimeType || "video/mp4")}" data-media-chunk-count="${message.mediaChunkCount}"`} aria-label="Видео из чата"></video>`
      : "";
    const fileMarkup = message.mediaType === "file" && message.mediaChunkCount
      ? `<button class="message-file-download" type="button" data-download-file data-media-chat-id="${escapeHTML(activeChat)}" data-media-collection="${mediaCollection}" data-media-parent-id="${escapeHTML(mediaParentId)}" data-media-message-id="${escapeHTML(item.id)}" data-media-kind="media" data-media-mime="${escapeHTML(message.mediaMimeType || "application/octet-stream")}" data-media-chunk-count="${message.mediaChunkCount}" data-file-name="${escapeHTML(message.fileName || "azerta-file")}"><span class="message-file-icon">↧</span><span class="message-file-name">${escapeHTML(message.fileName || "Файл")}</span><span class="message-file-action">Скачать</span></button>`
      : "";
    const body = message.deleted
      ? `<span class="deleted-message">Сообщение удалено</span>`
      : message.messageKind === "sticker"
        ? `<span class="sticker-message" aria-label="Стикер">${stickerHTML(message.text)}</span>`
      : message.messageKind === "gift"
        ? giftMessageMarkup(message)
      : `${message.text ? `<p>${linkifyMessageText(message.text)}</p>` : ""}${imageMarkup}${audioMarkup}${videoMarkup}${regularVideoMarkup}${fileMarkup}`;
    const receipt = mine ? `<span class="receipt${(message.readBy || []).length > 1 ? " seen" : ""}" title="${(message.readBy || []).length > 1 ? "Просмотрено" : "Отправлено"}">${(message.readBy || []).length > 1 ? "✓✓" : "✓"}</span>` : "";
    const replyAction = !activeChannel || canPostActiveChannel()
      ? `<button type="button" data-reply-text="${escapeHTML(message.text)}" data-reply-name="${escapeHTML(message.senderName || "Пользователь")}" title="Ответить цитатой" aria-label="Ответить цитатой">↩</button>`
      : "";
    const textActions = message.text && !message.deleted
      ? `<button type="button" data-copy-message="${escapeHTML(message.text)}" title="Скопировать текст" aria-label="Скопировать текст">⧉</button>${replyAction}<button type="button" data-speak-message="${escapeHTML(message.text)}" title="Прочитать вслух" aria-label="Прочитать вслух">🔊</button>`
      : "";
    const controls = !message.deleted ? `<span class="message-actions">${textActions}<button type="button" data-delete-for-me="${escapeHTML(item.id)}" title="Удалить у себя">Удалить</button>${mine ? `<button type="button" data-delete-everyone="${escapeHTML(item.id)}" title="Удалить у всех">У всех</button>` : ""}</span>` : "";
    return `${divider}<article class="message-row${mine ? " mine" : ""}" data-message-id="${escapeHTML(item.id)}">
      ${mine ? "" : `<span class="avatar message-avatar">${avatarMarkup({ uid: message.senderId, name: message.senderName })}</span>`}
      <div class="message-content"><div class="message-meta">${mine ? "" : `<strong data-uid="${escapeHTML(message.senderId)}">${escapeHTML(message.senderName || "Пользователь Azerta")}${premiumBadgeMarkup(message.senderId)}${roleBadgeMarkup(message.senderId)}${verifiedBadgeMarkup(message.senderId)}</strong>`}<time>${escapeHTML(timeLabel(message.createdAt))}</time></div>
      <div class="message-bubble">${body}<div class="message-foot">${receipt}${controls}</div></div></div>
    </article>`;
  }).join("");
  messagesElement.innerHTML = markup || `<div class="messages-empty"><span class="empty-message-mark">✳</span><strong>Здесь пока тихо</strong><span>Отправьте приветственное сообщение.</span></div>`;
  window.azertaParty?.(activeChat, messageDocs);
  window.azertaSocial?.(activeChat, messageDocs);
  window.azertaChatUI?.(activeChat, visible, Boolean(activeChannel));
  window.azertaFire?.(activeChannel ? null : activeChat, messageDocs);
  window.azertaMessages?.(activeChat, messageDocs);
  window.azertaPosts?.(activeChannel ? activeChannelId : null, visible);
  messagesElement.querySelectorAll("[data-image-url]").forEach((button) => button.addEventListener("click", () => showImage(button.dataset.imageUrl)));
  messagesElement.querySelectorAll("[data-firestore-image]").forEach((button) => button.addEventListener("click", () => {
    loadFirestoreMedia(button).then(showImage).catch((error) => showToast(`Не удалось открыть изображение: ${friendlyAuthError(error)}`, "error"));
  }));
  messagesElement.querySelectorAll("[data-download-file]").forEach((button) => button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const url = await loadFirestoreMedia(button);
      const link = document.createElement("a");
      link.href = url;
      link.download = button.dataset.fileName || "azerta-file";
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error("Не удалось скачать файл из Firestore.", error);
      showToast(`Не удалось скачать файл: ${friendlyAuthError(error)}`, "error");
    } finally {
      button.disabled = false;
    }
  }));
  messagesElement.querySelectorAll(".video-circle-toggle").forEach((button) => {
    const video = button.parentElement.querySelector(".video-circle");
    const togglePlayback = () => {
      if (video.paused) {
        const playTask = video.hasAttribute("data-firestore-media") && video.dataset.mediaLoaded !== "true"
          ? hydrateFirestoreMedia(video, true)
          : video.play();
        playTask.catch((error) => showToast(`Не удалось воспроизвести видеокружок: ${friendlyAuthError(error)}`, "error"));
      } else {
        video.pause();
      }
    };
    button.addEventListener("click", togglePlayback);
    video.addEventListener("click", togglePlayback);
    video.addEventListener("play", () => button.classList.add("hidden"));
    video.addEventListener("pause", () => button.classList.remove("hidden"));
    video.addEventListener("ended", () => button.classList.remove("hidden"));
  });
  observeFirestoreMedia();
  messagesElement.querySelectorAll("[data-delete-for-me]").forEach((button) => button.addEventListener("click", () => deleteMessage(button.dataset.deleteForMe, false)));
  messagesElement.querySelectorAll("[data-delete-everyone]").forEach((button) => button.addEventListener("click", () => deleteMessage(button.dataset.deleteEveryone, true)));
  messagesElement.querySelectorAll("[data-copy-message]").forEach((button) => button.addEventListener("click", () => copyMessageText(button.dataset.copyMessage)));
  messagesElement.querySelectorAll("[data-reply-text]").forEach((button) => button.addEventListener("click", () => insertQuotedReply(button.dataset.replyName, button.dataset.replyText)));
  messagesElement.querySelectorAll("[data-speak-message]").forEach((button) => button.addEventListener("click", () => speakMessage(button.dataset.speakMessage)));
  if (previousScroll < 120) messagesElement.scrollTop = messagesElement.scrollHeight;
  updateJumpToLatestButton();
  updateMessageSearch();
}

function giftMessageMarkup(message) {
  const gift = STAR_GIFTS.find((item) => item.id === message.giftItemId);
  if (!gift) return `<p>${linkifyMessageText(message.text || "Вам отправили подарок.")}</p>`;
  return `<div class="gift-message-card"><span class="gift-message-glow"></span><span class="gift-message-emoji">${gift.art || gift.emoji}</span><strong>${escapeHTML(gift.name)}</strong><small>Подарок от ${escapeHTML(message.senderName || "пользователя Azerta")}</small><span class="gift-message-price">⭐ ${gift.price}</span></div>`;
}

function draftStorageKey(chatId) {
  return `azerta:draft:${currentUser.uid}:${chatId}`;
}

function saveCurrentDraft() {
  if (!currentUser || !activeChat) return;
  const key = draftStorageKey(activeChat);
  if (messageInput.value) localStorage.setItem(key, messageInput.value);
  else localStorage.removeItem(key);
}

function restoreDraft(chatId) {
  messageInput.value = currentUser ? localStorage.getItem(draftStorageKey(chatId)) || "" : "";
  resizeMessageInput();
}

async function copyMessageText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const field = document.createElement("textarea");
      field.value = text;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (!copied) throw new Error("Браузер не разрешил копирование.");
    }
    showToast("Текст сообщения скопирован.");
  } catch (error) {
    console.error("Не удалось скопировать текст сообщения.", error);
    showToast("Не удалось скопировать текст. Проверьте разрешение браузера на буфер обмена.", "error");
  }
}

function insertQuotedReply(senderName, text) {
  const quote = `> ${senderName}: ${text.replace(/\s+/g, " ").slice(0, 240)}\n`;
  messageInput.value = `${quote}${messageInput.value}`.slice(0, messageInput.maxLength);
  resizeMessageInput();
  messageInput.focus();
  updateTyping();
  saveCurrentDraft();
}

function speakMessage(text) {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    showToast("Озвучивание не поддерживается этим браузером.", "error");
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ru-RU";
  window.speechSynthesis.speak(utterance);
}

function openMessageSearch() {
  $("#chatSearchBar").classList.remove("hidden");
  $("#chatSearchInput").focus();
  $("#chatSearchInput").select();
}

function closeMessageSearch() {
  $("#chatSearchInput").value = "";
  $("#chatSearchBar").classList.add("hidden");
  messageSearchResults = [];
  messageSearchIndex = -1;
  updateMessageSearch();
}

function updateMessageSearch() {
  const needle = $("#chatSearchInput").value.trim().toLocaleLowerCase("ru");
  const rows = [...messagesElement.querySelectorAll(".message-row")];
  messageSearchResults = needle
    ? rows.filter((row) => row.querySelector(".message-bubble")?.textContent.toLocaleLowerCase("ru").includes(needle))
    : [];
  if (messageSearchResults.length && messageSearchIndex < 0) messageSearchIndex = 0;
  if (messageSearchIndex >= messageSearchResults.length) messageSearchIndex = messageSearchResults.length - 1;
  rows.forEach((row) => {
    row.classList.toggle("search-match", messageSearchResults.includes(row));
    row.classList.toggle("search-current", messageSearchResults[messageSearchIndex] === row);
  });
  $("#chatSearchCount").textContent = needle
    ? `${messageSearchResults.length ? Math.max(messageSearchIndex + 1, 1) : 0}/${messageSearchResults.length}`
    : "";
}

function moveMessageSearch(direction) {
  if (!messageSearchResults.length) return;
  messageSearchIndex = (messageSearchIndex + direction + messageSearchResults.length) % messageSearchResults.length;
  messageSearchResults[messageSearchIndex].scrollIntoView({ behavior: "smooth", block: "center" });
  updateMessageSearch();
}

function updateJumpToLatestButton() {
  const distanceFromBottom = messagesElement.scrollHeight - messagesElement.scrollTop - messagesElement.clientHeight;
  $("#jumpToLatestButton").classList.toggle("hidden", distanceFromBottom < 140 || !activeChat);
}

function bytesToBase64(bytes) {
  let binary = "";
  const stride = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += stride) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + stride));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function disposeMediaCacheForMessage(parentCollection, parentId, messageId) {
  const prefix = `${parentCollection}/${parentId}/${messageId}/`;
  for (const [key, cachedMedia] of mediaObjectUrlCache) {
    if (!key.startsWith(prefix)) continue;
    Promise.resolve(cachedMedia).then((url) => URL.revokeObjectURL(url), () => {});
    mediaObjectUrlCache.delete(key);
  }
}

function loadChunkedAsset(cacheKey, chunksRef, expectedCount, mimeType) {
  if (!mediaObjectUrlCache.has(cacheKey)) {
    const loadTask = (async () => {
      if (!expectedCount) throw new Error("Вложение неполное или недоступно.");
      const parts = [];
      for (let offset = 0; offset < expectedCount; offset += 4) {
        const indexes = Array.from({ length: Math.min(4, expectedCount - offset) }, (_, index) => offset + index);
        const snapshots = await Promise.all(indexes.map((index) => getDoc(doc(chunksRef, String(index)))));
        snapshots.forEach((snapshot, position) => {
          if (!snapshot.exists() || snapshot.data().index !== indexes[position]) {
            throw new Error("Вложение неполное или недоступно.");
          }
          parts.push(base64ToBytes(snapshot.data().data));
        });
      }
      return URL.createObjectURL(new Blob(parts, { type: mimeType }));
    })();
    mediaObjectUrlCache.set(cacheKey, loadTask);
    loadTask.catch(() => {
      if (mediaObjectUrlCache.get(cacheKey) === loadTask) mediaObjectUrlCache.delete(cacheKey);
    });
  }
  return mediaObjectUrlCache.get(cacheKey);
}

function loadFirestoreMedia(element) {
  const {
    mediaChatId: chatId,
    mediaParentId: parentId,
    mediaCollection: parentCollection = "chats",
    mediaMessageId: messageId,
    mediaKind: kind
  } = element.dataset;
  const containerId = parentId || chatId;
  const cacheKey = `${parentCollection}/${containerId}/${messageId}/${kind}`;
  const expectedCount = Number(element.dataset.mediaChunkCount);
  const mimeType = element.dataset.mediaMime || (kind === "image" ? "image/jpeg" : "application/octet-stream");
  return loadChunkedAsset(cacheKey, collection(db, parentCollection, containerId, "messages", messageId, "chunks"), expectedCount, mimeType);
}

async function hydrateFirestoreMedia(element, resumePlayback = false) {
  if (element.dataset.mediaLoaded === "true") return;
  if (resumePlayback) element.dataset.playAfterLoad = "true";
  const url = await loadFirestoreMedia(element);
  if (!element.isConnected || element.dataset.mediaChatId !== activeChat) return;
  element.src = url;
  element.dataset.mediaLoaded = "true";
  if (element instanceof HTMLMediaElement) element.load();
  if (element.dataset.playAfterLoad === "true" && element instanceof HTMLMediaElement) {
    delete element.dataset.playAfterLoad;
    await element.play();
  }
}

function observeFirestoreMedia() {
  mediaObserver?.disconnect();
  const mediaElements = messagesElement.querySelectorAll("[data-firestore-media]");
  const startLoading = (element) => {
    hydrateFirestoreMedia(element).catch((error) => {
      console.error("Не удалось прочитать вложение из Firestore.", error);
      showToast(`Не удалось загрузить вложение: ${friendlyAuthError(error)}`, "error");
    });
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        startLoading(entry.target);
      });
    }, { root: messagesElement, rootMargin: "160px" });
    mediaObserver = observer;
    mediaElements.forEach((element) => observer.observe(element));
  } else {
    mediaElements.forEach(startLoading);
  }
  mediaElements.forEach((element) => {
    if (!(element instanceof HTMLMediaElement)) return;
    element.addEventListener("play", () => {
      if (element.dataset.mediaLoaded === "true") return;
      element.pause();
      hydrateFirestoreMedia(element, true).catch((error) => {
        console.error("Не удалось подготовить воспроизведение вложения.", error);
        showToast(`Не удалось воспроизвести вложение: ${friendlyAuthError(error)}`, "error");
      });
    });
  });
}

async function sendMessage(event) {
  event.preventDefault();
  if (activeChannel && !canPostActiveChannel()) {
    showToast("У вас нет права публиковать в этом канале.", "error");
    return;
  }
  const text = messageInput.value.trim();
  if (!activeChat || !text) return;
  const botChat = ["bot", "customBot", "support"].includes(activeChatData?.type) ? { ...activeChatData } : null;
  messageInput.value = "";
  resizeMessageInput();
  const saved = await saveMessage({ text });
  saveCurrentDraft();
  clearTyping();
  if (saved && botChat) {
    if (botChat.type !== "support") {
      const reply = botChat.type === "customBot" ? getCustomBotReply(botChat, text) : getBotReply(text);
      const identity = botChat.type === "customBot"
        ? { nickname: botChat.botNickname, name: botChat.title }
        : null;
      setTimeout(() => saveBotReply(botChat.id, reply, identity), 450);
    }
  }
}

async function saveBotReply(chatId, text, identity = null) {
  const parentRef = doc(db, "chats", chatId);
  const messageRef = doc(collection(parentRef, "messages"));
  const senderId = identity?.nickname || "azerta-bot";
  const senderName = identity?.name || "Azerta Бот";
  const message = {
    senderId,
    senderName,
    text,
    imageURL: "",
    mediaURL: "",
    mediaType: "",
    messageKind: "",
    circleTheme: "",
    imageChunkCount: 0,
    imageMimeType: "",
    mediaChunkCount: 0,
    mediaMimeType: "",
    duration: 0,
    mediaReady: true,
    createdAt: serverTimestamp(),
    readBy: [currentUser.uid],
    hiddenFor: [],
    deleted: false
  };
  const batch = writeBatch(db);
  batch.set(messageRef, message);
  batch.update(parentRef, {
    lastMessage: { text, senderId, senderName, mediaType: "", messageKind: "" },
    lastMessageId: messageRef.id,
    lastSenderId: senderId,
    updatedAt: serverTimestamp()
  });
  try {
    await batch.commit();
  } catch (error) {
    console.error("Не удалось сохранить ответ бота.", error);
    showToast(`Бот не смог ответить: ${friendlyAuthError(error)}`, "error");
  }
}

async function saveMessage(...args) {
  const chatId = activeChat, isChannel = Boolean(activeChannel);
  const saved = await saveMessageRaw(...args);
  if (saved && !isChannel) window.azertaNotify?.({ chatId });
  return saved;
}

async function saveMessageRaw({
  text = "",
  imageURL = "",
  mediaURL = "",
  mediaType = "",
  messageKind = "",
  circleTheme = "",
  duration = 0,
  assetBlob = null,
  assetKind = "",
  fileName = "",
  senderId = currentUser.uid,
  senderName = currentProfile.name,
  onProgress = () => {}
}) {
  if (!activeChat || (!text && !imageURL && !mediaURL && !assetBlob)) return;
  const isChannel = activeChannel;
  const chatId = activeChat;
  const channelId = activeChannelId;
  const otherIds = isChannel ? [] : (activeChatData?.participants || []).filter((uid) => uid !== currentUser.uid);
  const isBotChat = ["bot", "customBot", "support"].includes(activeChatData?.type);
  if (!isChannel && !otherIds.length && !isBotChat) return;
  const parentCollection = isChannel ? "channels" : "chats";
  const parentId = isChannel ? channelId : chatId;
  const parentRef = doc(db, parentCollection, parentId);
  const messageCollection = collection(db, parentCollection, parentId, "messages");
  const messageRef = doc(messageCollection);
  const chunksCollection = collection(db, parentCollection, parentId, "messages", messageRef.id, "chunks");
  let assetChunks = [];
  let parentCreated = false;
  try {
    const isImage = assetKind === "image";
    assetChunks = assetBlob ? await encodeMediaChunks(assetBlob, onProgress) : [];
    if (assetBlob && !assetChunks.length) throw new Error("Выбран пустой файл.");
    const messageData = {
      senderId,
      senderName,
      text,
      imageURL,
      mediaURL,
      mediaType,
      messageKind,
      fileName: mediaType === "file" ? fileName.slice(0, 180) : "",
      circleTheme: mediaType === "video-circle" ? circleTheme : "",
      imageChunkCount: isImage ? assetChunks.length : 0,
      imageMimeType: isImage ? assetBlob.type || "image/jpeg" : "",
      mediaChunkCount: assetBlob && !isImage ? assetChunks.length : 0,
      mediaMimeType: assetBlob && !isImage ? assetBlob.type || "application/octet-stream" : "",
      duration,
      mediaReady: !assetBlob,
      createdAt: serverTimestamp(),
      readBy: [currentUser.uid],
      hiddenFor: [],
      deleted: false
    };
    const lastMessage = {
      text: text || "",
      imageURL: imageURL || (isImage ? "firestore-media" : ""),
      mediaType,
      messageKind,
      fileName: mediaType === "file" ? fileName.slice(0, 180) : "",
      senderId,
      senderName
    };
    const updateChat = (batch) => {
      if (isChannel) {
        batch.update(parentRef, { lastMessage, updatedAt: serverTimestamp() });
        return;
      }
      const updates = {
        lastMessage,
        lastMessageId: messageRef.id,
        lastSenderId: senderId,
        [`lastMessagesByUid.${senderId}`]: messageRef.id,
        updatedAt: serverTimestamp(),
        [`unread.${currentUser.uid}`]: 0
      };
      if (activeChatData?.type === "support") {
        const ownerUid = activeChatData.participants?.find((uid) => uid === senderId) || activeChatData.participants?.[0];
        if (ownerUid) updates[`unread.${ownerUid}`] = increment(1);
      }
      otherIds.forEach((uid) => { updates[`unread.${uid}`] = increment(1); });
      batch.update(parentRef, updates);
    };

    if (assetChunks.length) {
      const messageBatch = writeBatch(db);
      messageBatch.set(messageRef, messageData);
      await messageBatch.commit();
      parentCreated = true;

      for (let offset = 0; offset < assetChunks.length; offset += FIRESTORE_MEDIA_BATCH_CHUNKS) {
        const batch = writeBatch(db);
        const group = assetChunks.slice(offset, offset + FIRESTORE_MEDIA_BATCH_CHUNKS);
        group.forEach((data, index) => {
          const chunkIndex = offset + index;
          batch.set(doc(chunksCollection, String(chunkIndex)), {
            index: chunkIndex,
            data
          });
        });
        await batch.commit();
        onProgress(80 + Math.round((offset + group.length) / assetChunks.length * 10));
      }

      const finalizeBatch = writeBatch(db);
      finalizeBatch.update(messageRef, { mediaReady: true });
      updateChat(finalizeBatch);
      await finalizeBatch.commit();
    } else {
      const batch = writeBatch(db);
      batch.set(messageRef, messageData);
      updateChat(batch);
      await batch.commit();
    }
    onProgress(100);
    return messageRef;
  } catch (error) {
    console.error("Firestore не сохранил сообщение.", error);
    if (parentCreated) {
      try {
        const cleanupBatch = writeBatch(db);
        cleanupBatch.update(messageRef, {
          text: "",
          imageURL: "",
          mediaURL: "",
          fileName: "",
          imageChunkCount: 0,
          imageMimeType: "",
          mediaChunkCount: 0,
          mediaMimeType: "",
          deleted: true
        });
        assetChunks.forEach((_, index) => {
          cleanupBatch.delete(doc(chunksCollection, String(index)));
        });
        await cleanupBatch.commit();
      } catch (cleanupError) {
        console.error("Не удалось очистить незавершённое вложение.", cleanupError);
      }
    }
    showToast(`Сообщение не отправлено: ${friendlyAuthError(error)}`, "error");
    if (text) {
      messageInput.value = text;
      resizeMessageInput();
    }
  }
}

async function deleteMessage(messageId, forEveryone) {
  if (!activeChat) return;
  const parentCollection = activeChannel ? "channels" : "chats";
  const parentId = activeChannel ? activeChannelId : activeChat;
  const messageRef = doc(db, parentCollection, parentId, "messages", messageId);
  const chunksCollection = collection(db, parentCollection, parentId, "messages", messageId, "chunks");
  try {
    const message = await getDoc(messageRef);
    if (!message.exists()) return;
    const data = message.data();
    if (forEveryone) {
      if (data.senderId !== currentUser.uid) return;
      const batch = writeBatch(db);
      batch.update(messageRef, {
        text: "",
        imageURL: "",
        mediaURL: "",
        fileName: "",
        imageChunkCount: 0,
        imageMimeType: "",
        mediaChunkCount: 0,
        mediaMimeType: "",
        deleted: true
      });
      const chunkCount = Math.max(data.imageChunkCount || 0, data.mediaChunkCount || 0);
      for (let index = 0; index < chunkCount; index += 1) {
        batch.delete(doc(chunksCollection, String(index)));
      }
      await batch.commit();
      await window.azertaPurge?.(parentCollection, parentId, messageId);
      disposeMediaCacheForMessage(parentCollection, parentId, messageId);
      showToast("Сообщение удалено у всех.");
    } else {
      await updateDoc(messageRef, { hiddenFor: arrayUnion(currentUser.uid) });
      showToast(activeChannel ? "Сообщение скрыто у вас." : "Сообщение удалено из вашего чата.");
    }
  } catch (error) {
    showToast(`Не удалось удалить сообщение: ${friendlyAuthError(error)}`, "error");
  }
}

function resizeMessageInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 140)}px`;
}

function updateTyping() {
  if (!activeChat || activeChannel) return;
  const typingRef = doc(db, "chats", activeChat, "typing", currentUser.uid);
  setDoc(typingRef, { updatedAt: serverTimestamp() }).catch((error) => console.warn("Не удалось обновить статус набора текста.", error));
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => clearTyping(), 2300);
}

function clearTyping() {
  clearTimeout(typingTimer);
  if (!activeChat || !currentUser || activeChannel) return;
  deleteDoc(doc(db, "chats", activeChat, "typing", currentUser.uid))
    .catch((error) => console.warn("Не удалось сбросить статус набора текста.", error));
}

function uploadImage(file) {
  if (!activeChat || !file || (activeChannel && !canPostActiveChannel())) return;
  if (!file.size) {
    showToast("Выбран пустой файл.", "error");
    return;
  }
  if (!file.type.startsWith("image/")) {
    showToast("Выберите изображение.", "error");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast("Размер изображения должен быть не больше 10 МБ.", "error");
    return;
  }
  uploadChatMedia(file, { imageURL: true, fileName: file.name });
}

function uploadDocumentFile(file) {
  if (!file) return;
  if (!file.size) {
    showToast("Выбран пустой файл.", "error");
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    showToast("Файл должен быть не больше 25 МБ.", "error");
    return;
  }
  if (!activeChat || (activeChannel && !canPostActiveChannel())) {
    showToast("Сначала откройте чат, где можно отправлять файлы.", "error");
    return;
  }
  uploadChatMedia(file, { mediaType: "file", fileName: file.name || "azerta-file" });
}

async function uploadVideo(file) {
  if (!file) return;
  if (!file.type.startsWith("video/")) {
    showToast("Выберите видеофайл.", "error");
    return;
  }
  if (!file.size) {
    showToast("Выбран пустой файл.", "error");
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    showToast("Видео должно быть не больше 25 МБ.", "error");
    return;
  }
  if (!activeChat || (activeChannel && !canPostActiveChannel())) {
    showToast("Сначала откройте чат, где можно отправлять сообщения.", "error");
    return;
  }
  try {
    const duration = await probeVideoDuration(file);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 600) {
      throw new Error("Видео должно длиться не более 10 минут.");
    }
    await uploadChatMedia(file, { mediaType: "video", duration, fileName: file.name });
  } catch (error) {
    showToast(error.message || `Не удалось отправить видео: ${friendlyAuthError(error)}`, "error");
  } finally {
    imageInput.value = "";
  }
}

function encodeMediaChunks(blob, onProgress) {
  const chunks = [];
  const count = Math.ceil(blob.size / FIRESTORE_MEDIA_CHUNK_SIZE);
  return (async () => {
    for (let index = 0; index < count; index += 1) {
      const start = index * FIRESTORE_MEDIA_CHUNK_SIZE;
      const end = Math.min(blob.size, start + FIRESTORE_MEDIA_CHUNK_SIZE);
      const bytes = new Uint8Array(await blob.slice(start, end).arrayBuffer());
      chunks.push(bytesToBase64(bytes));
      onProgress(Math.round((index + 1) / count * 80));
    }
    return chunks;
  })();
}

async function uploadChatMedia(blob, { imageURL = false, mediaType = "", duration = 0, fileName = "", circleTheme = "" } = {}) {
  const chatId = activeChat;
  if (!chatId) return;
  if (!blob.size) {
    showToast("Запись пустая. Запишите сообщение ещё раз.", "error");
    return;
  }
  if (blob.size > 25 * 1024 * 1024) {
    showToast("Размер файла должен быть не больше 25 МБ.", "error");
    return;
  }
  const progressBar = uploadStatus.querySelector(".upload-track i");
  const progressText = uploadStatus.querySelector("strong");
  uploadStatus.classList.remove("hidden");
  uploadStatus.querySelector("span").textContent = imageURL
    ? `Сохранение ${fileName}`
    : mediaType === "video" || mediaType === "file"
      ? `Сохранение ${fileName || (mediaType === "file" ? "файла" : "видео")}`
      : "Сохранение записи";
  progressBar.style.width = "0%";
  progressText.textContent = "0%";
  await saveMessage({
    assetBlob: blob,
    assetKind: imageURL ? "image" : mediaType,
    mediaType: imageURL ? "" : mediaType,
    fileName,
    circleTheme,
    duration,
    onProgress(percent) {
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${percent}%`;
    }
  });
  uploadStatus.classList.add("hidden");
  if (imageURL || mediaType === "video" || mediaType === "file") imageInput.value = "";
}

function startMediaRecording(kind) {
  if (!activeChat || (activeChannel && !canPostActiveChannel()) || mediaRecorder || mediaPermissionPending) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showToast("Запись не поддерживается этим браузером. Откройте Azerta в актуальном браузере по HTTPS.", "error");
    return;
  }
  recordingKind = kind;
  recordingChatId = activeChat;
  mediaPermissionPending = true;
  const constraints = kind === "video-circle"
    ? { audio: true, video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } }
    : { audio: true, video: false };
  navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
    recordingStream = stream;
    recordingChunks = [];
    pendingMediaRecording = null;
    const isVideo = kind === "video-circle";
    $("#recordingEyebrow").textContent = isVideo ? "ВИДЕОКРУЖОК" : "ГОЛОСОВОЕ СООБЩЕНИЕ";
    $("#recordingTitle").textContent = isVideo ? "Запись видеокружка" : "Запись голосового";
    $("#recordingPreview").classList.toggle("hidden", !isVideo);
    $("#recordingWave").classList.toggle("hidden", isVideo);
    $("#recordingPreview").controls = false;
    $("#recordingPreview").muted = true;
    $("#recordingPreview").srcObject = isVideo ? stream : null;
    $("#recordingPlayback").classList.add("hidden");
    $("#recordingPlayback").removeAttribute("src");
    $("#recordingStatus").textContent = isVideo ? "00:00 · смотрите в камеру" : "00:00 · говорите после сигнала";
    $("#stopRecording").classList.remove("hidden");
    $("#stopRecording").textContent = "Стоп";
    $("#sendRecording").classList.add("hidden");
    mediaRecorderDialog.classList.remove("hidden");
    try {
      const preferredType = isVideo ? "video/webm;codecs=vp8,opus" : "audio/webm;codecs=opus";
      const options = isVideo
        ? { audioBitsPerSecond: 96000, videoBitsPerSecond: 1000000 }
        : { audioBitsPerSecond: 64000 };
      if (MediaRecorder.isTypeSupported(preferredType)) options.mimeType = preferredType;
      mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) recordingChunks.push(event.data);
      };
      mediaRecorder.onerror = () => {
        cancelMediaRecording();
        showToast("Не удалось записать сообщение. Проверьте разрешения браузера и попробуйте ещё раз.", "error");
      };
      mediaRecorder.onstop = finishMediaRecording;
      recordingStartedAt = Date.now();
      mediaRecorder.start(250);
      if (activeChat === recordingChatId) {
        setDoc(doc(db, "chats", recordingChatId, "typing", currentUser.uid), {
          updatedAt: serverTimestamp(),
          recording: kind
        }).catch((error) => console.warn("Не удалось обновить статус записи.", error));
      }
      recordingTimer = setInterval(updateRecordingClock, 250);
      updateRecordingClock();
    } catch (error) {
      cancelMediaRecording();
      console.error("Не удалось записать сообщение.", error);
      showToast(`Не удалось начать запись: ${friendlyAuthError(error)}`, "error");
    }
  }).catch((error) => {
      console.error("Не удалось получить устройства для записи.", error);
      showToast(["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError", "OverconstrainedError"].includes(error.name)
        ? friendlyDeviceError(error, kind === "video-circle" ? "видеокружка" : "голосового сообщения")
        : `Не удалось включить запись: ${friendlyAuthError(error)}`, "error");
  }).finally(() => {
    mediaPermissionPending = false;
  });
}

function updateRecordingClock() {
  const seconds = Math.floor((Date.now() - recordingStartedAt) / 1000);
  const maximum = recordingKind === "video-circle" ? 60 : 120;
  $("#recordingStatus").textContent = `${formatDuration(seconds)} · максимум ${formatDuration(maximum)}`;
  if (seconds >= maximum && mediaRecorder?.state === "recording") stopMediaRecording();
}

function stopMediaRecording() {
  if (mediaRecorder?.state === "recording") mediaRecorder.stop();
  clearInterval(recordingTimer);
  recordingTimer = null;
  $("#stopRecording").classList.add("hidden");
}

function finishMediaRecording() {
  const isVideo = recordingKind === "video-circle";
  if (recordingChatId) deleteDoc(doc(db, "chats", recordingChatId, "typing", currentUser.uid)).catch(() => {});
  const duration = Math.max(1, Math.round((Date.now() - recordingStartedAt) / 1000));
  const blob = new Blob(recordingChunks, { type: mediaRecorder?.mimeType || (isVideo ? "video/webm" : "audio/webm") });
  const recordingURL = URL.createObjectURL(blob);
  if (recordingStream) recordingStream.getTracks().forEach((track) => track.stop());
  recordingStream = null;
  $("#recordingPreview").srcObject = null;
  $("#recordingPreview").controls = isVideo;
  if (isVideo) {
    $("#recordingPreview").src = recordingURL;
    $("#recordingPreview").muted = false;
  } else {
    $("#recordingPlayback").src = recordingURL;
    $("#recordingPlayback").classList.remove("hidden");
  }
  if (!blob.size) {
    URL.revokeObjectURL(recordingURL);
    showToast("Запись не получилась. Попробуйте ещё раз.", "error");
    cancelMediaRecording();
    return;
  }
  pendingMediaRecording = { blob, duration, mediaType: recordingKind, url: recordingURL };
  mediaRecorder = null;
  recordingChunks = [];
  $("#recordingStatus").textContent = `${formatDuration(duration)} · прослушайте или посмотрите запись`;
  $("#sendRecording").classList.remove("hidden");
}

function cancelMediaRecording() {
  clearInterval(recordingTimer);
  recordingTimer = null;
  if (recordingChatId) deleteDoc(doc(db, "chats", recordingChatId, "typing", currentUser.uid)).catch(() => {});
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.onstop = null;
    mediaRecorder.stop();
  }
  mediaRecorder = null;
  recordingStream?.getTracks().forEach((track) => track.stop());
  recordingStream = null;
  recordingChunks = [];
  if (pendingMediaRecording?.url) URL.revokeObjectURL(pendingMediaRecording.url);
  pendingMediaRecording = null;
  recordingChatId = null;
  $("#recordingPreview").srcObject = null;
  $("#recordingPreview").removeAttribute("src");
  $("#recordingPlayback").pause();
  $("#recordingPlayback").removeAttribute("src");
  mediaRecorderDialog.classList.add("hidden");
}

function sendMediaRecording() {
  if (!pendingMediaRecording) return;
  const recording = pendingMediaRecording;
  if (recordingChatId !== activeChat) {
    showToast("Вы перешли в другой чат. Запишите сообщение заново.", "error");
    cancelMediaRecording();
    return;
  }
  if (recording.blob.size >= 25 * 1024 * 1024) {
    showToast("Запись слишком большая. Попробуйте записать покороче.", "error");
    return;
  }
  pendingMediaRecording = null;
  mediaRecorderDialog.classList.add("hidden");
  uploadChatMedia(recording.blob, {
    mediaType: recording.mediaType,
    duration: recording.duration,
    circleTheme: recording.mediaType === "video-circle" ? currentProfile.appearance?.circleTheme || "bunny" : ""
  });
  URL.revokeObjectURL(recording.url);
  recordingChatId = null;
}

function showImage(url) {
  $("#viewerImage").src = url;
  imageViewer.classList.remove("hidden");
}

function hideImage() {
  imageViewer.classList.add("hidden");
  $("#viewerImage").src = "";
}

function listenForCalls() {
  callListUnsubscribe?.();
  const callsQuery = query(collection(db, "calls"), where("participants", "array-contains", currentUser.uid));
  callListUnsubscribe = onSnapshot(callsQuery, async (snapshot) => {
    callHistoryData = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderMobileCalls();
    // звонящий отменил вызов до ответа
    if (callState?.incoming && !callState.peer && snapshot.docs.find((item) => item.id === callState.id)?.data().status !== "ringing") {
      incomingCall.classList.add("hidden");
      finishCall();
    }
    // старые зависшие вызовы (старше 90 с) не должны перекрывать новые
    const age = (item) => Date.now() - (item.data().createdAt?.toMillis?.() ?? Date.now());
    const ringing = snapshot.docs
      .filter((item) => item.data().calleeId === currentUser.uid && item.data().status === "ringing" && age(item) < 600000)
      .sort((x, y) => age(x) - age(y))[0];
    window.azertaCaller = ringing?.data().callerId || window.azertaCaller;
    if (ringing && !callState) {
      const data = ringing.data();
      const caller = await getDirectoryUser(data.callerId);
      if (callState) return;
      callState = { id: ringing.id, data, person: caller, incoming: true };
        $("#incomingTitle").textContent = caller.name || "Пользователь Azerta";
      $("#incomingAvatar").innerHTML = avatarMarkup(caller);
      $("#incomingKind").textContent = data.kind === "video" ? "ВИДЕО" : "АУДИО";
      incomingCall.classList.remove("hidden");
      startCallSound();
    }
  }, (error) => {
    console.error("Не удалось подписаться на входящие звонки.", error);
    showToast(`Не удаётся получать звонки: ${friendlyAuthError(error)}`, "error");
  });
}

function startCallSound() {
  stopCallSound();
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const playTone = () => {
      if (context.state === "closed") return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = [660, 880, 440, 990][Number((localStorage.getItem("azerta-ring-" + window.azertaCaller) ?? localStorage.getItem("azerta-ring"))) || 0];
      if ((localStorage.getItem("azerta-ring-" + window.azertaCaller) ?? localStorage.getItem("azerta-ring")) === "3") oscillator.frequency.linearRampToValueAtTime(1320, context.currentTime + 0.4);
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.45);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.46);
    };
    playTone();
    callSoundTimer = setInterval(playTone, 1700);
    callState.ringAudioContext = context;
  } catch (error) {
    console.warn("Звук входящего звонка недоступен.", error);
  }
}

function stopCallSound() {
  clearInterval(callSoundTimer);
  callSoundTimer = null;
  if (callState?.ringAudioContext && callState.ringAudioContext.state !== "closed") {
    callState.ringAudioContext.close().catch((error) => console.warn("Не удалось выключить звук звонка.", error));
    callState.ringAudioContext = null;
  }
}

function installPeerConnection(call) {
  const pc = new RTCPeerConnection(callConfiguration);
  call.peer = pc;
  let diag = $("#callDiag");
  if (!diag) {
    diag = document.createElement("small");
    diag.id = "callDiag";
    $(".active-call-info").append(diag);
  }
  let relay = false;
  const report = () => {
    diag.textContent = `TURN: ${relay ? "есть" : pc.iceGatheringState === "complete" ? "НЕ отвечает" : "проверка"} · связь: ${pc.iceConnectionState} · отправлено: ${call.sent || 0} · получено: ${call.got || 0}`;
  };
  pc.addEventListener("icecandidate", (event) => { if (event.candidate?.candidate.includes(" typ relay")) relay = true; report(); });
  pc.addEventListener("icegatheringstatechange", report);
  pc.addEventListener("iceconnectionstatechange", report);
  report();
  call.localStream.getTracks().forEach((track) => pc.addTrack(track, call.localStream));
  pc.ontrack = (event) => {
    const stream = event.streams[0];
    if (!stream) return;
    call.remoteStream = stream;
    if (call.kind === "video") {
      $("#remoteVideo").muted = true;
      $("#remoteVideo").srcObject = stream;
      $("#remoteAudio").srcObject = stream;
      $("#remoteVideo").classList.remove("hidden");
      $("#remoteAudioAvatar").classList.add("hidden");
    } else {
      $("#remoteAudio").srcObject = stream;
    }
    $("#remoteAudio").play().catch(() => {
      if (!call.audioPlaybackWarningShown) {
        call.audioPlaybackWarningShown = true;
        showToast("Нажмите на экран звонка, чтобы включить звук собеседника.", "error");
      }
    });
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected") {
      $("#callState").textContent = "НА СВЯЗИ";
      startCallDuration();
    } else if (pc.connectionState === "failed") {
      $("#callState").textContent = "НЕТ СВЯЗИ";
      showToast("Не удалось подключиться к звонку. Попробуйте ещё раз или проверьте сеть.", "error");
    }
  };
  const ticker = setInterval(() => (pc.signalingState === "closed" ? clearInterval(ticker) : report()), 1000);
  pc.onicecandidate = (event) => {
    if (!event.candidate || !call.id) return;
    const candidateType = call.incoming ? "answerCandidates" : "offerCandidates";
    addDoc(collection(db, "calls", call.id, candidateType), event.candidate.toJSON())
      .then(() => (call.sent = (call.sent || 0) + 1))
      .catch((error) => {
        console.error("Не удалось сохранить ICE-кандидат.", error);
        if (!call.candidateErrorShown) {
          call.candidateErrorShown = true;
          showToast(`Не удалось передать данные звонка: ${friendlyAuthError(error)}`, "error");
        }
      });
  };
  return pc;
}

async function beginCall(kind) {
  if (!activeChat || !activeChatData || activeChannel || callState) return;
  const otherUid = activeChatData.participants.find((uid) => uid !== currentUser.uid);
  try {
    const person = await getDirectoryUser(otherUid);
    const localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false
    });
    const callRef = doc(collection(db, "calls"));
    const participants = [currentUser.uid, otherUid];
    callState = { id: callRef.id, person, kind, localStream, incoming: false, peer: null, remoteStream: null };
    showActiveCall(person, kind, localStream);
    await setDoc(callRef, {
      callerId: currentUser.uid,
      calleeId: otherUid,
      participants,
      kind,
      status: "preparing",
      offer: null,
      answer: null,
      createdAt: serverTimestamp()
    });
    const peer = installPeerConnection(callState);
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    await updateDoc(callRef, {
      status: "ringing",
      offer: { type: peer.localDescription.type, sdp: peer.localDescription.sdp },
    });
    window.azertaNotify?.({ callId: callRef.id });
    setTimeout(() => {
      if (callState?.id === callRef.id && !callState.remoteDescriptionSet) {
        showToast("Собеседник не отвечает.");
        endCall();
      }
    }, 60000);
    callDocUnsubscribe = onSnapshot(callRef, async (snapshot) => {
      if (!snapshot.exists() || !callState || callState.id !== callRef.id) return;
      const data = snapshot.data();
      if (data.status === "ended" || data.status === "declined") {
        showToast(data.status === "declined" ? "Собеседник отклонил звонок." : "Звонок завершён.");
        finishCall(false);
        return;
      }
      if (data.answer && !callState.remoteDescriptionSet && peer.signalingState === "have-local-offer" && !callState.answering) {
        callState.answering = true;
        try {
          await peer.setRemoteDescription(data.answer);
          callState.remoteDescriptionSet = true;
          await flushQueuedCandidates();
          $("#callState").textContent = "ВЫЗОВ";
          listenForCandidates("answerCandidates");
        } catch (error) {
          showToast(`Не удалось установить соединение: ${friendlyAuthError(error)}`, "error");
          finishCall(true);
        }
      }
      if (data.status === "active") $("#callState").textContent = "СОЕДИНЕНИЕ";
    }, (error) => {
      showToast(`Ошибка сигнала звонка: ${friendlyAuthError(error)}`, "error");
      finishCall(false);
    });
  } catch (error) {
    if (callState) finishCall(false);
    console.error("Ошибка начала звонка.", error);
    showToast(["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError", "OverconstrainedError"].includes(error.name)
      ? friendlyDeviceError(error, kind === "video" ? "видеозвонка" : "звонка")
      : `Не удалось начать звонок: ${friendlyAuthError(error)}`, "error");
  }
}

function listenForCandidates(collectionName) {
  candidateUnsubscribe?.();
  if (!callState?.id) return;
  candidateUnsubscribe = onSnapshot(collection(db, "calls", callState.id, collectionName), (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type !== "added") return;
      const candidate = new RTCIceCandidate(change.doc.data());
      if (callState) callState.got = (callState.got || 0) + 1;
      const peer = callState?.peer;
      if (!peer || !callState) return;
      if (peer.remoteDescription) {
        peer.addIceCandidate(candidate).catch((error) => {
          console.error("Не удалось добавить ICE-кандидат собеседника.", error);
          if (!callState?.iceErrorShown) {
            callState.iceErrorShown = true;
            showToast(`Не удалось подключить собеседника: ${friendlyAuthError(error)}`, "error");
          }
        });
      } else {
        callState.queuedCandidates = [...(callState.queuedCandidates || []), candidate];
      }
    });
  }, (error) => {
    console.error("Не удалось получить ICE-кандидаты.", error);
    showToast(`Не удалось получить данные звонка: ${friendlyAuthError(error)}`, "error");
  });
}

async function flushQueuedCandidates() {
  if (!callState?.peer?.remoteDescription) return;
  const candidates = callState.queuedCandidates || [];
  callState.queuedCandidates = [];
  for (const candidate of candidates) {
    await callState.peer?.addIceCandidate(candidate).catch((error) => console.warn("Адрес пропущен", error));
  }
}

async function acceptCall() {
  if (!callState?.incoming) return;
  const call = callState;
  stopCallSound();
  incomingCall.classList.add("hidden");
  try {
    const localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: call.data.kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false
    });
    call.localStream = localStream;
    call.kind = call.data.kind;
    showActiveCall(call.person, call.kind, localStream);
    const peer = installPeerConnection(call);
    await peer.setRemoteDescription(call.data.offer);
    call.remoteDescriptionSet = true;
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    const callRef = doc(db, "calls", call.id);
    await updateDoc(callRef, {
      answer: { type: peer.localDescription.type, sdp: peer.localDescription.sdp },
      status: "active"
    });
    await flushQueuedCandidates();
    callDocUnsubscribe = onSnapshot(callRef, (snapshot) => {
      if (!snapshot.exists() || !callState || callState.id !== call.id) return;
      if (["ended", "declined"].includes(snapshot.data().status)) finishCall(false);
    }, (error) => {
      showToast(`Ошибка сигнала звонка: ${friendlyAuthError(error)}`, "error");
      finishCall(false);
    });
    listenForCandidates("offerCandidates");
  } catch (error) {
    console.error("Ошибка принятия звонка.", error);
    showToast(["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError", "OverconstrainedError"].includes(error.name)
      ? friendlyDeviceError(error, call.data.kind === "video" ? "видеозвонка" : "звонка")
      : `Не удалось принять звонок: ${friendlyAuthError(error)}`, "error");
    await updateDoc(doc(db, "calls", call.id), { status: "declined" }).catch((updateError) => console.warn("Не удалось отклонить звонок.", updateError));
    finishCall(false);
  }
}

async function declineCall() {
  if (!callState?.id) return;
  const id = callState.id;
  stopCallSound();
  await updateDoc(doc(db, "calls", id), { status: "declined" }).catch((error) => showToast(`Не удалось отклонить звонок: ${friendlyAuthError(error)}`, "error"));
  finishCall(false);
}

function showActiveCall(person, kind, localStream) {
  incomingCall.classList.add("hidden");
  activeCall.classList.remove("hidden");
  $("#callName").textContent = person.name || "Пользователь Azerta";
  $("#callAvatar").innerHTML = avatarMarkup(person);
  $("#callState").textContent = callState?.incoming ? "СОЕДИНЕНИЕ" : "ВЫЗОВ";
  $("#remoteVideo").classList.add("hidden");
  $("#remoteVideo").srcObject = null;
  $("#remoteAudio").srcObject = null;
  $("#remoteVideo").muted = false;
  $("#remoteAudioAvatar").classList.remove("hidden");
  $("#localVideo").srcObject = localStream;
  $("#localVideo").classList.toggle("hidden", kind !== "video");
  $("#cameraCall").classList.toggle("hidden", kind !== "video");
  $("#muteCall").classList.remove("is-muted");
  $("#cameraCall").classList.remove("is-muted");
}

function startCallDuration() {
  if (callDurationTimer) return;
  callStartedAt = Date.now();
  callDurationTimer = setInterval(() => {
    const seconds = Math.floor((Date.now() - callStartedAt) / 1000);
    $("#callDuration").textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }, 1000);
}

async function endCall() {
  const id = callState?.id;
  if (id) await updateDoc(doc(db, "calls", id), { status: "ended" }).catch((error) => console.warn("Не удалось обновить статус звонка.", error));
  finishCall(false);
}

function finishCall() {
  stopCallSound();
  callDocUnsubscribe?.();
  candidateUnsubscribe?.();
  callDocUnsubscribe = null;
  candidateUnsubscribe = null;
  clearInterval(callDurationTimer);
  callDurationTimer = null;
  if (callState?.peer) {
    callState.peer.ontrack = null;
    callState.peer.onicecandidate = null;
    callState.peer.close();
  }
  callState?.localStream?.getTracks().forEach((track) => track.stop());
  $("#localVideo").srcObject = null;
  $("#remoteVideo").srcObject = null;
  $("#remoteAudio").srcObject = null;
  incomingCall.classList.add("hidden");
  activeCall.classList.add("hidden");
  callState = null;
}

function toggleMute() {
  const track = callState?.localStream?.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $("#muteCall").classList.toggle("is-muted", !track.enabled);
  $("#muteCall").setAttribute("aria-label", track.enabled ? "Выключить микрофон" : "Включить микрофон");
}

function toggleCamera() {
  const track = callState?.localStream?.getVideoTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $("#cameraCall").classList.toggle("is-muted", !track.enabled);
  $("#cameraCall").setAttribute("aria-label", track.enabled ? "Выключить камеру" : "Включить камеру");
}

async function updatePresence(isOnline) {
  if (!currentUser) return;
  const patch = { isOnline, lastActive: serverTimestamp() };
  await Promise.all([
    updateDoc(doc(db, "users", currentUser.uid), patch),
    setDoc(doc(db, "userDirectory", currentUser.uid), patch, { merge: true })
  ]);
}

function logout() {
  updatePresence(false).catch((error) => console.warn("Не удалось обновить статус при выходе.", error))
    .finally(() => signOut(auth).catch((error) => showToast(`Не удалось выйти: ${friendlyAuthError(error)}`, "error")));
}

function setupEvents() {
  try {
    applyAppearancePreferences(readAppearancePreferences());
  } catch (error) {
    console.error("Не удалось загрузить локальные настройки оформления.", error);
    applyAppearancePreferences({ gradient: false, blur: 0, spectrum: false });
    showToast("Не удалось загрузить локальные настройки оформления.", "error");
  }
  const setupSettingsSearch = (inputId, rootId) => {
    const input = document.getElementById(inputId);
    const root = document.getElementById(rootId);
    if (!input || !root) return;
    input.addEventListener("input", () => {
      const queryText = input.value.trim().toLocaleLowerCase("ru");
      root.querySelectorAll(".mobile-setting-action, .setting-section, .x-box").forEach((item) => {
        item.classList.toggle("settings-search-hidden", Boolean(queryText) && !item.textContent.toLocaleLowerCase("ru").includes(queryText));
      });
    });
  };
  setupSettingsSearch("settingsSearchInput", "mobileSettingsPanel");
  setupSettingsSearch("desktopSettingsSearchInput", "appearanceDialog");
  restoreCustomFont().catch((error) => {
    console.error("Не удалось восстановить пользовательский шрифт.", error);
    showToast(`Не удалось восстановить пользовательский шрифт: ${error.message}`, "error");
  });
  document.querySelectorAll(".auth-tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
  authForm.addEventListener("submit", submitAuth);
  $("#googleSignIn").addEventListener("click", signInGoogle);
  $("#logoutButton").addEventListener("click", logout);
  $("#openSupportButton")?.addEventListener("click", () => {
    $("#profileMenu").classList.add("hidden");
    openSupportChat();
  });
  $("#mobileSupportButton")?.addEventListener("click", openSupportChat);
  $("#viewUnknownConversation")?.addEventListener("click", () => {
    $("#unknownContactWarning").classList.add("hidden");
  });
  $("#closeUnknownContactWarning")?.addEventListener("click", () => {
    $("#unknownContactWarning").classList.add("hidden");
  });
  $("#profileButton").addEventListener("click", () => $("#profileMenu").classList.toggle("hidden"));
  document.querySelectorAll(".mobile-nav-item").forEach((button) => {
    button.addEventListener("click", () => setMobileTab(button.dataset.mobileTab));
  });
  $("#emptyAddContactButton").addEventListener("click", openContactDialog);
  $("#addContactButton").addEventListener("click", openPlusMenu);
  $("#mobileAddContactButton").addEventListener("click", openPlusMenu);
  $("#floatingPlusButton").addEventListener("click", openPlusMenu);
  $("#conversationListSearch").addEventListener("input", filterConversationList);
  $("#clearConversationSearch").addEventListener("click", () => {
    $("#conversationListSearch").value = "";
    filterConversationList();
    $("#conversationListSearch").focus();
  });
  document.querySelectorAll("[data-plus-action]").forEach((button) => {
    button.addEventListener("click", () => {
      $("#plusMenuDialog").classList.add("hidden");
      if (button.dataset.plusAction === "create-channel") $("#channelDialog").classList.remove("hidden");
      if (button.dataset.plusAction === "create-group") $("#groupDialog").classList.remove("hidden");
      if (button.dataset.plusAction === "add-contact") openContactDialog();
      if (button.dataset.plusAction === "browse-channels") openChannelDirectory();
    });
  });
  $("#createStoryButton").addEventListener("click", openStoryDialog);
  $("#groupForm").addEventListener("submit", createGroup);
  $("#channelForm").addEventListener("submit", createChannel);
  $("#storyForm").addEventListener("submit", publishStory);
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => $(`#${button.dataset.closeDialog}`).classList.add("hidden"));
  });
  ["groupDialog", "channelDialog", "storyDialog", "plusMenuDialog", "channelDirectoryDialog"].forEach((id) => {
    $(`#${id}`).addEventListener("click", (event) => {
      if (event.target.id === id) event.currentTarget.classList.add("hidden");
    });
  });
  $("#closeStoryViewer").addEventListener("click", () => $("#storyViewer").classList.add("hidden"));
  $("#storyViewer").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.classList.add("hidden");
  });
  $("#mobileAppearanceButton").addEventListener("click", openAppearanceDialog);
  $("#mobileMiniAppsSettingsButton").addEventListener("click", openMiniAppsSettings);
  $("#openMiniAppsSettingsButton").addEventListener("click", openMiniAppsSettings);
  $("#closeMiniAppsSettings").addEventListener("click", () => $("#miniAppsSettingsDialog").classList.add("hidden"));
  $("#miniAppsSettingsDialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.classList.add("hidden");
  });
  $("#miniAppCreateForm").addEventListener("submit", createMiniApp);
  $("#customBotCreateForm").addEventListener("submit", createCustomBot);
  $("#ownedDirectoryItems").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-directory]");
    if (button) deleteOwnedDirectoryEntry(button.dataset.deleteDirectory, button.dataset.directoryId);
  });
  $("#closeMiniAppViewer").addEventListener("click", closeMiniAppViewer);
  $("#miniAppViewerDialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeMiniAppViewer();
  });
  $("#openStarsButton").addEventListener("click", openStarsDialog);
  $("#openChatGiftsButton").addEventListener("click", () => {
    $("#chatActionsMenu").classList.add("hidden");
    openStarsDialog();
  });
  $("#closeStarsDialog").addEventListener("click", () => starsDialog.classList.add("hidden"));
  $("#buyPremiumButton").addEventListener("click", buyAzertaPremium);
  $("#starTasksList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-claim-star-task]");
    if (button) claimStarTask(button.dataset.claimStarTask);
  });
  $("#starGiftCatalog").addEventListener("click", (event) => {
    const button = event.target.closest("[data-send-star-gift]");
    if (button) sendStarGift(button.dataset.sendStarGift);
  });
  $("#receivedGiftsList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-sell-star-gift]");
    if (!button) return;
    const giftId = button.dataset.sellStarGift;
    button.disabled = true;
    sellStarGift(giftId).finally(() => {
      if (button.isConnected && !soldGiftIds.has(giftId)) button.disabled = false;
    });
  });
  starsDialog.addEventListener("click", (event) => {
    if (event.target === starsDialog) starsDialog.classList.add("hidden");
  });
  $("#mobileLogoutButton").addEventListener("click", logout);
  $("#openAppearanceButton").addEventListener("click", openAppearanceDialog);
  $("#enableNotificationsButton").addEventListener("click", toggleBrowserNotifications);
  $("#closeAppearance").addEventListener("click", closeAppearanceDialog);
  $("#verifiedGrantForm").addEventListener("submit", grantVerifiedUser);
  $("#avatarImageInput").addEventListener("change", (event) => {
    uploadAppearanceImage(event.target.files?.[0], "avatar");
    event.target.value = "";
  });
  $("#videoBannerInput").addEventListener("change", (event) => {
    uploadVideoBanner(event.target.files?.[0]);
    event.target.value = "";
  });
  $("#removeVideoBannerButton").addEventListener("click", removeVideoBanner);
  $("#wallpaperImageInput").addEventListener("change", (event) => {
    uploadAppearanceImage(event.target.files?.[0], "wallpaper");
    event.target.value = "";
  });
  $("#wallpaperContactSelect").addEventListener("change", (event) => {
    appearanceWallpaperChatId = event.target.value;
    updateAppearanceWallpaper();
  });
  $("#accentColorPicker").addEventListener("input", (event) => applyAccent(event.target.value));
  $("#accentColorPicker").addEventListener("change", (event) => saveAccent(event.target.value));
  $("#gradientAppearanceToggle").addEventListener("change", (event) => saveAppearancePreferences({ gradient: event.target.checked }));
  $("#spectrumAppearanceToggle").addEventListener("change", (event) => saveAppearancePreferences({ spectrum: event.target.checked }));
  $("#appearanceBlurRange").addEventListener("input", (event) => saveAppearancePreferences({ blur: Number(event.target.value) }));
  $("#customFontInput").addEventListener("change", (event) => {
    chooseCustomFont(event.target.files?.[0]);
    event.target.value = "";
  });
  $("#removeCustomFontButton").addEventListener("click", removeCustomFont);
  document.querySelectorAll(".accent-swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => saveAccent(swatch.dataset.accent));
  });
  document.querySelectorAll("[data-circle-theme]").forEach((button) => {
    button.addEventListener("click", () => saveCircleTheme(button.dataset.circleTheme));
  });
  $("#removeAvatarButton").addEventListener("click", removeAvatar);
  $("#removeWallpaperButton").addEventListener("click", removeWallpaper);
  appearanceDialog.addEventListener("click", (event) => {
    if (event.target === appearanceDialog) closeAppearanceDialog();
  });
  $("#addContactButton").addEventListener("click", openContactDialog);
  $("#closeAddContact").addEventListener("click", closeContactDialog);
  addContactDialog.addEventListener("click", (event) => {
    if (event.target === addContactDialog) closeContactDialog();
  });
  $("#lookupContactButton").addEventListener("click", lookupContact);
  document.querySelectorAll("[data-directory-mode]").forEach((button) => {
    button.addEventListener("click", () => setDirectoryMode(button.dataset.directoryMode));
  });
  $("#publicDirectorySearchButton").addEventListener("click", searchPublicDirectory);
  $("#publicDirectorySearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchPublicDirectory();
    }
  });
  $("#publicDirectoryResults").addEventListener("click", (event) => {
    const button = event.target.closest("[data-directory-type]");
    if (button) openDirectoryEntry(button.dataset.directoryType, button.dataset.directoryId);
  });
  $("#addContactForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (document.querySelector("[data-directory-mode].active")?.dataset.directoryMode !== "people") return;
    if (!contactLookupUser) return lookupContact();
    const alias = $("#contactDisplayName").value.trim();
    if (!alias) {
      contactError.textContent = "Введите имя для списка чатов.";
      contactError.classList.remove("hidden");
      return;
    }
    await startChat(contactLookupUser.uid, alias);
  });
  contactNicknameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      lookupContact();
    }
  });
  contactNicknameInput.addEventListener("input", () => {
    clearTimeout(contactLookupTimer);
    contactLookupRequest += 1;
    $("#lookupContactButton").disabled = false;
    $("#lookupContactButton").textContent = "Проверить ник";
    $("#contactDisplayName").required = false;
    contactError.classList.add("hidden");
    contactLookupUser = null;
    contactPreview.classList.add("hidden");
    contactDisplayNameField.classList.add("hidden");
    $("#createContactChat").classList.add("hidden");
    if (normalizeNickname(contactNicknameInput.value).length >= 3) {
      contactLookupTimer = setTimeout(lookupContact, 650);
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".profile-button") && !event.target.closest(".profile-menu")) $("#profileMenu").classList.add("hidden");
  });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f" && activeChat) {
      event.preventDefault();
      openMessageSearch();
      return;
    }
    if (event.key === "Escape") {
      hideImage();
      $("#profileMenu").classList.add("hidden");
      $("#chatActionsMenu").classList.add("hidden");
      if (!mediaRecorderDialog.classList.contains("hidden")) cancelMediaRecording();
      if (!addContactDialog.classList.contains("hidden")) closeContactDialog();
      if (!appearanceDialog.classList.contains("hidden")) closeAppearanceDialog();
      starsDialog.classList.add("hidden");
      $("#stickerPicker").classList.add("hidden");
      $("#storyViewer").classList.add("hidden");
      $("#miniAppsSettingsDialog").classList.add("hidden");
      if (!$("#miniAppViewerDialog").classList.contains("hidden")) closeMiniAppViewer();
      ["groupDialog", "channelDialog", "storyDialog", "plusMenuDialog", "channelDirectoryDialog"].forEach((id) => $(`#${id}`).classList.add("hidden"));
    }
  });
  $("#messageForm").addEventListener("submit", sendMessage);
  messageInput.addEventListener("input", () => {
    resizeMessageInput();
    saveCurrentDraft();
    if (messageInput.value.trim()) updateTyping();
    else clearTyping();
  });
  messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("#messageForm").requestSubmit();
    }
  });
  messageInput.addEventListener("blur", clearTyping);
  imageInput.multiple = true;
  imageInput.addEventListener("change", async () => {
    const photos = [...(imageInput.files || [])].filter((item) => item.type.startsWith("image/"));
    const previewStrip = $("#photoPreviewStrip");
    if (photos.length) {
      previewStrip.replaceChildren();
      const previewUrls = photos.slice(0, 10).map((photo) => {
        const box = document.createElement("div");
        box.className = "photo-preview-item";
        const image = document.createElement("img");
        image.src = URL.createObjectURL(photo);
        image.alt = "Предпросмотр фото";
        box.append(image);
        previewStrip.append(box);
        return image.src;
      });
      previewStrip.classList.remove("hidden");
      setTimeout(() => {
        previewStrip.classList.add("hidden");
        previewUrls.forEach((url) => URL.revokeObjectURL(url));
        previewStrip.replaceChildren();
      }, 3000);
    }
    if (photos.length > 1) {
      const chat = activeChat;
      for (const photo of photos.slice(0, 10)) {
        if (activeChat !== chat) break; // не отправлять в другой чат
        await uploadImage(photo);
      }
      imageInput.value = "";
      return;
    }
    const file = imageInput.files?.[0];
    if (!file) return;
    if (file.type.startsWith("video/")) uploadVideo(file);
    else if (file.type.startsWith("image/")) uploadImage(file);
    else uploadDocumentFile(file);
  });
  $("#gifButton").addEventListener("click", () => $("#gifInput").click());
  $("#gifInput").addEventListener("change", () => {
    uploadGif($("#gifInput").files?.[0]);
    $("#gifInput").value = "";
  });
  $("#stickerGrid").innerHTML = STICKERS.map((emoji) => `<button type="button" class="sticker-option" data-sticker="${emoji}" aria-label="Стикер ${emoji}">${stickerHTML(emoji)}</button>`).join("");
  $("#stickerButton").addEventListener("click", () => $("#stickerPicker").classList.toggle("hidden"));
  $("#closeStickerPicker").addEventListener("click", () => $("#stickerPicker").classList.add("hidden"));
  $("#stickerGrid").querySelectorAll("[data-sticker]").forEach((button) => {
    button.addEventListener("click", () => sendSticker(button.dataset.sticker));
  });
  $("#voiceRecordButton").addEventListener("click", () => startMediaRecording("audio"));
  $("#videoCircleButton").addEventListener("click", () => startMediaRecording("video-circle"));
  $("#stopRecording").addEventListener("click", stopMediaRecording);
  $("#cancelRecording").addEventListener("click", cancelMediaRecording);
  $("#sendRecording").addEventListener("click", sendMediaRecording);
  $("#audioCallButton").addEventListener("click", () => beginCall("audio"));
  $("#videoCallButton").addEventListener("click", () => beginCall("video"));
  $("#acceptCall").addEventListener("click", acceptCall);
  $("#declineCall").addEventListener("click", declineCall);
  $("#hangupCall").addEventListener("click", endCall);
  activeCall.addEventListener("click", () => {
    if (callState?.remoteStream) {
      $("#remoteAudio").play().catch((error) => console.warn("Не удалось включить звук собеседника.", error));
    }
  });
  $("#muteCall").addEventListener("click", toggleMute);
  $("#cameraCall").addEventListener("click", toggleCamera);
  $("#mobileBack").addEventListener("click", () => {
    saveCurrentDraft();
    appView.classList.remove("chat-open");
    $("#chatScreen").classList.add("hidden");
    $("#welcomeScreen").classList.remove("hidden");
    stopChatListeners();
    activeChat = null;
    setMobileTab("chats");
    renderChatList();
  });
  $("#chatMoreButton").addEventListener("click", () => $("#chatActionsMenu").classList.toggle("hidden"));
  $("#changeChatWallpaperButton").addEventListener("click", openAppearanceDialog);
  $("#openChatAppearanceButton").addEventListener("click", openAppearanceDialog);
  $("#clearChatDraftButton").addEventListener("click", () => {
    messageInput.value = "";
    resizeMessageInput();
    saveCurrentDraft();
    $("#chatActionsMenu").classList.add("hidden");
    showToast("Черновик очищен.");
  });
  $("#searchChatButton").addEventListener("click", openMessageSearch);
  $("#closeChatSearch").addEventListener("click", closeMessageSearch);
  $("#chatSearchInput").addEventListener("input", () => {
    messageSearchIndex = 0;
    updateMessageSearch();
    messageSearchResults[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  $("#chatSearchInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      moveMessageSearch(event.shiftKey ? -1 : 1);
    }
    if (event.key === "Escape") closeMessageSearch();
  });
  $("#chatSearchPrevious").addEventListener("click", () => moveMessageSearch(-1));
  $("#chatSearchNext").addEventListener("click", () => moveMessageSearch(1));
  $("#jumpToLatestButton").addEventListener("click", () => {
    messagesElement.scrollTo({ top: messagesElement.scrollHeight, behavior: "smooth" });
  });
  messagesElement.addEventListener("scroll", updateJumpToLatestButton, { passive: true });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#chatActionsMenu") && !event.target.closest("#chatMoreButton")) {
      $("#chatActionsMenu").classList.add("hidden");
    }
    if (!event.target.closest("#stickerPicker") && !event.target.closest("#stickerButton")) {
      $("#stickerPicker").classList.add("hidden");
    }
  });
  $("#closeImageViewer").addEventListener("click", hideImage);
  imageViewer.addEventListener("click", (event) => {
    if (event.target === imageViewer) hideImage();
  });
  window.addEventListener("beforeunload", () => {
    if (currentUser) updatePresence(false).catch(() => {});
  });
}

setupEvents();
onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      await ensureSignedInProfile(user);
    } catch (error) {
      showToast(`Не удалось загрузить аккаунт: ${friendlyAuthError(error)}`, "error");
      await signOut(auth);
    }
  } else {
    stopAppListeners();
    finishCall(false);
    currentUser = null;
    currentProfile = null;
    activeChat = null;
    activeChatData = null;
    chatListData = [];
    callHistoryData = [];
    starsDialog.classList.add("hidden");
    appView.classList.add("hidden");
    appView.classList.remove("chat-open");
    authView.classList.remove("hidden");
    $("#chatScreen").classList.add("hidden");
    $("#welcomeScreen").classList.remove("hidden");
    chatListElement.innerHTML = "";
    $("#chatCount").textContent = "0";
    $("#emptyChats").classList.remove("hidden");
    setAuthMode("signin");
  }
});

/* ===== Новогодняя тема: снег, гирлянда, ёлочки на экране входа ===== */
(() => {
  "use strict";

  const KEY = "azerta-newyear";
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = ["#ff5a66", "#ffd166", "#45d9a0", "#6cb6ff"];

  // ?ny=off / ?ny=on запоминается в браузере
  try {
    const q = new URLSearchParams(location.search).get("ny");
    if (q === "on" || q === "off") localStorage.setItem(KEY, q);
  } catch { /* хранилище недоступно — тема просто остаётся включённой */ }

  const isEnabled = () => {
    try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
  };

  let garland = null;
  let trees = null;
  let canvas = null;
  let ctx = null;
  let flakes = [];
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  let resizeTimer = 0;

  /* ---------- Гирлянда ---------- */
  function buildGarland() {
    if (!garland) {
      garland = document.createElement("div");
      garland.className = "ny-garland";
      garland.setAttribute("aria-hidden", "true");
      document.body.append(garland);
    }
    const width = innerWidth;
    const seg = width < 700 ? 66 : 92;
    const sag = 9;
    const ctrl = 2 + 2 * sag;
    const count = Math.ceil(width / seg);
    let wire = "";
    let bulbs = "";
    for (let i = 0; i < count; i++) {
      const x0 = i * seg;
      const x1 = x0 + seg;
      const cx = x0 + seg / 2;
      wire += `M${x0} 2Q${cx} ${ctrl} ${x1} 2`;
      [0.25, 0.75].forEach((t, j) => {
        const u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
        const y = u * u * 2 + 2 * u * t * ctrl + t * t * 2;
        const n = i * 2 + j;
        bulbs += `<g class="ny-bulb" style="--c:${COLORS[n % COLORS.length]};animation-delay:${(-n * 0.37).toFixed(2)}s">` +
          `<circle cx="${x.toFixed(1)}" cy="${(y + 5).toFixed(1)}" r="7"/>` +
          `<rect x="${(x - 1.6).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="3.2" height="3.2" rx=".8" fill="#454a5e"/>` +
          `<ellipse cx="${x.toFixed(1)}" cy="${(y + 5).toFixed(1)}" rx="2.8" ry="3.8"/></g>`;
      });
    }
    garland.innerHTML =
      `<svg width="${width}" height="26" viewBox="0 0 ${width} 26" xmlns="http://www.w3.org/2000/svg">` +
      `<path d="${wire}" fill="none" stroke="#5d647f" stroke-width="1.6" stroke-linecap="round"/>${bulbs}</svg>`;
  }

  /* ---------- Ёлочки на экране входа ---------- */
  const tree = (x, y, s, star) =>
    `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<rect x="26" y="78" width="8" height="12" fill="#3a2a22"/>` +
    `<polygon points="30,4 52,36 8,36" fill="url(#nyTreeG)"/>` +
    `<polygon points="30,22 56,58 4,58" fill="url(#nyTreeG)"/>` +
    `<polygon points="30,40 60,82 0,82" fill="url(#nyTreeG)"/>` +
    `<path d="M30 4l7 10-3-2-4 3-4-3-3 2z" fill="#eaf4ff" opacity=".9"/>` +
    `<path d="M30 22l8 11-4-2-4 3-4-3-4 2z" fill="#eaf4ff" opacity=".8"/>` +
    `<path d="M30 40l10 14-5-2-5 4-5-4-5 2z" fill="#eaf4ff" opacity=".7"/>` +
    (star ? `<polygon class="ny-star" points="30,-6 32,-1 37,-1 33,2 35,7 30,4 25,7 27,2 23,-1 28,-1" fill="#ffd166"/>` : "") +
    `</g>`;

  function buildTrees() {
    const host = document.querySelector(".auth-brand");
    if (!host || trees) return;
    trees = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    trees.setAttribute("class", "ny-trees");
    trees.setAttribute("viewBox", "0 0 220 110");
    trees.setAttribute("preserveAspectRatio", "xMaxYMax meet");
    trees.setAttribute("aria-hidden", "true");
    trees.innerHTML =
      `<defs><linearGradient id="nyTreeG" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#1d6b57"/><stop offset="1" stop-color="#0d3029"/></linearGradient></defs>` +
      tree(30, 52, 0.55, false) + tree(80, 34, 0.75, false) + tree(130, 8, 1, true) + tree(185, 50, 0.6, false) +
      `<path d="M0 104Q55 96 110 103T220 101V110H0z" fill="#eaf4ff" opacity=".85"/>`;
    host.append(trees);
  }

  /* ---------- Снег ---------- */
  function makeFlake(anywhere) {
    const r = 0.7 + Math.random() * 2.2;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -8,
      r,
      vy: 0.35 + r * 0.28 + Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.3,
      ph: Math.random() * 6.283,
      sw: 0.4 + Math.random() * 0.9,
      a: 0.35 + (r / 2.9) * 0.5
    };
  }

  function sizeSnow() {
    if (!canvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(28, Math.min(110, Math.round((w * h) / 15000)));
    while (flakes.length < target) flakes.push(makeFlake(true));
    flakes.length = Math.min(flakes.length, target);
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return; // ~30 кадров/с — хватает для снега и бережёт батарею
    const dt = Math.min((t - last) / 16.7, 3);
    last = t;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    for (const f of flakes) {
      f.ph += 0.012 * dt;
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(f.ph) * f.sw * 0.5) * dt;
      if (f.y > h + 6) Object.assign(f, makeFlake(false));
      if (f.x < -8) f.x = w + 8;
      else if (f.x > w + 8) f.x = -8;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function startSnow() {
    if (motion.matches || document.hidden) return;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "ny-snow";
      canvas.setAttribute("aria-hidden", "true");
      document.body.append(canvas);
      ctx = canvas.getContext("2d");
      sizeSnow();
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function stopSnow() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- Включение / выключение ---------- */
  function enable() {
    root.classList.add("ny");
    buildGarland();
    buildTrees();
    startSnow();
  }

  function disable() {
    root.classList.remove("ny");
    stopSnow();
    garland?.remove();
    trees?.remove();
    canvas?.remove();
    garland = trees = canvas = ctx = null;
    flakes = [];
  }

  function apply() {
    if (isEnabled()) enable();
    else disable();
  }

  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!root.classList.contains("ny")) return;
      buildGarland();
      sizeSnow();
    }, 150);
  });
  document.addEventListener("visibilitychange", () => {
    if (!root.classList.contains("ny")) return;
    if (document.hidden) stopSnow();
    else startSnow();
  });
  motion.addEventListener?.("change", () => {
    if (!root.classList.contains("ny")) return;
    if (motion.matches) stopSnow();
    else startSnow();
  });

  window.AzertaNewYear = {
    enable() { try { localStorage.setItem(KEY, "on"); } catch {} apply(); },
    disable() { try { localStorage.setItem(KEY, "off"); } catch {} apply(); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply, { once: true });
  else apply();
})();

// собеседник открытого личного чата (для блокировки и жалоб)
window.azertaPeer = () => {
  const d = activeChatData;
  if (!activeChat || activeChannel || !d || (d.type && d.type !== "direct") || d.participants?.length !== 2) return null;
  return d.participants.find((uid) => uid !== currentUser.uid);
};

window.azertaCall = () => callState;

window.azertaGroup = () => (activeChat && !activeChannel && activeChatData?.type === "group"
  ? { ...activeChatData, id: activeChat.id || activeChat }
  : null);

window.azertaStartChat = startChat;
window.azertaGifts = STAR_GIFTS;
window.azertaLoad = loadChunkedAsset;
window.azertaChat = () => (activeChat && !activeChannel && !["bot", "customBot", "miniApp", "channelContact"].includes(activeChatData?.type) ? { ...activeChatData, id: activeChat } : null);
window.azertaSend = saveMessage;
window.azertaIce = callConfiguration;
window.azertaRenderGifts = renderStarGiftCatalog;
window.azertaJoinChannel = addChannelContact;
window.azertaActiveChannel = () => (activeChannel ? activeChannelId : null);
window.azertaReply = insertQuotedReply;
