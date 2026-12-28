const $ = (s) => document.querySelector(s);
const panel = $("#mobileGamesPanel"), game = $("#game");
const stage = document.createElement("div");
stage.id = "stage"; stage.hidden = true;
stage.innerHTML = '<header><strong id="stageTitle"></strong><button type="button" aria-label="Закрыть">✕</button></header>';
stage.append(game); document.body.append(stage);
const list = document.createElement("div");
list.className = "g-list"; list.append($("#g1"), $("#g2")); panel.append(list);

let timers = [], move = null;
const every = (f, ms) => timers.push(setInterval(f, ms)), later = (f, ms) => timers.push(setTimeout(f, ms));
const stop = () => { timers.forEach(clearTimeout); timers = []; move = null; };
const open = (title) => { stop(); game.innerHTML = ""; $("#stageTitle").textContent = title; stage.hidden = false; };
const close = () => { stop(); stage.hidden = true; game.innerHTML = ""; };
stage.querySelector("header button").onclick = close;
for (const b of [$("#g1"), $("#g2")]) b.addEventListener("click", () => open(b.textContent), true);

const rnd = (n) => Math.floor(Math.random() * n);
const mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
// доска из n колонок
function board(msg, cells, n, tap) {
  game.innerHTML = `<p>${msg}</p><div class="g-board" style="--n:${n}">${cells.map((c) => `<button type="button">${c}</button>`).join("")}</div>`;
  game.querySelectorAll(".g-board button").forEach((b, i) => (b.onclick = () => tap(i)));
}
function pad() {
  game.insertAdjacentHTML("beforeend", '<div class="g-pad">' + ["←", "↑", "↓", "→"].map((a) => `<button type="button">${a}</button>`).join("") + "</div>");
  game.querySelectorAll(".g-pad button").forEach((b, i) => (b.onclick = () => move?.([[-1, 0], [0, -1], [0, 1], [1, 0]][i])));
}
let start;
game.addEventListener("pointerdown", (e) => (start = [e.clientX, e.clientY]));
game.addEventListener("pointerup", (e) => {
  if (!move || !start) return;
  const x = e.clientX - start[0], y = e.clientY - start[1];
  if (Math.max(Math.abs(x), Math.abs(y)) > 30) move(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]);
});

