/* 正しい風呂の入り方 — main loop */

const ROUND_TIME = 75;
const TOTONOE_LOCK = 3.2;
const STORAGE_KEY = "tadashii-furo-best";

const Game = {
  mode: "title",
  charId: null,
  skitIndex: 0,
  skitTimer: 0,
  titleEnIndex: 0,
  run: null,
  lastTs: 0,
  ticker: "",
  tickerT: 0,
  shownScore: 0,
};

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function harmony(comfort, strain) {
  return 1 - Math.abs(comfort - strain) / 100;
}

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveBest(charId, score) {
  const best = loadBest();
  if ((best[charId] || 0) < score) {
    best[charId] = Math.floor(score);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
  }
}

function character() {
  return characterById(Game.charId);
}

function heatMul(ch, bath) {
  const m = ch.heatMul || {};
  if (m[bath.id] != null) return m[bath.id];
  for (const tag of bath.tags) {
    if (m[tag] != null) return m[tag];
  }
  return m.default ?? 1;
}

function affinity(ch, bath) {
  if (ch.likes.includes(bath.id)) return 1.28;
  if (ch.hates.includes(bath.id)) return 0.62;
  return 1;
}

function popup(text, cls) {
  Fx.scorePop(text, cls);
}

function kicker(text) {
  return [...text]
    .map((ch, i) => `<span style="animation-delay:${i * 0.05}s">${ch === " " ? "&nbsp;" : ch}</span>`)
    .join("");
}

function newRun() {
  const ch = character();
  Game.run = {
    heat: ch.start.heat,
    comfort: ch.start.comfort,
    strain: ch.start.strain,
    totonoe: 0,
    time: ROUND_TIME,
    score: 0,
    sequence: [],
    current: null,
    timeInBath: 0,
    lock: 0,
    totonoeCount: 0,
    comboDecay: 1,
    drinkDone: false,
    deliciousness: 0,
    drinkComment: "",
    overheated: false,
    lastHot: false,
    lastSauna: false,
    repeats: {},
    ended: false,
  };
  Game.shownScore = 0;
}

function enterBath(id) {
  const run = Game.run;
  if (!run || run.lock > 0 || run.ended) return;
  if (run.current === id) return;
  const bath = bathById(id);
  const ch = character();
  const prev = run.current ? bathById(run.current) : null;

  run.repeats[id] = (run.repeats[id] || 0) + 1;
  const repeatMul = run.repeats[id] > 1 ? Math.max(0.35, 1 - (run.repeats[id] - 1) * 0.22) : 1;

  run.current = id;
  run.timeInBath = 0;
  run.sequence.push(id);

  Sfx.playBath(bath.sfx);
  popup(bath.onomato);
  Fx.setBath(bath);
  if (bath.tags.includes("cold")) Fx.splash(true);
  else if (bath.sfx === "fire") {
    Fx.splash(false);
    Fx.sparks();
  } else Fx.splash(false);

  let comboBonus = 0;
  const fromSauna = prev && prev.tags.includes("sauna");
  const fromHot = prev && prev.tags.includes("hot") && !prev.tags.includes("cold");
  const toCold = bath.tags.includes("cold");

  if (fromSauna && toCold) {
    const charge = 42 * run.comboDecay;
    run.totonoe = clamp(run.totonoe + charge, 0, 100);
    run.comfort = clamp(run.comfort + 8, 0, 100);
    run.strain = clamp(run.strain + 9, 0, 100);
    run.heat = clamp(run.heat - 10, 0, 100);
    comboBonus = 220 * run.comboDecay * affinity(ch, bath);
    run.comboDecay *= 0.72;
    popup("王道コンボ！", "combo");
    Fx.combo();
    Fx.ribbon("王道コンボ");
    Game.ticker = CHEERS_LIVE.combo[0];
    Sfx.call();
  } else if (fromHot && toCold) {
    run.totonoe = clamp(run.totonoe + 18 * run.comboDecay, 0, 100);
    run.heat = clamp(run.heat - 6, 0, 100);
    comboBonus = 90 * run.comboDecay;
    popup("熱→冷！", "combo");
    Fx.combo();
  } else if (prev && prev.tags.includes("cold") && bath.tags.includes("sauna")) {
    comboBonus = 70;
    run.strain = clamp(run.strain + 4, 0, 100);
  }

  if (prev && prev.id === bath.id) {
    comboBonus -= 40;
    popup("湯慣れ…");
  }

  if (bath.wing === "monster") {
    Game.ticker = CHEERS_LIVE.monster[Math.floor(Math.random() * 2)];
  }

  const unique = new Set(run.sequence).size;
  const enterScore = (55 + unique * 8 + comboBonus) * affinity(ch, bath) * repeatMul;
  run.score += enterScore;
  popup(`+${Math.floor(enterScore)}`, "score");

  if (run.totonoe >= 100) startTotonoe();
  renderPlay(false);
}

