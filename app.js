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
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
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
const searchInput = $("#searchInput");
const searchResults = $("#searchResults");
const messagesElement = $("#messages");
const typingIndicator = $("#typingIndicator");
const messageInput = $("#messageInput");
const imageInput = $("#imageInput");
const uploadStatus = $("#uploadStatus");
const incomingCall = $("#incomingCall");
const activeCall = $("#activeCall");
const imageViewer = $("#imageViewer");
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
let searchTimer = null;
let typingTimer = null;
let toastTimer = null;
let renderChatsVersion = 0;
let callState = null;
let callSoundTimer = null;
let callDurationTimer = null;
let callStartedAt = 0;
let directoryCache = new Map();
let chatListData = [];

function normalizeNickname(value) {
  return value.trim().replace(/^@/, "").toLowerCase();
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
    "auth/email-already-in-use": "That nickname is already registered. Try signing in instead.",
    "auth/invalid-email": "That nickname is not valid. Use letters, numbers, dots, or underscores.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/user-not-found": "We couldn't find that nickname. Check it or create an account.",
    "auth/wrong-password": "That password doesn't match this nickname.",
    "auth/invalid-credential": "Nickname or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before finishing.",
    "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow popups and try again.",
    "auth/cancelled-popup-request": "Google sign-in was cancelled.",
    "auth/network-request-failed": "Network connection failed. Check your connection and try again.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase Authentication."
  };
  if (code === "auth/invalid-login-credentials") return messages["auth/invalid-credential"];
  return messages[code] || error?.message || "Something went wrong. Please try again.";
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
  authTitle.innerHTML = signup ? "Make room for<br>your people." : "Pick up where<br>you left off.";
  authSubtitle.textContent = signup
    ? "Choose a nickname and create your Azerta space."
    : "Sign in and get back to the people who matter.";
  authEyebrow.textContent = signup ? "YOUR SPACE STARTS HERE" : "WELCOME BACK";
  authSubmit.querySelector("span:first-child").textContent = signup ? "Create account" : "Sign in";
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
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

function dateDividerLabel(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : timestamp instanceof Date ? timestamp : new Date();
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(date);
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
      throw new Error("That nickname is already taken. Please choose another one.");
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
    const display = name || user.displayName || "Azerta member";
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
      name: name || profile.name || user.displayName || "Azerta member",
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
    showAuthError("Use a nickname 3–24 characters long with letters, numbers, dots, or underscores.");
    return;
  }
  if (password.length < 6) {
    showAuthError("Your password must be at least 6 characters.");
    return;
  }
  setBusy(authSubmit, true, authMode === "signup" ? "Creating account..." : "Signing in...");
  try {
    if (authMode === "signup") {
      const name = displayNameInput.value.trim();
      if (!name) throw new Error("Please enter your name.");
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
    setBusy(authSubmit, false, authMode === "signup" ? "Create account" : "Sign in");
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
  }, (error) => showToast(`Couldn't load conversations: ${friendlyAuthError(error)}`, "error"));
}

function timestampMillis(timestamp) {
  return timestamp?.toMillis ? timestamp.toMillis() : timestamp?.seconds ? timestamp.seconds * 1000 : 0;
}

async function getDirectoryUser(uid) {
  if (directoryCache.has(uid)) return directoryCache.get(uid);
  const snapshot = await getDoc(doc(db, "userDirectory", uid));
  if (!snapshot.exists()) return { uid, name: "Azerta member", nickname: "" };
  const user = snapshot.data();
  directoryCache.set(uid, user);
  return user;
}

async function renderChatList() {
  const version = ++renderChatsVersion;
  const rows = await Promise.all(chatListData.map(async (chat) => {
    const otherId = chat.participants.find((uid) => uid !== currentUser.uid);
    const person = otherId ? await getDirectoryUser(otherId) : { name: "Conversation" };
    return { chat, person };
  }));
  if (version !== renderChatsVersion) return;
  chatListElement.innerHTML = rows.map(({ chat, person }) => {
    const preview = chat.lastMessage?.text || (chat.lastMessage?.imageURL ? "Shared an image" : "Start a conversation");
    const unread = Number(chat.unread?.[currentUser.uid] || 0);
    const selected = activeChat === chat.id ? " selected" : "";
    return `<button class="chat-row${selected}" type="button" data-chat-id="${escapeHTML(chat.id)}">
      <span class="avatar chat-avatar">${avatarMarkup(person)}</span>
      <span class="chat-row-copy"><span class="chat-row-top"><strong>${escapeHTML(person.name || "Azerta member")}</strong><time>${escapeHTML(timeLabel(chat.updatedAt))}</time></span>
      <span class="chat-row-bottom"><span>${escapeHTML(preview)}</span>${unread ? `<i class="unread-badge">${unread > 99 ? "99+" : unread}</i>` : ""}</span></span>
    </button>`;
  }).join("");
  chatListElement.querySelectorAll("[data-chat-id]").forEach((row) => {
    row.addEventListener("click", () => openChat(row.dataset.chatId));
  });
}