const G = {
  "❌ Крестики-нолики"() {
    const a = Array(9).fill("");
    const win = (p) => ["012", "345", "678", "036", "147", "258", "048", "246"].some((l) => [...l].every((i) => a[i] === p));
    const draw = () => board(win("X") ? "Победа!" : win("O") ? "Победил бот" : a.every(Boolean) ? "Ничья" : "Ваш ход", a, 3, (i) => {
      if (a[i] || win("X") || win("O")) return;
      a[i] = "X";
      const free = a.flatMap((v, j) => (v ? [] : [j]));
      const best = (p) => free.find((j) => { a[j] = p; const w = win(p); a[j] = ""; return w; });
      if (!win("X") && free.length) a[best("O") ?? best("X") ?? free[rnd(free.length)]] = "O";
      draw();
    });
    draw();
  },
  "🧠 Найди пару"() {
    const a = mix([..."🍎🍌🍇🍓🍒🥝🍋🍉"].flatMap((x) => [x, x]));
    let openIds = [], done = [], moves = 0;
    const draw = () => board(done.length === 16 ? `Победа за ${moves} ходов!` : `Ходы: ${moves}`, a.map((v, i) => (openIds.includes(i) || done.includes(i) ? v : "?")), 4, (i) => {
      if (openIds.length > 1 || openIds.includes(i) || done.includes(i)) return;
      openIds.push(i); draw();
      if (openIds.length < 2) return;
      moves++;
      later(() => { if (a[openIds[0]] === a[openIds[1]]) done.push(...openIds); openIds = []; draw(); }, 600);
    });
    draw();
  },
  "🔢 2048"() {
    let a = Array(16).fill(0), score = 0;
    const add = () => { const f = a.flatMap((v, i) => (v ? [] : [i])); a[f[rnd(f.length)]] = 2; };
    const draw = () => { board(`Счёт: ${score}${a.includes(2048) ? " · Победа!" : ""}`, a.map((v) => v || ""), 4, () => {}); pad(); };
    add(); add(); draw();
    move = ([dx, dy]) => {
      const old = a.join();
      for (let l = 0; l < 4; l++) {
        const ids = [0, 1, 2, 3].map((k) => (dx ? l * 4 + (dx < 0 ? k : 3 - k) : (dy < 0 ? k : 3 - k) * 4 + l));
        const v = ids.map((i) => a[i]).filter(Boolean);
        for (let k = 0; k < v.length - 1; k++) if (v[k] === v[k + 1]) { score += (v[k] *= 2); v.splice(k + 1, 1); }
        ids.forEach((i, k) => (a[i] = v[k] || 0));
      }
      if (a.join() !== old) { add(); draw(); }
    };
  },
  "🐍 Змейка"() {
    let s = [[5, 5]], d = [1, 0], next = d, food = [8, 5], over = false;
    game.innerHTML = '<p></p><canvas width="300" height="300"></canvas>'; pad();
    const c = game.querySelector("canvas").getContext("2d");
    move = (n) => { if (n[0] !== -d[0] || n[1] !== -d[1]) next = n; };
    every(() => {
      if (over) return;
      d = next;
      const h = [s[0][0] + d[0], s[0][1] + d[1]], hit = (p) => s.some((q) => q[0] === p[0] && q[1] === p[1]);
      over = h.some((v) => v < 0 || v > 14) || hit(h);
      if (!over) {
        s.unshift(h);
        if (h[0] === food[0] && h[1] === food[1]) do food = [rnd(15), rnd(15)]; while (hit(food));
        else s.pop();
      }
      game.querySelector("p").textContent = `Счёт: ${s.length - 1}${over ? " · Конец игры" : ""}`;
      c.clearRect(0, 0, 300, 300);
      c.fillStyle = "#a293ff"; s.forEach(([x, y]) => c.fillRect(x * 20 + 1, y * 20 + 1, 18, 18));
      c.fillStyle = "#ff8d75"; c.fillRect(food[0] * 20 + 3, food[1] * 20 + 3, 14, 14);
    }, 180);
  },
  "💣 Сапёр"() {
    const mines = new Set(mix([...Array(64).keys()]).slice(0, 10)), seen = new Set();
    let lost = false;
    const near = (i) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [(i % 8) + x, Math.floor(i / 8) + y])).filter(([x, y]) => x >= 0 && x < 8 && y >= 0 && y < 8).map(([x, y]) => y * 8 + x);
    const count = (i) => near(i).filter((j) => mines.has(j)).length;
    const show = (i) => { if (seen.has(i)) return; seen.add(i); if (!count(i)) near(i).forEach(show); };
    const draw = () => board(lost ? "Взрыв!" : seen.size === 54 ? "Победа!" : "Откройте все клетки без мин", [...Array(64).keys()].map((i) => (lost && mines.has(i) ? "💣" : seen.has(i) ? count(i) || "·" : "")), 8, (i) => {
      if (lost || seen.size === 54) return;
      if (mines.has(i)) lost = true; else show(i);
      draw();
    });
    draw();
  },
  "🧩 Пятнашки"() {
    const a = [...Array(15).keys()].map((i) => i + 1).concat(0);
    const can = (i, e) => Math.abs((i % 4) - (e % 4)) + Math.abs(Math.floor(i / 4) - Math.floor(e / 4)) === 1;
    const swap = (i) => { const e = a.indexOf(0); if (can(i, e)) [a[i], a[e]] = [a[e], a[i]]; };
    for (let k = 0; k < 600; k++) swap(rnd(16));
    const draw = () => board(a.every((v, i) => v === (i + 1) % 16) ? "Победа!" : "Соберите 1–15", a.map((v) => v || ""), 4, (i) => { swap(i); draw(); });
    draw();
  },
  "🐹 Поймай крота"() {
    let at = -1, score = 0, time = 30;
    const draw = () => board(time ? `Счёт: ${score} · ${time} с` : `Время вышло! Счёт: ${score}`, [...Array(9).keys()].map((i) => (i === at && time ? "🐹" : "")), 3, (i) => { if (i === at && time) { score++; at = -1; draw(); } });
    draw();
    every(() => { if (time) { at = rnd(9); draw(); } }, 750);
    every(() => { if (time) { time--; draw(); } }, 1000);
  },
  "🎵 Саймон"() {
    const seq = [], colors = ["🔴", "🔵", "🟢", "🟡"];
    let pos = 0, busy = true, over = false;
    const draw = (lit, msg = `Уровень ${seq.length}`) => board(msg, colors.map((c, i) => (i === lit ? "✨" : c)), 2, (i) => {
      if (busy || over) return;
      if (i !== seq[pos]) { over = true; return draw(-1, `Ошибка! Уровень: ${seq.length}`); }
      if (++pos === seq.length) { busy = true; later(round, 500); }
    });
    function round() {
      seq.push(rnd(4)); pos = 0; busy = true; draw(-1, "Смотрите");
      seq.forEach((c, k) => { later(() => draw(c, "Смотрите"), 600 * k + 400); later(() => draw(-1, "Смотрите"), 600 * k + 800); });
      later(() => { busy = false; draw(-1, "Повторите"); }, 600 * seq.length + 400);
    }
    round();
  },
  "✂️ Камень-ножницы"() {
    const h = ["✊", "✌️", "✋"];
    let me = 0, bot = 0;
    const draw = (msg) => board(`${msg}<br>Вы ${me} : ${bot} Бот`, h, 3, (i) => {
      const b = rnd(3), r = (b - i + 3) % 3;
      if (r === 1) me++; if (r === 2) bot++;
      draw(`Бот: ${h[b]} · ${["Ничья", "Победа", "Проигрыш"][r]}`);
    });
    draw("Выберите");
  },
  "❓ Угадай число"() {
    const n = rnd(100) + 1;
    let tries = 0;
    game.innerHTML = '<p>Я загадал число от 1 до 100</p><input type="number" inputmode="numeric" min="1" max="100"><button type="button" class="x-card">Проверить</button>';
    game.querySelector("button").onclick = () => {
      const v = Number(game.querySelector("input").value);
      if (!v) return;
      tries++;
      game.querySelector("p").textContent = v === n ? `Угадали за ${tries} попыток!` : v < n ? "Больше" : "Меньше";
    };
  }
};
function play(name) {
  open(name); G[name]();
  const again = document.createElement("button");
  again.type = "button"; again.className = "x-card g-again"; again.textContent = "Играть заново";
  again.onclick = () => play(name);
  stage.querySelector(".g-again")?.remove(); stage.append(again);
}
for (const b of [$("#g1"), $("#g2")]) b.addEventListener("click", () => stage.querySelector(".g-again")?.remove());
for (const name of Object.keys(G)) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "x-card"; b.textContent = name; b.onclick = () => play(name);
  list.append(b);
}
