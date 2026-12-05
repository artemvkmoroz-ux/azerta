import { auth, db, storage } from "./firebase.js";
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
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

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
const callConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

let authMode = "signin";
let currentUser = null;
let currentProfile = null;
let activeChat = null;
let activeChatData = null;
let chatUnsubscribe = null;
let messagesUnsubscribe = null;
let typingUnsubscribe = null;
let chatListUnsubscribe = null;
let callListUnsubscribe = null;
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
let pendingMediaRecording = null;
let mediaRecorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingTimer = null;
let recordingStartedAt = 0;
let recordingKind = null;
let recordingChatId = null;
let mediaPermissionPending = false;

function normalizeNickname(value) {
  return value.trim().replace(/^@/, "").toLowerCase();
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
    "storage/unauthorized": "Firebase Storage запретил загрузку или чтение. Опубликуйте актуальные storage.rules и проверьте, что этот пользователь входит в чат.",
    "storage/unauthenticated": "Сессия входа истекла. Войдите в Azerta заново.",
    "storage/bucket-not-found": "Firebase Storage не нашёл бакет. Проверьте Storage → Files и значение storageBucket в firebase.js.",
    "storage/quota-exceeded": "Исчерпана квота Firebase Storage.",
    "storage/retry-limit-exceeded": "Не удалось загрузить файл из-за проблем с сетью. Попробуйте ещё раз.",
    "storage/canceled": "Загрузка файла отменена.",
    "storage/invalid-format": "Формат файла не поддерживается Firebase Storage.",
    "storage/unknown": "Firebase Storage не смог обработать файл. Проверьте консоль браузера и опубликованные storage.rules.",
    "firestore/permission-denied": "Firestore запретил операцию. Опубликуйте актуальные firestore.rules, включая поля медиа и правила звонков.",
    "permission-denied": "Firebase запретил операцию. Проверьте опубликованные правила Firestore и Storage.",
    "unauthenticated": "Сессия входа истекла. Войдите в Azerta заново.",
    "unavailable": "Firebase временно недоступен. Проверьте соединение и попробуйте ещё раз.",
    "failed-precondition": "Firebase не настроен для этой операции. Проверьте, что Firestore и Storage созданы и включены."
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
  authTitle.innerHTML = signup ? "Создайте место<br>для близких." : "Продолжим<br>разговор?";
  authSubtitle.textContent = signup
    ? "Придумайте ник и создайте свой аккаунт Azerta."
    : "Войдите, чтобы снова быть на связи с близкими.";
  authEyebrow.textContent = signup ? "НАЧНИТЕ СВОЮ ИСТОРИЮ" : "СНОВА РАДЫ ВАС ВИДЕТЬ";
  authSubmit.querySelector("span:first-child").textContent = signup ? "Зарегистрироваться" : "Войти";
}

function initials(name = "?") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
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

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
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
      photoURL: user.photoURL || profile.photoURL || "",
      isOnline: true,
      lastActive: serverTimestamp()
    };
    await updateDoc(userRef, {
      name: profile.name,
      nickname: profile.nickname,
      email: profile.email,
      photoURL: profile.photoURL,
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
    isOnline: true,
    lastActive: serverTimestamp()
  };
  await setDoc(directoryRef, directoryProfile, { merge: true });
  currentProfile = { ...profile, email: user.email || profile.email || "" };
  directoryCache.set(user.uid, { ...directoryProfile, lastActive: profile.lastActive });
  return currentProfile;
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
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  $("#myName").textContent = currentProfile.name;
  $("#myNickname").textContent = `@${currentProfile.nickname}`;
  $("#myAvatar").innerHTML = avatarMarkup(currentProfile);
  listenForChats();
  listenForCalls();
}

function stopChatListeners() {
  chatUnsubscribe?.();
  messagesUnsubscribe?.();
  typingUnsubscribe?.();
  chatUnsubscribe = null;
  messagesUnsubscribe = null;
  typingUnsubscribe = null;
}