function startTotonoe() {
  const run = Game.run;
  run.lock = TOTONOE_LOCK;
  run.totonoe = 0;
  run.totonoeCount += 1;
  run.comfort = clamp((run.comfort + 72) / 2, 0, 100);
  run.strain = clamp((run.strain + 72) / 2, 0, 100);
  run.score += 850 + run.totonoeCount * 80;
  Sfx.totonoe();
  Fx.totonoe();
  renderTotonoe(true);
}

function drinkFlavor() {
  const run = Game.run;
  const ch = character();
  const drink = DRINKS[ch.drink];
  const h = harmony(run.comfort, run.strain);
  const unique = new Set(run.sequence).size;
  let d =
    ((run.comfort + run.strain) / 2) * 0.45 +
    h * 38 +
    run.totonoeCount * 14 +
    unique * 2.2;

  if (run.heat > 62) d -= (run.heat - 62) * 0.7;
  if (run.sequence.length < 3) d -= 18;
  if (run.time <= 0) d -= 8;

  if (ch.drink === "blood" && run.sequence.includes("blood")) d += 16;
  if (ch.drink === "beer" && run.totonoeCount > 0) d += 12;
  if (ch.drink === "nectar" && run.sequence.includes("holy")) d += 14;
  if (ch.drink === "aphid" && run.sequence.includes("dew")) d += 16;
  if (run.overheated) d = Math.min(d, 22);

  d = clamp(d, 4, 100);
  run.deliciousness = d;
  run.score += d * 14 + 520 + unique * 35 + run.totonoeCount * 120;

  const lines = [
    [90, `${drink.name}が、人生の答えになった。`, `${drink.en} just solved your taxes.`],
    [75, `${drink.name}、うますぎて言葉を失った。`, `Too delicious. Language has left the building.`],
    [55, `まあまあ旨い。風呂の順番が味を決めた。`, `Pretty good. The sequence seasoned the drink.`],
    [35, `飲めた。それだけは事実。`, `It went down. That is the whole review.`],
    [0, `まずい。風呂で心を折ったせいだ。`, `Bad. You broke your soul in the tub.`],
  ];
  const hit = lines.find((x) => d >= x[0]);
  run.drinkComment = hit[1];
  run.drinkCommentEn = hit[2];
}

function finish(overheated) {
  const run = Game.run;
  if (run.ended) return;
  run.ended = true;
  run.overheated = overheated;
  run.current = null;
  Fx.setBath(null);
  Sfx.ambience(false, 0);
  if (overheated) {
    Sfx.overheat();
    if (navigator.vibrate) navigator.vibrate([70, 40, 90, 40, 120]);
    Fx.ko();
    Game.mode = "ko";
    saveBest(Game.charId, run.score);
    render();
    return;
  }
  drinkFlavor();
  Sfx.pour();
  Fx.pour(character().drink);
  Game.mode = "drink";
  saveBest(Game.charId, run.score);
  render();
}