async function searchUsers(value) {
  const nickname = normalizeNickname(value);
  if (nickname.length < 2) {
    searchResults.classList.add("hidden");
    searchResults.innerHTML = "";
    return;
  }
  const usersQuery = query(
    collection(db, "userDirectory"),
    where("nicknameLower", ">=", nickname),
    where("nicknameLower", "<=", `${nickname}\uf8ff`)
  );
  try {
    const snapshot = await getDocs(usersQuery);
    const results = snapshot.docs.map((item) => item.data())
      .filter((user) => user.uid !== currentUser.uid)
      .slice(0, 8);
    searchResults.innerHTML = results.length
      ? `<span class="search-results-label">PEOPLE</span>${results.map((person) => `<button class="search-result" type="button" data-user-id="${escapeHTML(person.uid)}">
        <span class="avatar search-avatar">${avatarMarkup(person)}</span><span><strong>${escapeHTML(person.name || "Azerta member")}</strong><small>@${escapeHTML(person.nickname || "")}</small></span><i>↗</i>
      </button>`).join("")}`
      : `<div class="search-no-results">No matches yet. Check the nickname and try again.</div>`;
    searchResults.classList.remove("hidden");
    searchResults.querySelectorAll("[data-user-id]").forEach((button) => {
      button.addEventListener("click", () => startChat(button.dataset.userId));
    });
  } catch (error) {
    showToast(`Search failed: ${friendlyAuthError(error)}`, "error");
  }
}

async function startChat(otherUid) {
  try {
    const participants = [currentUser.uid, otherUid].sort();
    const chatId = participants.join("_");
    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);
    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        participants,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
        unread: { [currentUser.uid]: 0, [otherUid]: 0 }
      });
    }
    searchInput.value = "";
    searchResults.classList.add("hidden");
    await openChat(chatId);
    if (!chatSnap.exists()) showToast("Conversation created. Say hello!");
  } catch (error) {
    showToast(`Couldn't start a conversation: ${friendlyAuthError(error)}`, "error");
  }
}