function stopAppListeners() {
  stopChatListeners();
  chatListUnsubscribe?.();
  callListUnsubscribe?.();
  chatListUnsubscribe = null;
  callListUnsubscribe = null;
}

function listenForChats() {
  chatListUnsubscribe?.();
  const chatsQuery = query(collection(db, "chats"), where("participants", "array-contains", currentUser.uid));
  chatListUnsubscribe = onSnapshot(chatsQuery, async (snapshot) => {
    chatListData = snapshot.docs.map((chatDoc) => ({ id: chatDoc.id, ...chatDoc.data() }));
    chatListData.sort((a, b) => timestampMillis(b.updatedAt) - timestampMillis(a.updatedAt));
    $("#chatCount").textContent = String(chatListData.length);
    $("#emptyChats").classList.toggle("hidden", chatListData.length > 0);
    await renderChatList();
  }, (error) => showToast(`Не удалось загрузить чаты: ${friendlyAuthError(error)}`, "error"));
}

function timestampMillis(timestamp) {
  return timestamp?.toMillis ? timestamp.toMillis() : timestamp?.seconds ? timestamp.seconds * 1000 : 0;
}

async function getDirectoryUser(uid) {
  if (directoryCache.has(uid)) return directoryCache.get(uid);
  const snapshot = await getDoc(doc(db, "userDirectory", uid));
  if (!snapshot.exists()) return { uid, name: "Пользователь Azerta", nickname: "" };
  const user = snapshot.data();
  directoryCache.set(uid, user);
  return user;
}

async function renderChatList() {
  const version = ++renderChatsVersion;
  const rows = await Promise.all(chatListData.map(async (chat) => {
    const otherId = chat.participants.find((uid) => uid !== currentUser.uid);
    const person = otherId ? await getDirectoryUser(otherId) : { name: "Чат" };
    return { chat, person: { ...person, name: chat.displayNames?.[currentUser.uid] || person.name } };
  }));
  if (version !== renderChatsVersion) return;
  chatListElement.innerHTML = rows.map(({ chat, person }) => {
    const preview = messagePreview(chat.lastMessage);
    const unread = Number(chat.unread?.[currentUser.uid] || 0);
    const selected = activeChat === chat.id ? " selected" : "";
    return `<button class="chat-row${selected}" type="button" data-chat-id="${escapeHTML(chat.id)}">
      <span class="avatar chat-avatar">${avatarMarkup(person)}</span>
      <span class="chat-row-copy"><span class="chat-row-top"><strong>${escapeHTML(person.name || "Пользователь Azerta")}</strong><time>${escapeHTML(timeLabel(chat.updatedAt))}</time></span>
      <span class="chat-row-bottom"><span>${escapeHTML(preview)}</span>${unread ? `<i class="unread-badge">${unread > 99 ? "99+" : unread}</i>` : ""}</span></span>
    </button>`;
  }).join("");
  chatListElement.querySelectorAll("[data-chat-id]").forEach((row) => {
    row.addEventListener("click", () => openChat(row.dataset.chatId));
  });
}

function messagePreview(message) {
  if (!message) return "Начните разговор";
  if (message.text) return message.text;
  if (message.mediaType === "audio") return "🎙 Голосовое сообщение";
  if (message.mediaType === "video-circle") return "◉ Видеокружок";
  if (message.imageURL) return "Изображение";
  return "Сообщение";
}

function formatDuration(seconds = 0) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function resetContactDialog() {
  contactLookupRequest += 1;
  $("#addContactForm").reset();
  contactError.textContent = "";
  contactError.classList.add("hidden");
  contactPreview.classList.add("hidden");
  contactDisplayNameField.classList.add("hidden");
  $("#contactDisplayName").required = false;
  $("#createContactChat").classList.add("hidden");
  $("#lookupContactButton").disabled = false;
  contactLookupUser = null;
}

function openContactDialog() {
  resetContactDialog();
  addContactDialog.classList.remove("hidden");
  contactNicknameInput.focus();
}