function applyBath(dt) {
  const run = Game.run;
  const ch = character();
  run.time -= dt;
  if (run.lock > 0) {
    run.lock -= dt;
    run.heat = clamp(run.heat - 4 * dt, 0, 100);
    if (run.lock <= 0) {
      run.lock = 0;
      renderTotonoe(false);
      popup("現実に戻った");
    }
    return;
  }

  if (!run.current) {
    run.comfort = clamp(run.comfort - 3 * dt, 0, 100);
    run.strain = clamp(run.strain - 2.2 * dt, 0, 100);
    return;
  }

  const bath = bathById(run.current);
  const hm = heatMul(ch, bath);
  const af = affinity(ch, bath);
  const repeatMul = Math.max(0.4, 1 - ((run.repeats[bath.id] || 1) - 1) * 0.15);

  run.timeInBath += dt;
  run.heat = clamp(run.heat + bath.heat * hm * dt, 0, 100);
  run.comfort = clamp(run.comfort + bath.comfort * af * repeatMul * dt, 0, 100);
  run.strain = clamp(run.strain + bath.strain * af * repeatMul * dt, 0, 100);

  const h = harmony(run.comfort, run.strain);
  const tick =
    (run.comfort * 0.42 + run.strain * 0.42) * (0.35 + 0.65 * h) * af * dt * 1.15;
  run.score += tick;

  if (h > 0.82 && run.comfort > 40 && run.strain > 40) {
    Game.tickerT -= dt;
    if (Game.tickerT <= 0) {
      Game.ticker = CHEERS_LIVE.good[Math.floor(Math.random() * 2)];
      Game.tickerT = 2.4;
    }
  } else if (run.heat > 78) {
    Game.ticker = CHEERS_LIVE.hot[run.heat > 88 ? 0 : 1];
  } else if (bath.tags.includes("cold") && run.heat < 20) {
    Game.ticker = CHEERS_LIVE.cold[0];
  }
}

function patchHud() {
  const run = Game.run;
  if (!run || Game.mode !== "play") return;
  Fx.setHeat(run.heat);
  Sfx.ambience(true, run.heat / 100);
  const setBar = (id, v) => {
    const el = document.querySelector(`#${id} i`);
    const n = document.querySelector(`#${id} .num`);
    if (el) el.style.width = `${clamp(v, 0, 100)}%`;
    if (n) n.textContent = String(Math.round(v));
  };
  setBar("g-heat", run.heat);
  setBar("g-comfort", run.comfort);
  setBar("g-strain", run.strain);
  setBar("g-totonoe", run.totonoe);
  document.getElementById("g-heat")?.classList.toggle("hot", run.heat >= 78);
  document.getElementById("g-totonoe")?.classList.toggle("ready", run.totonoe >= 70);

  const next = Math.floor(run.score);
  const score = document.getElementById("hud-score");
  if (score) {
    const prev = Game.shownScore;
    Game.shownScore += (next - Game.shownScore) * 0.25;
    const shown = Math.floor(Game.shownScore);
    if (shown !== Number(score.textContent)) {
      score.textContent = String(shown);
      if (next - prev > 8) {
        score.classList.remove("bump");
        void score.offsetWidth;
        score.classList.add("bump");
      }
    }
  }
  const time = document.getElementById("hud-time");
  if (time) {
    time.textContent = `${Math.max(0, run.time).toFixed(1)}s`;
    time.classList.toggle("low", run.time < 12);
  }
  const ticker = document.getElementById("ticker");
  if (ticker && ticker.textContent !== Game.ticker) {
    ticker.textContent = Game.ticker;
    ticker.style.animation = "none";
    void ticker.offsetWidth;
    ticker.style.animation = "";
  }
  document.body.classList.toggle("heatwave", run.heat >= 88);
  document.body.classList.toggle("hot-filter", run.heat >= 70);
  const drinkBtn = document.getElementById("btn-drink");
  if (drinkBtn) drinkBtn.disabled = run.sequence.length < 3 || run.lock > 0;
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - (Game.lastTs || ts)) / 1000);
  Game.lastTs = ts;

  if (Game.mode === "title") {
    Game.titleEnIndex += dt;
  }

  if (Game.mode === "skit") {
    Game.skitTimer -= dt;
    if (Game.skitTimer <= 0) advanceSkit();
  }

  if (Game.mode === "play" && Game.run && !Game.run.ended) {
    applyBath(dt);
    patchHud();
    if (Game.run.heat >= 100) finish(true);
    else if (Game.run.time <= 0) finish(false);
  }

  if (Game.mode === "totonoe" && Game.run) {
    applyBath(dt);
    if (Game.run.lock <= 0 && Game.mode === "totonoe") {
      Game.mode = "play";
      render();
    }
    if (Game.run.time <= 0) finish(false);
  }

  requestAnimationFrame(loop);
}