async function openChat(chatId) {
  stopChatListeners();
  activeChat = chatId;
  activeChatData = chatListData.find((chat) => chat.id === chatId) || null;
  $("#welcomeScreen").classList.add("hidden");
  $("#chatScreen").classList.remove("hidden");
  appView.classList.add("chat-open");
  chatListElement.querySelectorAll(".chat-row").forEach((row) => row.classList.toggle("selected", row.dataset.chatId === chatId));
  messagesElement.innerHTML = `<div class="message-loading"><span></span><span></span><span></span></div>`;
  const chatRef = doc(db, "chats", chatId);
  chatUnsubscribe = onSnapshot(chatRef, async (snapshot) => {
    if (!snapshot.exists()) return;
    activeChatData = { id: snapshot.id, ...snapshot.data() };
    const otherUid = activeChatData.participants.find((uid) => uid !== currentUser.uid);
    const person = await getDirectoryUser(otherUid);
    if (activeChat !== chatId) return;
    $("#chatHeaderName").textContent = person.name || "Azerta member";
    $("#chatHeaderAvatar").innerHTML = avatarMarkup(person);
    const presence = person.isOnline ? "Online" : "Azerta member";
    $("#chatHeaderStatus").innerHTML = `<i class="${person.isOnline ? "online-dot" : "offline-dot"}"></i> ${presence}`;
    if (Number(activeChatData.unread?.[currentUser.uid] || 0) > 0) {
      updateDoc(chatRef, { [`unread.${currentUser.uid}`]: 0 }).catch((error) => showToast(`Couldn't update unread status: ${friendlyAuthError(error)}`, "error"));
    }
    renderChatList();
  }, (error) => showToast(`Conversation unavailable: ${friendlyAuthError(error)}`, "error"));
  const messagesQuery = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
  messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
    renderMessages(snapshot.docs);
    const unreadDocs = snapshot.docs.filter((item) => item.data().senderId !== currentUser.uid && !(item.data().readBy || []).includes(currentUser.uid));
    unreadDocs.forEach((item) => updateDoc(item.ref, { readBy: arrayUnion(currentUser.uid) }).catch((error) => console.warn("Could not update message receipt.", error)));
  }, (error) => {
    showToast(`Couldn't load messages: ${friendlyAuthError(error)}`, "error");
    messagesElement.innerHTML = `<div class="chat-error">Messages could not be loaded. Check your Firestore rules.</div>`;
  });
  typingUnsubscribe = onSnapshot(collection(db, "chats", chatId, "typing"), async (snapshot) => {
    const other = snapshot.docs.find((item) => item.id !== currentUser.uid && !item.data().idle && Date.now() - timestampMillis(item.data().updatedAt) < 12000);
    if (!other) {
      typingIndicator.classList.add("hidden");
      return;
    }
    const person = await getDirectoryUser(other.id);
    typingIndicator.querySelector("span:last-child").textContent = `${person.name || "Someone"} is typing`;
    typingIndicator.classList.remove("hidden");
  }, (error) => console.warn("Typing status listener failed.", error));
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
      ? `<span class="deleted-message">Message deleted</span>`
      : `${message.text ? `<p>${escapeHTML(message.text).replace(/\n/g, "<br>")}</p>` : ""}${message.imageURL ? `<button class="message-image-button" type="button" data-image-url="${escapeHTML(message.imageURL)}"><img class="message-image" src="${escapeHTML(message.imageURL)}" alt="Shared image" loading="lazy"></button>` : ""}`;
    const receipt = mine ? `<span class="receipt${(message.readBy || []).length > 1 ? " seen" : ""}" title="${(message.readBy || []).length > 1 ? "Seen" : "Sent"}">${(message.readBy || []).length > 1 ? "✓✓" : "✓"}</span>` : "";
    const controls = !message.deleted ? `<span class="message-actions"><button type="button" data-delete-for-me="${escapeHTML(item.id)}" title="Delete for me">Remove</button>${mine ? `<button type="button" data-delete-everyone="${escapeHTML(item.id)}" title="Delete for everyone">Unsend</button>` : ""}</span>` : "";
    return `${divider}<article class="message-row${mine ? " mine" : ""}" data-message-id="${escapeHTML(item.id)}">
      ${mine ? "" : `<span class="avatar message-avatar">${avatarMarkup({ uid: message.senderId, name: message.senderName })}</span>`}
      <div class="message-content"><div class="message-meta">${mine ? "" : `<strong>${escapeHTML(message.senderName || "Azerta member")}</strong>`}<time>${escapeHTML(timeLabel(message.createdAt))}</time></div>
      <div class="message-bubble">${body}<div class="message-foot">${receipt}${controls}</div></div></div>
    </article>`;
  }).join("");
  messagesElement.innerHTML = markup || `<div class="messages-empty"><span class="empty-message-mark">✳</span><strong>It’s a fresh start.</strong><span>Send a hello to get things going.</span></div>`;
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

async function saveMessage({ text = "", imageURL = "", storagePath = "" }) {
  if (!activeChat || (!text && !imageURL)) return;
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
      createdAt: serverTimestamp(),
      readBy: [currentUser.uid],
      hiddenFor: [],
      deleted: false
    });
    await updateDoc(chatRef, {
      lastMessage: { text: text || "", imageURL: imageURL || "", senderId: currentUser.uid },
      lastSenderId: currentUser.uid,
      updatedAt: serverTimestamp(),
      [`unread.${otherId}`]: increment(1),
      [`unread.${currentUser.uid}`]: 0
    });
    return messageRef;
  } catch (error) {
    showToast(`Message not sent: ${friendlyAuthError(error)}`, "error");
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
      await updateDoc(messageRef, { text: "", imageURL: "", storagePath: "", deleted: true });
      if (data.storagePath) {
        await deleteObject(ref(storage, data.storagePath)).catch((error) => {
          if (error.code !== "storage/object-not-found") throw error;
        });
      }
      showToast("Message removed for everyone.");
    } else {
      await updateDoc(messageRef, { hiddenFor: arrayUnion(currentUser.uid) });
      showToast("Message removed from your conversation.");
    }
  } catch (error) {
    showToast(`Couldn't remove that message: ${friendlyAuthError(error)}`, "error");
  }
}

function resizeMessageInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 140)}px`;
}

function updateTyping() {
  if (!activeChat) return;
  const typingRef = doc(db, "chats", activeChat, "typing", currentUser.uid);
  setDoc(typingRef, { updatedAt: serverTimestamp() }).catch((error) => console.warn("Could not update typing status.", error));
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => clearTyping(), 2300);
}

function clearTyping() {
  clearTimeout(typingTimer);
  if (!activeChat || !currentUser) return;
  deleteDoc(doc(db, "chats", activeChat, "typing", currentUser.uid))
    .catch((error) => console.warn("Could not clear typing status.", error));
}

function uploadImage(file) {
  if (!activeChat || !file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Choose an image file to share.", "error");
    return;
  }
  if (file.size >= 10 * 1024 * 1024) {
    showToast("Images must be smaller than 10 MB.", "error");
    return;
  }
  const chatId = activeChat;
  const storagePath = `chatImages/${chatId}/${currentUser.uid}_${Date.now()}_${file.name.replace(/[^\w.-]/g, "_")}`;
  const upload = uploadBytesResumable(ref(storage, storagePath), file, { contentType: file.type });
  const progressBar = uploadStatus.querySelector(".upload-track i");
  const progressText = uploadStatus.querySelector("strong");
  uploadStatus.classList.remove("hidden");
  uploadStatus.querySelector("span").textContent = `Uploading ${file.name}`;
  upload.on("state_changed", (snapshot) => {
    const percent = Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100);
    progressBar.style.width = `${percent}%`;
    progressText.textContent = `${percent}%`;
  }, (error) => {
    uploadStatus.classList.add("hidden");
    showToast(`Image upload failed: ${friendlyAuthError(error)}`, "error");
  }, async () => {
    try {
      const imageURL = await getDownloadURL(upload.snapshot.ref);
      if (activeChat !== chatId) {
        await deleteObject(upload.snapshot.ref);
        showToast("Image upload cancelled because you changed conversations.", "error");
      } else {
        await saveMessage({ imageURL, storagePath });
      }
    } catch (error) {
      showToast(`Couldn't finish sending the image: ${friendlyAuthError(error)}`, "error");
    } finally {
      uploadStatus.classList.add("hidden");
      imageInput.value = "";
    }
  });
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
      $("#incomingTitle").textContent = caller.name || "Azerta member";
      $("#incomingAvatar").innerHTML = avatarMarkup(caller);
      $("#incomingKind").textContent = data.kind === "video" ? "VIDEO" : "AUDIO";
      incomingCall.classList.remove("hidden");
      startCallSound();
    }
  }, (error) => console.warn("Call listener failed.", error));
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
    console.warn("Call alert sound is unavailable.", error);
  }
}

function stopCallSound() {
  clearInterval(callSoundTimer);
  callSoundTimer = null;
  if (callState?.ringAudioContext && callState.ringAudioContext.state !== "closed") {
    callState.ringAudioContext.close().catch((error) => console.warn("Could not close call alert audio.", error));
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
    $("#remoteVideo").srcObject = stream;
    if (call.kind === "video") {
      $("#remoteVideo").classList.remove("hidden");
      $("#remoteAudioAvatar").classList.add("hidden");
    }
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "connected") {
      $("#callState").textContent = "CONNECTED";
      startCallDuration();
    } else if (pc.connectionState === "failed") {
      $("#callState").textContent = "CONNECTION FAILED";
      showToast("The call couldn't connect. Try again or check your network.", "error");
    }
  };
  pc.onicecandidate = (event) => {
    if (!event.candidate || !call.id) return;
    const candidateType = call.incoming ? "answerCandidates" : "offerCandidates";
    addDoc(collection(db, "calls", call.id, candidateType), event.candidate.toJSON())
      .catch((error) => console.warn("Couldn't save ICE candidate.", error));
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
        showToast(data.status === "declined" ? "The call was declined." : "Call ended.");
        finishCall(false);
        return;
      }
      if (data.answer && !callState.remoteDescriptionSet) {
        try {
          await peer.setRemoteDescription(data.answer);
          callState.remoteDescriptionSet = true;
          await flushQueuedCandidates();
          $("#callState").textContent = "RINGING";
          listenForCandidates("answerCandidates");
        } catch (error) {
          showToast(`Couldn't connect the call: ${friendlyAuthError(error)}`, "error");
          finishCall(true);
        }
      }
      if (data.status === "active") $("#callState").textContent = "CONNECTING";
    }, (error) => {
      showToast(`Call signaling failed: ${friendlyAuthError(error)}`, "error");
      finishCall(false);
    });
  } catch (error) {
    if (callState) finishCall(false);
    showToast(error.name === "NotAllowedError"
      ? "Allow microphone and camera access to start a call."
      : `Couldn't start the call: ${friendlyAuthError(error)}`, "error");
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
        peer.addIceCandidate(candidate).catch((error) => console.warn("Could not add remote ICE candidate.", error));
      } else {
        callState.queuedCandidates = [...(callState.queuedCandidates || []), candidate];
      }
    });
  }, (error) => console.warn("ICE candidate listener failed.", error));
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
      showToast(`Call signaling failed: ${friendlyAuthError(error)}`, "error");
      finishCall(false);
    });
    listenForCandidates("offerCandidates");
  } catch (error) {
    showToast(error.name === "NotAllowedError"
      ? "Allow microphone and camera access to accept the call."
      : `Couldn't accept the call: ${friendlyAuthError(error)}`, "error");
    await updateDoc(doc(db, "calls", call.id), { status: "declined" }).catch((updateError) => console.warn("Couldn't decline call.", updateError));
    finishCall(false);
  }
}