function closeContactDialog() {
  addContactDialog.classList.add("hidden");
  resetContactDialog();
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
    $("#contactPreviewName").textContent = contactLookupUser.name || "Пользователь Azerta";
    $("#contactPreviewNickname").textContent = `@${contactLookupUser.nickname}`;
    $("#contactDisplayName").value = contactLookupUser.name || contactLookupUser.nickname;
    contactPreview.classList.remove("hidden");
    contactDisplayNameField.classList.remove("hidden");
    $("#contactDisplayName").required = true;
    $("#createContactChat").classList.remove("hidden");
    $("#contactDisplayName").focus();
  } catch (error) {
    contactError.textContent = error.code ? friendlyAuthError(error) : error.message;
    contactError.classList.remove("hidden");
  } finally {
    if (requestId === contactLookupRequest) {
      lookupButton.disabled = false;
      lookupButton.textContent = "Проверить ник";
    }
  }
}

async function startChat(otherUid, displayName) {
  try {
    const participants = [currentUser.uid, otherUid].sort();
    const chatId = participants.join("_");
    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);
    const person = contactLookupUser?.uid === otherUid ? contactLookupUser : await getDirectoryUser(otherUid);
    const alias = displayName.trim() || person.name || person.nickname;
    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        participants,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
        unread: { [currentUser.uid]: 0, [otherUid]: 0 },
        displayNames: { [currentUser.uid]: alias }
      });
      activeChatData = { id: chatId, participants, displayNames: { [currentUser.uid]: alias } };
    } else {
      await updateDoc(chatRef, { [`displayNames.${currentUser.uid}`]: alias });
    }
    closeContactDialog();
    await openChat(chatId);
    if (!chatSnap.exists()) showToast("Чат создан. Напишите первое сообщение!");
  } catch (error) {
    showToast(`Не удалось создать чат: ${friendlyAuthError(error)}`, "error");
  }
}

async function openChat(chatId) {
  stopChatListeners();
  activeChat = chatId;
  const cachedChat = chatListData.find((chat) => chat.id === chatId);
  if (cachedChat) activeChatData = cachedChat;
  else if (activeChatData?.id !== chatId) activeChatData = null;
  $("#welcomeScreen").classList.add("hidden");
  $("#chatScreen").classList.remove("hidden");
  appView.classList.add("chat-open");
  chatListElement.querySelectorAll(".chat-row").forEach((row) => row.classList.toggle("selected", row.dataset.chatId === chatId));
  messagesElement.innerHTML = `  <div class="message-loading"><span></span><span></span><span></span></div>`;
  const chatRef = doc(db, "chats", chatId);
  chatUnsubscribe = onSnapshot(chatRef, async (snapshot) => {
    if (!snapshot.exists()) return;
    activeChatData = { id: snapshot.id, ...snapshot.data() };
    const otherUid = activeChatData.participants.find((uid) => uid !== currentUser.uid);
    const person = await getDirectoryUser(otherUid);
    if (activeChat !== chatId) return;
    $("#chatHeaderName").textContent = activeChatData.displayNames?.[currentUser.uid] || person.name || "Пользователь Azerta";
    $("#chatHeaderAvatar").innerHTML = avatarMarkup(person);
    const presence = person.isOnline ? "В сети" : "Не в сети";
    $("#chatHeaderStatus").innerHTML = `<i class="${person.isOnline ? "online-dot" : "offline-dot"}"></i> ${presence}`;
    if (Number(activeChatData.unread?.[currentUser.uid] || 0) > 0) {
      updateDoc(chatRef, { [`unread.${currentUser.uid}`]: 0 }).catch((error) => showToast(`Не удалось обновить счётчик сообщений: ${friendlyAuthError(error)}`, "error"));
    }
    renderChatList();
  }, (error) => showToast(`Чат недоступен: ${friendlyAuthError(error)}`, "error"));
  const messagesQuery = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
  messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
    renderMessages(snapshot.docs);
    const unreadDocs = snapshot.docs.filter((item) => item.data().senderId !== currentUser.uid && !(item.data().readBy || []).includes(currentUser.uid));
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
    typingIndicator.querySelector("span:last-child").textContent = `${person.name || "Пользователь"} печатает`;
    typingIndicator.classList.remove("hidden");
  }, (error) => console.warn("Не удалось подписаться на статус набора текста.", error));
}