function startSkit() {
  Sfx.unlock();
  Game.mode = "skit";
  Game.skitIndex = -1;
  Game.skitTimer = 0;
  advanceSkit();
}

function advanceSkit() {
  Game.skitIndex += 1;
  if (Game.skitIndex >= OPENING_SKIT.length) {
    Game.mode = "select";
    render();
    return;
  }
  const beat = OPENING_SKIT[Game.skitIndex];
  Game.skitTimer = beat.wait / 1000;
  if (beat.kind === "stomp") {
    Sfx.stomp();
    Fx.stomp();
  } else if (beat.kind === "call" || beat.kind === "final") {
    Sfx.call();
    Fx.stomp();
  } else if (beat.kind === "warn") {
    Sfx.warn();
    Fx.hit(0.35);
  } else Sfx.click();
  render();
}

function renderTotonoe(on) {
  if (on) {
    Game.mode = "totonoe";
    render();
  }
}

function stage() {
  return document.getElementById("stage");
}

function render() {
  document.body.classList.remove("heatwave", "hot-filter");
  const modeChanged = Game._drawnMode !== Game.mode;
  Game._drawnMode = Game.mode;
  Fx.setMode(Game.mode);
  if (modeChanged && ["title", "select", "howto", "drink", "result", "ko"].includes(Game.mode)) {
    Fx.wipe();
  }
  const s = stage();
  if (Game.mode === "title") s.innerHTML = viewTitle();
  else if (Game.mode === "skit") s.innerHTML = viewSkit();
  else if (Game.mode === "select") s.innerHTML = viewSelect();
  else if (Game.mode === "howto") s.innerHTML = viewHowto();
  else if (Game.mode === "play") s.innerHTML = viewPlay();
  else if (Game.mode === "totonoe") s.innerHTML = viewTotonoe();
  else if (Game.mode === "drink") s.innerHTML = viewDrink();
  else if (Game.mode === "result") s.innerHTML = viewResult();
  else if (Game.mode === "ko") s.innerHTML = viewKo();
  bind();
}

function viewTitle() {
  const en = TITLES_EN[Math.floor(Date.now() / 4000) % TITLES_EN.length];
  return `
    <div class="screen">
      <div class="squad" aria-hidden="true">
        <div class="cheer"><div class="pom">📣</div><div class="body">🥁</div></div>
        <div class="cheer"><div class="pom">✨</div><div class="body">📣</div></div>
        <div class="cheer"><div class="pom">📣</div><div class="body">🥁</div></div>
      </div>
      <h1 class="hero-title kicker">${kicker("正しい風呂の入り方")}</h1>
      <div class="hero-en">${en}</div>
      <div class="stamp">入浴検定</div>
      <p class="lead">
        順番で点数を競え。気持ちよさと、しんどさ。両方高く、差が小さいほど高得点。
        サウナのあと水風呂は王道だが、<b>整うと時間を失う</b>。のぼせたら即終了。
        上がったあとの一杯が、ボーナスだ。
      </p>
      <button class="btn btn-primary" data-act="skit">応援団、入場！</button>
    </div>`;
}

function viewSkit() {
  const beat = OPENING_SKIT[Math.max(0, Game.skitIndex)] || OPENING_SKIT[0];
  return `
    <div class="screen">
      <div class="squad">
        <div class="cheer"><div class="pom">📣</div><div class="body">😤</div></div>
        <div class="cheer"><div class="pom">🥁</div><div class="body">😆</div></div>
        <div class="cheer"><div class="pom">📣</div><div class="body">😤</div></div>
      </div>
      <div class="skit-board" data-act="skit-skip">
        <div class="skit-jp ${beat.kind}">${beat.jp}</div>
        <div class="skit-en">${beat.en}</div>
      </div>
      <p class="hint">タップで次へ · 下のボタンで劇を飛ばす</p>
      <button class="btn btn-ghost" data-act="select">劇を飛ばして入湯！</button>
    </div>`;
}