async function declineCall() {
  if (!callState?.id) return;
  const id = callState.id;
  stopCallSound();
  await updateDoc(doc(db, "calls", id), { status: "declined" }).catch((error) => showToast(`Couldn't decline call: ${friendlyAuthError(error)}`, "error"));
  finishCall(false);
}

function showActiveCall(person, kind, localStream) {
  incomingCall.classList.add("hidden");
  activeCall.classList.remove("hidden");
  $("#callName").textContent = person.name || "Azerta member";
  $("#callAvatar").innerHTML = avatarMarkup(person);
  $("#callState").textContent = callState?.incoming ? "CONNECTING" : "CALLING";
  $("#remoteVideo").classList.add("hidden");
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
  if (id) await updateDoc(doc(db, "calls", id), { status: "ended" }).catch((error) => console.warn("Could not update call status.", error));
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
  incomingCall.classList.add("hidden");
  activeCall.classList.add("hidden");
  callState = null;
}

function toggleMute() {
  const track = callState?.localStream?.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $("#muteCall").classList.toggle("is-muted", !track.enabled);
  $("#muteCall").setAttribute("aria-label", track.enabled ? "Mute microphone" : "Unmute microphone");
}

function toggleCamera() {
  const track = callState?.localStream?.getVideoTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $("#cameraCall").classList.toggle("is-muted", !track.enabled);
  $("#cameraCall").setAttribute("aria-label", track.enabled ? "Turn camera off" : "Turn camera on");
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
  updatePresence(false).catch((error) => console.warn("Could not update presence during sign out.", error))
    .finally(() => signOut(auth).catch((error) => showToast(`Couldn't sign out: ${friendlyAuthError(error)}`, "error")));
}

function setupEvents() {
  document.querySelectorAll(".auth-tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
  authForm.addEventListener("submit", submitAuth);
  $("#googleSignIn").addEventListener("click", signInGoogle);
  $("#logoutButton").addEventListener("click", logout);
  $("#profileButton").addEventListener("click", () => $("#profileMenu").classList.toggle("hidden"));
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".profile-button") && !event.target.closest(".profile-menu")) $("#profileMenu").classList.add("hidden");
    if (!event.target.closest(".search-wrap") && !event.target.closest(".search-results")) searchResults.classList.add("hidden");
  });
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => searchUsers(searchInput.value), 240);
  });
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim().length >= 2) searchUsers(searchInput.value);
  });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === "Escape") {
      hideImage();
      $("#profileMenu").classList.add("hidden");
      searchResults.classList.add("hidden");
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
  $("#audioCallButton").addEventListener("click", () => beginCall("audio"));
  $("#videoCallButton").addEventListener("click", () => beginCall("video"));
  $("#acceptCall").addEventListener("click", acceptCall);
  $("#declineCall").addEventListener("click", declineCall);
  $("#hangupCall").addEventListener("click", endCall);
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
  $("#chatMoreButton").addEventListener("click", () => showToast("Your messages are private to this conversation."));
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
      showToast(`Couldn't load your account: ${friendlyAuthError(error)}`, "error");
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