function renderMessages(messageDocs) {
  const previousScroll = messagesElement.scrollHeight - messagesElement.scrollTop - messagesElement.clientHeight;
  const visible = messageDocs.filter((item) => !(item.data().hiddenFor || []).includes(currentUser.uid));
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
    const body = message.deleted
      ? `<span class="deleted-message">Сообщение удалено</span>`
      : `${message.text ? `<p>${escapeHTML(message.text).replace(/\n/g, "<br>")}</p>` : ""}${message.imageURL ? `<button class="message-image-button" type="button" data-image-url="${escapeHTML(message.imageURL)}"><img class="message-image" src="${escapeHTML(message.imageURL)}" alt="Изображение из чата" loading="lazy"></button>` : ""}${message.mediaURL && message.mediaType === "audio" ? `<div class="voice-message"><span class="voice-icon">🎙</span><audio controls preload="metadata" src="${escapeHTML(message.mediaURL)}"></audio><small>${formatDuration(message.duration)}</small></div>` : ""}${message.mediaURL && message.mediaType === "video-circle" ? `<div class="video-circle-wrap"><video class="video-circle" controls playsinline preload="metadata" src="${escapeHTML(message.mediaURL)}" aria-label="Видеокружок"></video><span class="video-circle-duration">${formatDuration(message.duration)}</span></div>` : ""}`;
    const receipt = mine ? `<span class="receipt${(message.readBy || []).length > 1 ? " seen" : ""}" title="${(message.readBy || []).length > 1 ? "Просмотрено" : "Отправлено"}">${(message.readBy || []).length > 1 ? "✓✓" : "✓"}</span>` : "";
    const controls = !message.deleted ? `<span class="message-actions"><button type="button" data-delete-for-me="${escapeHTML(item.id)}" title="Удалить у себя">Удалить</button>${mine ? `<button type="button" data-delete-everyone="${escapeHTML(item.id)}" title="Удалить у всех">У всех</button>` : ""}</span>` : "";
    return `${divider}<article class="message-row${mine ? " mine" : ""}" data-message-id="${escapeHTML(item.id)}">
      ${mine ? "" : `<span class="avatar message-avatar">${avatarMarkup({ uid: message.senderId, name: message.senderName })}</span>`}
      <div class="message-content"><div class="message-meta">${mine ? "" : `<strong>${escapeHTML(message.senderName || "Пользователь Azerta")}</strong>`}<time>${escapeHTML(timeLabel(message.createdAt))}</time></div>
      <div class="message-bubble">${body}<div class="message-foot">${receipt}${controls}</div></div></div>
    </article>`;
  }).join("");
  messagesElement.innerHTML = markup || `<div class="messages-empty"><span class="empty-message-mark">✳</span><strong>Здесь пока тихо</strong><span>Отправьте приветственное сообщение.</span></div>`;
  messagesElement.querySelectorAll("[data-image-url]").forEach((button) => button.addEventListener("click", () => showImage(button.dataset.imageUrl)));
  messagesElement.querySelectorAll("[data-delete-for-me]").forEach((button) => button.addEventListener("click", () => deleteMessage(button.dataset.deleteForMe, false)));
  messagesElement.querySelectorAll("[data-delete-everyone]").forEach((button) => button.addEventListener("click", () => deleteMessage(button.dataset.deleteEveryone, true)));
  if (previousScroll < 120) messagesElement.scrollTop = messagesElement.scrollHeight;
}

async function sendMessage(event) {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!activeChat || !text) return;
  messageInput.value = "";
  resizeMessageInput();
  await saveMessage({ text, imageURL: "", storagePath: "" });
  clearTyping();
}