function viewSelect() {
  const best = loadBest();
  const cards = CHARACTERS.map((c) => {
    const sel = Game.charId === c.id ? "selected" : "";
    const b = best[c.id] ? `<div class="en">BEST ${best[c.id]}</div>` : "";
    return `
      <button class="char-card ${sel}" data-pick="${c.id}">
        <div class="char-emoji">${c.emoji}</div>
        <div>
          <h3>${c.name} ${c.face}</h3>
          <div class="en">${c.en}</div>
          <p>${c.blurb}</p>
          ${b}
        </div>
      </button>`;
  }).join("");
  return `
    <div class="screen">
      <h1 class="hero-title kicker" style="font-size:28px">${kicker("誰が入るか")}</h1>
      <div class="hero-en">CHOOSE YOUR WET DESTINY</div>
      <div class="char-grid">${cards}</div>
      <div class="sticky-cta">
        <button class="btn btn-primary" data-act="howto" ${Game.charId ? "" : "disabled"}>この人で入る</button>
      </div>
    </div>`;
}

function viewHowto() {
  const ch = character();
  const drink = DRINKS[ch.drink];
  return `
    <div class="screen">
      <div class="squad">
        <div class="cheer"><div class="body">${ch.emoji}</div></div>
      </div>
      <h1 class="hero-title" style="font-size:26px">${ch.cheer[0].jp}</h1>
      <div class="hero-en">${ch.cheer[0].en}</div>
      <p class="lead">${ch.cheer[1].jp}<br><span class="hero-en">${ch.cheer[1].en}</span></p>
      <div class="howto">
        風呂をタップして入れ。<b>順番</b>が点数。<br>
        <b>気持ちよさ</b>と<b>しんどさ</b>は、両方高く、差が小さいほど良い。<br>
        サウナ → 水風呂は王道。ただし<b>整うと ${TOTONOE_LOCK}秒ロスト</b>。<br>
        <b>のぼせゲージが満タンでゲームオーバー</b>。<br>
        3つ以上入ったら、上がって ${drink.emoji}${drink.name}。<br>
        <i>${drink.en}</i>
      </div>
      <button class="btn btn-primary" data-act="go">入湯開始</button>
      <button class="btn btn-ghost" data-act="select">キャラを変える</button>
    </div>`;
}

function bathButton(b, current) {
  const cls = [
    "bath",
    b.wing === "monster" ? "monster" : "",
    current === b.id ? "current" : "",
  ].join(" ");
  return `
    <button class="${cls}" data-bath="${b.id}">
      <span class="emo">${b.emoji}</span>
      <span class="nm">${b.name}</span>
      <span class="en">${b.en}</span>
    </button>`;
}

