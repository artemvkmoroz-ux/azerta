// Расшифровка голосовых и кружков на устройстве (Whisper). Запись никуда не отправляется.
const messages = document.querySelector("#messages");
const texts = new Map(); // id сообщения -> текст
let model, queue = Promise.resolve();

async function loadModel(note) {
  model ||= import("https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2").then(({ pipeline, env }) => {
    env.allowLocalModels = false;
    return pipeline("automatic-speech-recognition", "Xenova/whisper-base", {
      progress_callback: (p) => p.status === "progress" && (note.textContent = `Загрузка модели: ${Math.round(p.progress)}%`)
    });
  }).catch((error) => { model = null; throw error; });
  return model;
}

// звук из записи: моно, 16 кГц
async function samples(url) {
  const bytes = await (await fetch(url)).arrayBuffer();
  const context = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const audio = await context.decodeAudioData(bytes);
    const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
    const source = offline.createBufferSource();
    source.buffer = audio; source.connect(offline.destination); source.start();
    return (await offline.startRendering()).getChannelData(0);
  } finally { context.close(); }
}

async function transcribe(media, id, out) {
  const url = media.currentSrc || media.src;
  if (!url) return (out.textContent = "Запись ещё загружается, попробуйте через пару секунд.");
  out.textContent = "Подготовка…";
  try {
    const whisper = await loadModel(out);
    out.textContent = "Расшифровываю…";
    const language = { en: "english", es: "spanish" }[localStorage.getItem("azerta-lang")] || "russian";
    const result = await whisper(await samples(url), { language, task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    texts.set(id, result.text.trim() || "Речь не распознана");
    const current = messages.querySelector(`[data-message-id="${CSS.escape(id)}"] .tr-text`);
    (current || out).textContent = texts.get(id);
  } catch (error) {
    console.warn(error);
    out.textContent = "Не получилось расшифровать. Проверьте интернет и попробуйте ещё раз.";
  }
}

function decorate() {
  for (const media of messages.querySelectorAll("[data-message-id] audio, [data-message-id] video")) {
    const row = media.closest("[data-message-id]");
    if (row.querySelector(".tr-box")) continue;
    const id = row.dataset.messageId, box = document.createElement("div"), button = document.createElement("button"), out = document.createElement("div");
    box.className = "tr-box"; button.type = "button"; button.textContent = "Aa В текст"; out.className = "tr-text";
    out.textContent = texts.get(id) || "";
    button.onclick = (event) => {
      event.stopPropagation();
      button.disabled = true;
      queue = queue.then(() => transcribe(media, id, out)).finally(() => (button.disabled = false));
    };
    box.append(button, out);
    (row.querySelector(".message-bubble") || row).append(box);
  }
}
new MutationObserver(decorate).observe(messages, { childList: true, subtree: true });
decorate();