async function saveMessage({ text = "", imageURL = "", storagePath = "", mediaURL = "", mediaPath = "", mediaType = "", duration = 0 }) {
  if (!activeChat || (!text && !imageURL && !mediaURL)) return;
  const chatId = activeChat;
  const otherId = activeChatData?.participants.find((uid) => uid !== currentUser.uid);
  if (!otherId) return;
  const chatRef = doc(db, "chats", chatId);
  try {
    const messageRef = await addDoc(collection(db, "chats", chatId, "messages"), {
      senderId: currentUser.uid,
      senderName: currentProfile.name,
      text,
      imageURL,
      storagePath,
      mediaURL,
      mediaPath,
      mediaType,
      duration,
      createdAt: serverTimestamp(),
      readBy: [currentUser.uid],
      hiddenFor: [],
      deleted: false
    });
    await updateDoc(chatRef, {
      lastMessage: { text: text || "", imageURL: imageURL || "", mediaType, senderId: currentUser.uid },
      lastSenderId: currentUser.uid,
      updatedAt: serverTimestamp(),
      [`unread.${otherId}`]: increment(1),
      [`unread.${currentUser.uid}`]: 0
    });
    return messageRef;
  } catch (error) {
    console.error("Firestore не сохранил сообщение.", error);
    showToast(`Сообщение не отправлено: ${friendlyAuthError(error)}`, "error");
    if (text) messageInput.value = text;
  }
}

async function deleteMessage(messageId, forEveryone) {
  if (!activeChat) return;
  const messageRef = doc(db, "chats", activeChat, "messages", messageId);
  try {
    const message = await getDoc(messageRef);
    if (!message.exists()) return;
    const data = message.data();
    if (forEveryone) {
      if (data.senderId !== currentUser.uid) return;
      await updateDoc(messageRef, { text: "", imageURL: "", storagePath: "", mediaURL: "", mediaPath: "", deleted: true });
      for (const path of [data.storagePath, data.mediaPath].filter(Boolean)) {
        await deleteObject(ref(storage, path)).catch((error) => {
          if (error.code !== "storage/object-not-found") throw error;
        });
      }
      showToast("Сообщение удалено у всех.");
    } else {
      await updateDoc(messageRef, { hiddenFor: arrayUnion(currentUser.uid) });
      showToast("Сообщение удалено из вашего чата.");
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
  if (!activeChat) return;
  const typingRef = doc(db, "chats", activeChat, "typing", currentUser.uid);
  setDoc(typingRef, { updatedAt: serverTimestamp() }).catch((error) => console.warn("Не удалось обновить статус набора текста.", error));
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => clearTyping(), 2300);
}

function clearTyping() {
  clearTimeout(typingTimer);
  if (!activeChat || !currentUser) return;
  deleteDoc(doc(db, "chats", activeChat, "typing", currentUser.uid))
    .catch((error) => console.warn("Не удалось сбросить статус набора текста.", error));
}

function uploadImage(file) {
  if (!activeChat || !file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Выберите изображение.", "error");
    return;
  }
  if (file.size >= 10 * 1024 * 1024) {
    showToast("Размер изображения должен быть меньше 10 МБ.", "error");
    return;
  }
  uploadChatMedia(file, { imageURL: true, fileName: file.name });
}

function uploadChatMedia(blob, { imageURL = false, mediaType = "", duration = 0, fileName = "" } = {}) {
  const chatId = activeChat;
  const fileType = (blob.type || (imageURL ? "image/jpeg" : "video/webm")).split(";")[0];
  const extension = imageURL ? fileName.split(".").pop()?.replace(/[^\w]/g, "") || "jpg" : fileType.split("/")[1] || "webm";
  const storagePath = `${imageURL ? "chatImages" : "chatMedia"}/${chatId}/${currentUser.uid}_${Date.now()}.${extension}`;
  const upload = uploadBytesResumable(ref(storage, storagePath), blob, { contentType: fileType });
  const progressBar = uploadStatus.querySelector(".upload-track i");
  const progressText = uploadStatus.querySelector("strong");
  uploadStatus.classList.remove("hidden");
  uploadStatus.querySelector("span").textContent = imageURL ? `Загрузка ${fileName}` : "Загрузка записи";
  upload.on("state_changed", (snapshot) => {
    const percent = Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100);
    progressBar.style.width = `${percent}%`;
    progressText.textContent = `${percent}%`;
  }, (error) => {
    uploadStatus.classList.add("hidden");
    console.error("Firebase Storage не загрузил файл.", error);
    showToast(`Не удалось загрузить файл: ${friendlyAuthError(error)}`, "error");
  }, async () => {
    try {
      const downloadURL = await getDownloadURL(upload.snapshot.ref);
      if (activeChat !== chatId) {
        await deleteObject(upload.snapshot.ref);
        showToast("Загрузка отменена: вы перешли в другой чат.", "error");
      } else {
        const saved = await saveMessage(imageURL
          ? { imageURL: downloadURL, storagePath }
          : { mediaURL: downloadURL, mediaPath: storagePath, mediaType, duration });
        if (!saved) await deleteObject(upload.snapshot.ref);
      }
    } catch (error) {
      console.error("Не удалось завершить отправку файла.", error);
      showToast(`Не удалось отправить файл: ${friendlyAuthError(error)}`, "error");
    } finally {
      uploadStatus.classList.add("hidden");
      if (imageURL) imageInput.value = "";
    }
  });
}