function viewPlay() {
  const run = Game.run;
  const ch = character();
  const now = run.current ? bathById(run.current) : null;
  const seq = run.sequence
    .map((id) => `<span class="chip">${bathById(id).emoji}${bathById(id).name}</span>`)
    .join("");
  const human = BATHS.filter((b) => b.wing === "human").map((b) => bathButton(b, run.current)).join("");
  const monster = BATHS.filter((b) => b.wing === "monster").map((b) => bathButton(b, run.current)).join("");
  const soakClass = [
    "soak-stage",
    now ? "" : "empty",
    now && now.tags.includes("cold") ? "cold" : "",
    now && now.tags.includes("sauna") ? "sauna" : "",
  ].join(" ");
  return `
    <div class="screen">
      <div class="hud">
        <div class="hud-row">
          <div>${ch.emoji} <b>${ch.name}</b></div>
          <div>
            <span class="score" id="hud-score">${Math.floor(Game.shownScore || run.score)}</span>
            <span class="time" id="hud-time">${run.time.toFixed(1)}s</span>
          </div>
        </div>
        ${gauge("g-heat", "のぼせ", run.heat, "g-heat")}
        ${gauge("g-comfort", "気持ちよさ", run.comfort, "g-comfort")}
        ${gauge("g-strain", "しんどさ", run.strain, "g-strain")}
        ${gauge("g-totonoe", "整い", run.totonoe, "g-totonoe")}
      </div>
      <div class="${soakClass}" data-id="${now ? now.id : ""}">
        <div class="soak-label">
          ${
            now
              ? `<strong>${now.emoji} ${now.name}</strong> · ${now.onomato}<div class="en">${now.en}</div>`
              : "湯に入れ。順番が、人格になる。"
          }
        </div>
        <div class="tub"><div class="water"></div></div>
        <div class="bather">${ch.emoji}</div>
        ${now ? '<div class="splash-ring"></div>' : ""}
      </div>
      <div class="seq">${seq}</div>
      <div class="wing-label">人間の湯</div>
      <div class="bath-grid">${human}</div>
      <div class="wing-label">化け物の湯</div>
      <div class="bath-grid">${monster}</div>
      <div class="actions">
        <button class="btn-out" data-act="leave">湯を出る</button>
        <button class="btn-drink" id="btn-drink" data-act="drink" ${run.sequence.length < 3 ? "disabled" : ""}>上がって飲む</button>
      </div>
      <div class="ticker" id="ticker">${Game.ticker || "順番だ！順番が点数だ！"}</div>
    </div>`;
}

function gauge(id, label, v, cls) {
  return `
    <div class="gauge ${cls}" id="${id}">
      <span>${label}</span>
      <div class="bar"><i style="width:${clamp(v, 0, 100)}%"></i></div>
      <span class="num">${Math.round(v)}</span>
    </div>`;
}

function viewTotonoe() {
  return `
    <div class="overlay totonoe">
      <div>
        <h2>……整った。</h2>
        <div class="en">BATH NIRVANA. TIME HAS BECOME SOUP.</div>
        <p>気持ちよさとしんどさが、握手している。<br>その間にも、時計は減る。</p>
      </div>
    </div>`;
}

function viewDrink() {
  const ch = character();
  const drink = DRINKS[ch.drink];
  const run = Game.run;
  const fill = Math.max(18, Math.round(run.deliciousness));
  const stars =
    "★".repeat(Math.max(1, Math.round(run.deliciousness / 20))) +
    "☆".repeat(Math.max(0, 5 - Math.round(run.deliciousness / 20)));
  return `
    <div class="screen">
      <p class="lead" style="text-align:center">上がり。${ch.name}の一杯。</p>
      <div class="drink-hero">${drink.emoji}</div>
      <div class="glass ${ch.drink}" style="--fill:${fill}%">
        <div class="liquid"></div>
        <div class="foam"></div>
      </div>
      <h1 class="hero-title" style="font-size:28px;text-align:center">${drink.name}</h1>
      <div class="hero-en" style="text-align:center">${drink.en}</div>
      <div class="stars">${stars}</div>
      <p class="lead" style="text-align:center">
        美味しさ ${Math.round(run.deliciousness)} / 100<br>
        ${run.drinkComment}<br>
        <i>${run.drinkCommentEn}</i>
      </p>
      <button class="btn btn-primary" data-act="result">採点</button>
    </div>`;
}

function viewResult() {
  const run = Game.run;
  const ch = character();
  const r = rankFor(run.score);
  const unique = new Set(run.sequence).size;
  const seq = run.sequence.map((id) => bathById(id).name).join(" → ") || "（入らず）";
  const best = loadBest()[ch.id] || 0;
  return `
    <div class="screen">
      <div class="result-card">
        <div class="en">FINAL SEQUENCE</div>
        <h2 class="rank-jp">${r.jp}</h2>
        <div class="hero-en">${r.en}</div>
        <p class="score" id="result-score" data-target="${Math.floor(run.score)}" style="font-size:42px;margin:8px 0">0</p>
        <p class="lead">
          ${ch.emoji} ${ch.name}<br>
          順番：${seq}<br>
          入った種類 ${unique} · 整った回数 ${run.totonoeCount}<br>
          バランス ${Math.round(harmony(run.comfort, run.strain) * 100)}%<br>
          BEST ${best}
        </p>
      </div>
      <button class="btn btn-primary" data-act="retry">もう一度、正しく入る</button>
      <button class="btn btn-ghost" data-act="title">タイトルへ</button>
    </div>`;
}