function startMediaRecording(kind) {
  if (!activeChat || mediaRecorder || mediaPermissionPending) return;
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
  uploadChatMedia(recording.blob, { mediaType: recording.mediaType, duration: recording.duration });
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
    const ringing = snapshot.docs.find((item) => item.data().calleeId === currentUser.uid && item.data().status === "ringing");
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
      oscillator.frequency.value = 660;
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
  pc.onicecandidate = (event) => {
    if (!event.candidate || !call.id) return;
    const candidateType = call.incoming ? "answerCandidates" : "offerCandidates";
    addDoc(collection(db, "calls", call.id, candidateType), event.candidate.toJSON())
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
  if (!activeChat || !activeChatData || callState) return;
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
    callDocUnsubscribe = onSnapshot(callRef, async (snapshot) => {
      if (!snapshot.exists() || !callState || callState.id !== callRef.id) return;
      const data = snapshot.data();
      if (data.status === "ended" || data.status === "declined") {
        showToast(data.status === "declined" ? "Собеседник отклонил звонок." : "Звонок завершён.");
        finishCall(false);
        return;
      }
      if (data.answer && !callState.remoteDescriptionSet) {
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
    await callState.peer.addIceCandidate(candidate);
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
    listenForCandidates("offerCandidates");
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
  document.querySelectorAll(".auth-tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
  authForm.addEventListener("submit", submitAuth);
  $("#googleSignIn").addEventListener("click", signInGoogle);
  $("#logoutButton").addEventListener("click", logout);
  $("#profileButton").addEventListener("click", () => $("#profileMenu").classList.toggle("hidden"));
  $("#addContactButton").addEventListener("click", openContactDialog);
  $("#closeAddContact").addEventListener("click", closeContactDialog);
  addContactDialog.addEventListener("click", (event) => {
    if (event.target === addContactDialog) closeContactDialog();
  });
  $("#lookupContactButton").addEventListener("click", lookupContact);
  $("#addContactForm").addEventListener("submit", async (event) => {
    event.preventDefault();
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
    if (event.key === "Escape") {
      hideImage();
      $("#profileMenu").classList.add("hidden");
      if (!mediaRecorderDialog.classList.contains("hidden")) cancelMediaRecording();
      if (!addContactDialog.classList.contains("hidden")) closeContactDialog();
    }
  });
  $("#messageForm").addEventListener("submit", sendMessage);
  messageInput.addEventListener("input", () => {
    resizeMessageInput();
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
  imageInput.addEventListener("change", () => uploadImage(imageInput.files?.[0]));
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
    appView.classList.remove("chat-open");
    $("#chatScreen").classList.add("hidden");
    $("#welcomeScreen").classList.remove("hidden");
    stopChatListeners();
    activeChat = null;
    renderChatList();
  });
  $("#chatMoreButton").addEventListener("click", () => showToast("Ваши сообщения доступны только участникам этого чата."));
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