function viewKo() {
  const ch = character();
  const run = Game.run;
  const line = ch.gameover[run.sequence.length % ch.gameover.length];
  const last = run.sequence.length ? bathById(run.sequence[run.sequence.length - 1]) : null;
  return `
    <div class="overlay ko" style="position:relative;min-height:70vh;border-radius:20px;margin-top:12px">
      <div>
        <h2>のぼせた。</h2>
        <div class="en">YOU HAVE ASCENDED (medically: heatstroke)</div>
        <p>${line}</p>
        <p>${last ? `最期の湯：${last.emoji}${last.name}<br><i>${last.en}</i>` : ""}</p>
        <p class="score">SCORE ${Math.floor(run.score)}</p>
        <button class="btn btn-primary" data-act="retry">意識を戻す</button>
        <button class="btn btn-ghost" data-act="title">逃げる</button>
      </div>
    </div>`;
}

function countUp(el) {
  const target = Number(el.dataset.target || 0);
  const start = performance.now();
  const dur = 1100;
  function step(now) {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.floor(target * eased));
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = String(target);
  }
  requestAnimationFrame(step);
}

function bind() {
  const root = stage();
  root.querySelectorAll("[data-act]").forEach((el) => {
    el.addEventListener("click", () => onAct(el.getAttribute("data-act")));
  });
  root.querySelectorAll("[data-pick]").forEach((el) => {
    el.addEventListener("click", () => {
      Sfx.click();
      Fx.hit(0.18);
      const id = el.getAttribute("data-pick");
      if (Game.charId === id) {
        onAct("howto");
        return;
      }
      Game.charId = id;
      render();
    });
  });
  root.querySelectorAll("[data-bath]").forEach((el) => {
    el.addEventListener("click", () => enterBath(el.getAttribute("data-bath")));
  });
  const rs = document.getElementById("result-score");
  if (rs) countUp(rs);
}

function onAct(act) {
  if (act === "skit") startSkit();
  else if (act === "skit-skip") {
    Game.skitTimer = 0;
    advanceSkit();
  } else if (act === "howto") {
    if (!Game.charId) return;
    Sfx.call();
    Game.mode = "howto";
    render();
  } else if (act === "select") {
    Game.mode = "select";
    render();
  } else if (act === "go") {
    Sfx.stomp();
    Fx.stomp();
    newRun();
    Game.ticker = "オーエス！湯けむりに勝て！";
    Game.mode = "play";
    render();
  } else if (act === "leave") {
    if (Game.run && Game.run.lock <= 0) {
      Game.run.current = null;
      Fx.setBath(null);
      popup("上がり？まだ早い");
      renderPlay(true);
    }
  } else if (act === "drink") {
    if (Game.run && Game.run.sequence.length >= 3 && Game.run.lock <= 0) finish(false);
  } else if (act === "result") {
    Sfx.success();
    Game.mode = "result";
    render();
  } else if (act === "retry") {
    Game.mode = "howto";
    render();
  } else if (act === "title") {
    Game.mode = "title";
    Game.run = null;
    Sfx.ambience(false, 0);
    render();
  }
}

function renderPlay(force) {
  if (force || Game.mode === "play") {
    const keep = {
      heat: Game.run.heat,
      comfort: Game.run.comfort,
      strain: Game.run.strain,
      totonoe: Game.run.totonoe,
      time: Game.run.time,
      score: Game.run.score,
    };
    Game.mode = "play";
    render();
    Object.assign(Game.run, keep);
    patchHud();
  }
}

document.getElementById("btn-mute").addEventListener("click", () => {
  const m = Sfx.toggleMute();
  document.getElementById("btn-mute").classList.toggle("muted", m);
  document.getElementById("btn-mute").textContent = m ? "×" : "♪";
});

document.getElementById("brand-en").textContent = TITLES_EN[0];

Fx.init();
render();
requestAnimationFrame(loop);
