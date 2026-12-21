(() => {
  const S = window.GameShared;
  const { state, ctx, sceneCanvas, BASE_W, BASE_H, modalBackdrop, modalBox } = S;

  // =========================================================================
  // CONFIGURAÇÃO CENTRAL (THEME_CONFIG / ASSETS_CONFIG)
  // =========================================================================
  const ASSETS_CONFIG = {
    cutsceneBgSrc: "",
    shipSpriteSrc: "",
    orlaRefSrc: "",
    obstacles: {
      boatSrc: "barco.png",
      barrelSrc: "barril.png",
      buoySrc: "boia.png",
      logSrc: "madeira.png"
    },
    audio: {
      hornSrc: "buzina.mp3",
      waterSrc: "barco-agua.mp3",
      failSrc: "falha.mp3",
      masterGain: 0.25,
      hitFreq: 115
    }
  };

  const THEME_CONFIG = {
    phase: {
      durationSec: 45,
      maxHits: 5,
      totalDistance: 27000,
      cruiseSpeed: 760,
      maxKmh: 160,
      laneHalfWidth: 430,
      spawnIntervalMin: 0.46,
      spawnIntervalMax: 0.92,
      orlaRevealProgress: 0.72,
      dockingDuration: 3.2
    },
    palette: {
      skyTop: "#dbeafe",
      skyMid: "#fce7f3",
      skyHorizon: "#fef3c7",
      seaFar: "#93c5fd",
      seaNear: "#60a5fa",
      foam: "#f8fafc",
      hullMain: "#fffbeb",
      hullAccent: "#fda4af",
      funnel: "#fb7185",
      deck: "#bae6fd",
      pergolado: "#ea580c",
      promenadeStone: "#e7e5e4",
      treeCanopy: "#6ee7b7",
      treeTrunk: "#92400e",
      lampPost: "#cbd5e1"
    },
    cutscene: {
      bubbleLines: [
        "Nada dá certo aqui, vou entrar nesse",
        "cruzeiro e ir embora dessa cidade!"
      ]
    },
    player: {
      inertia: 4.0,
      maxTiltRad: 0.11,
      hitboxX: 56
    },
    obstacles: [
      { kind: "log", radius: 34, damage: 1, speedScale: 1.0, moveAmp: 65, moveFreq: 1.2, weight: 22 },
      { kind: "barrel", radius: 30, damage: 1, speedScale: 1.12, moveAmp: 120, moveFreq: 2.1, weight: 22 },
      { kind: "buoy", radius: 32, damage: 1, speedScale: 0.96, moveAmp: 95, moveFreq: 1.7, weight: 20 },
      { kind: "boat", radius: 52, damage: 1, speedScale: 0.85, moveAmp: 75, moveFreq: 1.0, weight: 18 },
      { kind: "titanic", radius: 38, damage: 1, speedScale: 0.92, moveAmp: 70, moveFreq: 1.2, weight: 18 }
    ]
  };

  const P5 = {
    mode: "off", // "cutscene" | "briefing" | "playing" | "docking" | "gameover" | "won"
    failReason: "hits",
    clock: 0,
    dockTimer: 0,
    timeLeft: THEME_CONFIG.phase.durationSec,
    hits: 0,
    distance: 0,
    currentSpeed: 0,
    displayKmh: 0,
    slowTimer: 0,
    spawnTimer: 0.45,
    obstacles: [],
    splashes: [],
    callout: { text: "", life: 0, maxLife: 1.6 },
    finishLine: { spawned: false, z: 1.0, crossed: false },
    ship: { x: 0, vx: 0, tilt: 0, invuln: 0, sinkProgress: 0 },
    keys: { left: false, right: false, accel: false },
    touch: { left: false, right: false, accel: false },
    flashAlpha: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    audioCtx: null,
    audioEl: { horn: null, water: null, fail: null },
    hornPlayedThisRun: false,
    hornGuardUntil: 0,
    callbacks: { onWin: null, onGameOver: null },
    hudEl: null,
    styleEl: null,
    images: {
      boat: { img: null, ready: false },
      barrel: { img: null, ready: false },
      buoy: { img: null, ready: false },
      log: { img: null, ready: false }
    }
  };

  function getViewportTransform(cw, ch, portraitFactor = 0.92) {
    const isPortrait = ch > cw;
    const fitW = cw / BASE_W;
    const fitH = ch / BASE_H;
    const scale = isPortrait
      ? Math.max(fitW * portraitFactor, Math.min(fitH * 0.62, fitW * 1.12))
      : Math.max(fitW, fitH);
    const offsetX = (cw - BASE_W * scale) * 0.5;
    const offsetY = (ch - BASE_H * scale) * 0.5;
    return { isPortrait, scale, offsetX, offsetY };
  }

  function loadSprite(key, src) {
    const slot = P5.images[key];
    if (!slot || !src || slot.img) return;
    const img = new Image();
    img.onload = () => {
      slot.img = img;
      slot.ready = true;
    };
    img.onerror = () => {
      slot.ready = false;
    };
    img.src = src;
  }

  function loadOptionalAssets() {
    loadSprite("boat", ASSETS_CONFIG.obstacles.boatSrc);
    loadSprite("barrel", ASSETS_CONFIG.obstacles.barrelSrc);
    loadSprite("buoy", ASSETS_CONFIG.obstacles.buoySrc);
    loadSprite("log", ASSETS_CONFIG.obstacles.logSrc);
  }

  // =========================================================================
  // ÁUDIO
  // =========================================================================
  function isMuted() {
    return Boolean(state.muted || state.soundEnabled === false);
  }

  function ensureAudioElement(key, src, loop) {
    if (!src) return null;
    if (!P5.audioEl[key]) {
      const el = new Audio(src);
      el.loop = Boolean(loop);
      el.preload = "auto";
      el.volume = key === "water" ? 0.95 : 0.85;
      if (key === "horn") {
        el.addEventListener("ended", () => {
          el.loop = false;
          el.pause();
          el.currentTime = 0;
        });
      }
      P5.audioEl[key] = el;
    } else {
      P5.audioEl[key].loop = Boolean(loop);
      if (key === "water") P5.audioEl[key].volume = 0.95;
    }
    return P5.audioEl[key];
  }

  function stopAudioElement(key, resetTime = true) {
    const el = P5.audioEl[key];
    if (!el) return;
    try {
      el.loop = false;
      el.pause();
      if (resetTime) el.currentTime = 0;
    } catch (_) {}
  }

  function stopAllPhase5Audio() {
    stopAudioElement("horn", true);
    stopAudioElement("water", true);
    stopAudioElement("fail", true);
  }

  function startWaterLoop() {
    if (isMuted()) return;
    const el = ensureAudioElement("water", ASSETS_CONFIG.audio.waterSrc, true);
    if (!el) return;
    try {
      el.volume = 0.95;
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function startFailLoop() {
    stopAudioElement("water", true);
    stopAudioElement("horn", true);
    if (isMuted()) return;
    const el = ensureAudioElement("fail", ASSETS_CONFIG.audio.failSrc, true);
    if (!el) return;
    try {
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  function ensureAudioCtx() {
    if (isMuted()) return null;
    try {
      if (typeof S.ensureAudio === "function") S.ensureAudio();
    } catch (_) {}
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!P5.audioCtx) P5.audioCtx = new AudioCtx();
    if (P5.audioCtx.state === "suspended") P5.audioCtx.resume().catch(() => {});
    return P5.audioCtx;
  }

  function playHornOnce() {
    if (isMuted() || P5.hornPlayedThisRun) return;
    const nowMs = performance.now();
    if (nowMs < P5.hornGuardUntil) return;
    P5.hornPlayedThisRun = true;
    P5.hornGuardUntil = nowMs + 4000;

    stopAudioElement("horn", true);
    const el = ensureAudioElement("horn", ASSETS_CONFIG.audio.hornSrc, false);
    if (el) {
      el.loop = false;
      try {
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === "function") p.catch(() => playSynthHorn());
        return;
      } catch (_) {}
    }
    playSynthHorn();
  }

  function playSynthHorn() {
    const ac = ensureAudioCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(ASSETS_CONFIG.audio.masterGain, now);
    master.connect(ac.destination);
    [330, 415].forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.45, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(master);
      osc.start(now + idx * 0.06);
      osc.stop(now + 0.9);
    });
  }

  function playSfx(kind) {
    if (isMuted()) return;
    const ac = ensureAudioCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(ASSETS_CONFIG.audio.masterGain, now);
    master.connect(ac.destination);

    if (kind === "hit") {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(ASSETS_CONFIG.audio.hitFreq, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
      g.gain.setValueAtTime(0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === "sink") {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.9);
      g.gain.setValueAtTime(1.0, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 1.0);
    }
  }

  // =========================================================================
  // HUD + VELOCÍMETRO + AVISO EM FADE
  // =========================================================================
  function ensureStyles() {
    if (P5.styleEl) return;
    const st = document.createElement("style");
    st.id = "p5-cruise-styles";
    st.textContent = `
      #p5-hud {
        position: absolute;
        top: calc(114px + env(safe-area-inset-top));
        left: 14px;
        right: 14px;
        z-index: 16;
        display: none;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        pointer-events: none;
      }
      #p5-hud.active { display: flex; }
      .p5-progress-wrap {
        width: 100%;
        max-width: 520px;
        background: rgba(15, 23, 42, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.24);
        border-radius: 14px;
        padding: 8px 14px;
      }
      .p5-progress-label {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 800;
        color: #e2e8f0;
        margin-bottom: 5px;
      }
      .p5-progress-track {
        height: 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        overflow: hidden;
      }
      .p5-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #93c5fd, #fda4af, #6ee7b7);
        transition: width 0.08s linear;
      }
      .p5-stats-row {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 12px;
      }
      .p5-stat-box {
        min-width: 148px;
        text-align: center;
        background: rgba(15, 23, 42, 0.92);
        border: 1.5px solid rgba(255, 255, 255, 0.28);
        color: #f8fafc;
        border-radius: 16px;
        padding: 10px 18px;
        font-size: 20px;
        font-weight: 900;
        letter-spacing: 0.3px;
        backdrop-filter: blur(6px);
        white-space: nowrap;
      }
      #p5-callout {
        margin-top: 4px;
        padding: 9px 18px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.92);
        border: 1.5px solid rgba(251, 113, 133, 0.75);
        color: #fef08a;
        font-size: 16px;
        font-weight: 900;
        opacity: 0;
        transition: opacity 0.22s ease;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
        pointer-events: none;
      }
      #p5-callout.show { opacity: 1; }
      #p5-touch-pad {
        position: absolute;
        left: 14px;
        right: 14px;
        bottom: calc(78px + env(safe-area-inset-bottom));
        z-index: 16;
        display: none;
        justify-content: space-between;
        align-items: center;
        pointer-events: none;
      }
      #p5-touch-pad.active { display: flex; }
      .p5-touch-group { display: flex; gap: 10px; pointer-events: auto; }
      .p5-pad-btn {
        width: 58px;
        height: 54px;
        border-radius: 16px;
        border: 2px solid rgba(255, 255, 255, 0.35);
        background: rgba(15, 23, 42, 0.78);
        color: #f8fafc;
        font-size: 18px;
        font-weight: 900;
        cursor: pointer;
      }
      .p5-pad-btn.accel {
        width: auto;
        padding: 0 16px;
        font-size: 13px;
        background: rgba(16, 185, 129, 0.88);
      }
      @media (min-width: 900px) {
        #p5-touch-pad.active { display: none; }
      }
    `;
    document.head.appendChild(st);
    P5.styleEl = st;
  }

  function ensureHud() {
    ensureStyles();
    if (P5.hudEl) return P5.hudEl;

    const hud = document.createElement("div");
    hud.id = "p5-hud";
    hud.innerHTML = `
      <div class="p5-progress-wrap">
        <div class="p5-progress-label">
          <span>CENTRAL Cruzeiros</span>
          <span id="p5-pct">0% • Orla de Messias</span>
        </div>
        <div class="p5-progress-track"><div class="p5-progress-fill" id="p5-bar"></div></div>
      </div>
      <div class="p5-stats-row">
        <div class="p5-stat-box" id="p5-timer">⏱ 45.0s</div>
        <div class="p5-stat-box" id="p5-hull">💥 0/5</div>
      </div>
      <div id="p5-callout"></div>
    `;
    S.wrapper.appendChild(hud);

    const pad = document.createElement("div");
    pad.id = "p5-touch-pad";
    pad.innerHTML = `
      <div class="p5-touch-group">
        <button type="button" class="p5-pad-btn" id="p5-left">◀</button>
        <button type="button" class="p5-pad-btn" id="p5-right">▶</button>
      </div>
      <div class="p5-touch-group">
        <button type="button" class="p5-pad-btn accel" id="p5-accel">ACELERAR</button>
      </div>
    `;
    S.wrapper.appendChild(pad);

    const bindHold = (id, key) => {
      const btn = document.getElementById(id);
      const set = (val) => (e) => {
        e.stopPropagation();
        P5.touch[key] = val;
      };
      btn.addEventListener("pointerdown", set(true));
      ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, set(false)));
    };
    bindHold("p5-left", "left");
    bindHold("p5-right", "right");
    bindHold("p5-accel", "accel");

    P5.hudEl = hud;
    return hud;
  }

  function showCallout(text, duration = 1.5) {
    ensureHud();
    P5.callout.text = text;
    P5.callout.life = 0;
    P5.callout.maxLife = duration;
    const el = document.getElementById("p5-callout");
    if (el) {
      el.textContent = text;
      el.classList.add("show");
    }
  }

  function hideHud() {
    stopAllPhase5Audio();
    if (P5.hudEl) P5.hudEl.classList.remove("active");
    const pad = document.getElementById("p5-touch-pad");
    if (pad) pad.classList.remove("active");
    const callout = document.getElementById("p5-callout");
    if (callout) callout.classList.remove("show");
  }

  function syncHudText() {
    const hud = ensureHud();
    const pad = document.getElementById("p5-touch-pad");
    const show = state.sceneMode === "phase5_cruise" && P5.mode === "playing";
    hud.classList.toggle("active", show);
    if (pad) pad.classList.toggle("active", show);
    if (!show) return;

    const pct = Math.min(100, Math.round((P5.distance / THEME_CONFIG.phase.totalDistance) * 100));
    const hitsCount = Math.min(THEME_CONFIG.phase.maxHits, P5.hits);
    document.getElementById("p5-timer").textContent = `⏱ ${Math.max(0, P5.timeLeft).toFixed(1)}s`;
    document.getElementById("p5-hull").textContent = `💥 ${hitsCount}/${THEME_CONFIG.phase.maxHits}`;
    document.getElementById("p5-pct").textContent = `${pct}% • Orla de Messias`;
    document.getElementById("p5-bar").style.width = `${pct}%`;
  }

  function resetStateOnly() {
    P5.clock = 0;
    P5.dockTimer = 0;
    P5.timeLeft = THEME_CONFIG.phase.durationSec;
    P5.hits = 0;
    P5.distance = 0;
    P5.currentSpeed = 0;
    P5.displayKmh = 0;
    P5.slowTimer = 0;
    P5.spawnTimer = 0.45;
    P5.obstacles = [];
    P5.splashes = [];
    P5.callout = { text: "", life: 0, maxLife: 1.6 };
    P5.finishLine = { spawned: false, z: 1.0, crossed: false };
    P5.ship = { x: 0, vx: 0, tilt: 0, invuln: 0, sinkProgress: 0 };
    P5.flashAlpha = 0;
    P5.shakeTimer = 0;
    P5.shakeIntensity = 0;
    P5.hornPlayedThisRun = false;
    P5.keys.left = false;
    P5.keys.right = false;
    P5.keys.accel = false;
    P5.touch.left = false;
    P5.touch.right = false;
    P5.touch.accel = false;
  }

  function initPhase5(callbacks = {}) {
    loadOptionalAssets();
    ensureHud();
    stopAllPhase5Audio();
    P5.callbacks = { onWin: callbacks.onWin || null, onGameOver: callbacks.onGameOver || null };
    resetStateOnly();
    modalBackdrop.classList.remove("active");
    state.sceneMode = "phase5_cruise";
    P5.mode = "cutscene";
    S.cornerCaption.textContent = "Leve o cruzeiro até outra cidade em segurança.";
    S.cornerCaption.classList.remove("show");
    S.setCtaButton(true, "Embarcar ➡️", true);
    S.showBanner("Porto de São Paulo • Clique em Embarcar ➡️ ou aperte Espaço", 2400);
    if (window.GameMain && window.GameMain.syncHudVisibility) window.GameMain.syncHudVisibility();
    S.cornerCaption.classList.remove("show");
  }

  function openBriefingModal() {
    P5.mode = "briefing";
    hideHud();
    S.cornerCaption.classList.remove("show");
    S.setCtaButton(false);
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">VIAGEM COM A CENTRAL CRUZEIROS</div>
      <div class="modal-title">Ajude Mazin a ir embora de São Paulo em uma viagem de cruzeiro.</div>
      <div class="modal-desc">Use as setas para acelerar e desviar dos obstáculos antes que o tempo acabe.</div>
      <button type="button" class="primary-btn btn-green" id="p5-start-trip">Começar viagem</button>
    `;
    document.getElementById("p5-start-trip").addEventListener("click", (e) => {
      e.stopPropagation();
      modalBackdrop.classList.remove("active");
      startGameplay();
    });
  }

  function startGameplay() {
    if (P5.mode === "playing") return;
    stopAllPhase5Audio();
    ensureAudioCtx();
    resetStateOnly();
    P5.mode = "playing";
    S.setCtaButton(false);
    S.cornerCaption.textContent = "Leve o cruzeiro até outra cidade em segurança.";
    S.cornerCaption.classList.add("show");
    playHornOnce();
    startWaterLoop();
    S.showBanner("Segure W / ↑ (PC) ou toque na tela (celular) para acelerar!", 2400);
    syncHudText();
  }

  function start() {
    initPhase5();
  }

  function onCtaClick() {
    if (state.sceneMode !== "phase5_cruise") return;
    if (P5.mode === "cutscene") {
      openBriefingModal();
    } else if (P5.mode === "briefing") {
      modalBackdrop.classList.remove("active");
      startGameplay();
    }
  }

  function spawnObstacle() {
    const pool = THEME_CONFIG.obstacles;
    const totalW = pool.reduce((acc, item) => acc + item.weight, 0);
    let r = Math.random() * totalW;
    let chosen = pool[0];
    for (const item of pool) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item;
        break;
      }
    }
    const laneHalf = THEME_CONFIG.phase.laneHalfWidth - 45;
    const baseX = (Math.random() * 2 - 1) * laneHalf;
    const isMoving = Math.random() < 0.55;
    P5.obstacles.push({
      ...chosen,
      baseX,
      x: baseX,
      isMoving,
      moveAmp: isMoving ? chosen.moveAmp : 0,
      phase: Math.random() * Math.PI * 2,
      z: 1.0,
      hit: false
    });
  }

  function spawnSplash(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 190;
      P5.splashes.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        r: 4 + Math.random() * 7,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35
      });
    }
  }

  function consumeCampaignLife() {
    const prevLives = state.lives;
    state.lives = Math.max(0, state.lives - 1);
    S.renderHearts(prevLives > 0 ? state.lives : -1);
  }

  function openEndModal(won, reasonType = "hits") {
    if (P5.hudEl) P5.hudEl.classList.remove("active");
    const pad = document.getElementById("p5-touch-pad");
    if (pad) pad.classList.remove("active");
    S.cornerCaption.classList.remove("show");
    S.setCtaButton(false);
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";

    if (won) {
      stopAllPhase5Audio();
      modalBox.innerHTML = `
        <div class="tweet-top-tag">VIAGEM COM A CENTRAL CRUZEIROS</div>
        <div class="modal-title">Mazin atracou na Orla de Messias!</div>
        <button type="button" class="primary-btn btn-green" id="p5-continue-final">Continuar ➡️</button>
      `;
      document.getElementById("p5-continue-final").addEventListener("click", (e) => {
        e.stopPropagation();
        modalBackdrop.classList.remove("active");
        if (typeof P5.callbacks.onWin === "function") {
          P5.callbacks.onWin();
        } else if (window.GamePhaseFinal && typeof window.GamePhaseFinal.start === "function") {
          window.GamePhaseFinal.start();
        } else if (window.GameMain && window.GameMain.resetEntireTest) {
          window.GameMain.resetEntireTest();
        }
      });
      return;
    }

    startFailLoop();
    const outOfCampaignLives = state.lives <= 0;
    const headline = outOfCampaignLives
      ? "Suas vidas acabaram e o cruzeiro afundou!"
      : reasonType === "timeout"
        ? "O tempo esgotou e o combustível também!"
        : "O navio quebrou e afundou porque você bateu em muitos obstáculos!";

    modalBox.innerHTML = `
      <div class="tweet-top-tag">VIAGEM COM A CENTRAL CRUZEIROS</div>
      <div class="modal-title">${headline}</div>
      <button type="button" class="primary-btn btn-red" id="p5-retry">Tentar novamente</button>
    `;

    document.getElementById("p5-retry").addEventListener("click", (e) => {
      e.stopPropagation();
      stopAllPhase5Audio();
      modalBackdrop.classList.remove("active");
      if (typeof P5.callbacks.onGameOver === "function") P5.callbacks.onGameOver();
      if (outOfCampaignLives) {
        if (window.GameMain && window.GameMain.resetEntireTest) window.GameMain.resetEntireTest();
      } else {
        P5.mode = "retry_ready";
        startGameplay();
      }
    });
  }

  function triggerDamage(ob) {
    if (P5.ship.invuln > 0 || P5.mode !== "playing") return;
    P5.hits += 1;
    P5.ship.invuln = 0.85;
    P5.flashAlpha = 0.52;
    P5.shakeTimer = 0.36;
    P5.shakeIntensity = 12;
    spawnSplash(BASE_W * 0.5 + P5.ship.x * 0.55, BASE_H * 0.72, 22);

    const kind = ob ? ob.kind : "log";
    if (kind === "barrel") {
      const pushDir = P5.ship.x >= 0 ? 1 : -1;
      P5.ship.vx += pushDir * 340;
      playSfx("hit");
    } else if (kind === "buoy") {
      P5.slowTimer = 2.0;
      showCallout("Velocidade reduzida", 1.6);
      playSfx("hit");
    } else if (kind === "boat") {
      P5.timeLeft = Math.max(0, P5.timeLeft - 4);
      showCallout("- 4s", 1.5);
      playSfx("hit");
    } else if (kind === "titanic") {
      P5.timeLeft = Math.max(0, P5.timeLeft - 8);
      showCallout("- 8s", 1.6);
      playSfx("hit");
    } else {
      playSfx("hit");
    }

    if (P5.timeLeft <= 0 && P5.mode === "playing") {
      P5.timeLeft = 0;
      P5.failReason = "timeout";
      P5.mode = "gameover";
      stopAudioElement("water", true);
      playSfx("sink");
      consumeCampaignLife();
      openEndModal(false, "timeout");
      return;
    }

    if (P5.hits >= THEME_CONFIG.phase.maxHits) {
      P5.failReason = "hits";
      P5.mode = "gameover";
      stopAudioElement("water", true);
      playSfx("sink");
      consumeCampaignLife();
      setTimeout(() => openEndModal(false, "hits"), 850);
    }
  }

  function update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    P5.clock += safeDt;

    if (state.sceneMode !== "phase5_cruise") {
      hideHud();
      return;
    }

    if (P5.flashAlpha > 0) P5.flashAlpha = Math.max(0, P5.flashAlpha - safeDt * 1.9);
    if (P5.shakeTimer > 0) P5.shakeTimer = Math.max(0, P5.shakeTimer - safeDt);

    if (P5.callout.text) {
      P5.callout.life += safeDt;
      if (P5.callout.life >= P5.callout.maxLife) {
        P5.callout.text = "";
        const el = document.getElementById("p5-callout");
        if (el) el.classList.remove("show");
      }
    }

    for (let i = P5.splashes.length - 1; i >= 0; i--) {
      const sp = P5.splashes[i];
      sp.life += safeDt;
      if (sp.life >= sp.maxLife) {
        P5.splashes.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * safeDt;
      sp.y += sp.vy * safeDt;
      sp.vy += 320 * safeDt;
    }

    if (P5.mode === "cutscene" || P5.mode === "briefing") return;

    if (P5.mode === "docking") {
      P5.dockTimer += safeDt;
      P5.currentSpeed *= Math.pow(0.2, safeDt);
      P5.displayKmh += (0 - P5.displayKmh) * (1 - Math.exp(-3.5 * safeDt));
      P5.ship.x *= Math.pow(0.25, safeDt);
      P5.ship.tilt *= Math.pow(0.2, safeDt);
      if (P5.dockTimer >= THEME_CONFIG.phase.dockingDuration) {
        P5.mode = "won";
        openEndModal(true);
      }
      return;
    }

    if (P5.mode === "gameover") {
      P5.displayKmh += (0 - P5.displayKmh) * (1 - Math.exp(-4 * safeDt));
      P5.ship.sinkProgress = Math.min(1, P5.ship.sinkProgress + safeDt * 1.15);
      return;
    }

    if (P5.mode !== "playing") return;

    P5.timeLeft -= safeDt;
    if (P5.timeLeft <= 0) {
      P5.timeLeft = 0;
      P5.failReason = "timeout";
      P5.mode = "gameover";
      stopAudioElement("water", true);
      playSfx("sink");
      consumeCampaignLife();
      openEndModal(false, "timeout");
      return;
    }

    if (P5.slowTimer > 0) P5.slowTimer = Math.max(0, P5.slowTimer - safeDt);

    const moveLeft = P5.keys.left || P5.touch.left;
    const moveRight = P5.keys.right || P5.touch.right;
    const accelPressed = P5.keys.accel || P5.touch.accel;
    const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    const targetVx = dir * 280;
    const blend = 1 - Math.exp(-THEME_CONFIG.player.inertia * safeDt);
    P5.ship.vx += (targetVx - P5.ship.vx) * blend;
    P5.ship.x += P5.ship.vx * safeDt;

    const maxX = THEME_CONFIG.phase.laneHalfWidth - 40;
    if (P5.ship.x < -maxX) { P5.ship.x = -maxX; P5.ship.vx = 0; }
    else if (P5.ship.x > maxX) { P5.ship.x = maxX; P5.ship.vx = 0; }

    P5.ship.tilt += ((P5.ship.vx / 280) * THEME_CONFIG.player.maxTiltRad - P5.ship.tilt) * blend;
    if (P5.ship.invuln > 0) P5.ship.invuln = Math.max(0, P5.ship.invuln - safeDt);

    const speedFactor = P5.slowTimer > 0 ? 0.52 : 1.0;
    const targetSpeed = accelPressed ? THEME_CONFIG.phase.cruiseSpeed * speedFactor : 0;
    P5.currentSpeed += (targetSpeed - P5.currentSpeed) * (1 - Math.exp(-2.8 * safeDt));
    P5.distance += P5.currentSpeed * safeDt;

    const targetKmh = (P5.currentSpeed / THEME_CONFIG.phase.cruiseSpeed) * THEME_CONFIG.phase.maxKmh;
    P5.displayKmh += (targetKmh - P5.displayKmh) * (1 - Math.exp(-4.5 * safeDt));

    if (!P5.finishLine.spawned && P5.distance >= THEME_CONFIG.phase.totalDistance * 0.9) {
      P5.finishLine.spawned = true;
      P5.finishLine.z = 1.0;
    }

    P5.spawnTimer -= safeDt;
    if (P5.spawnTimer <= 0 && !P5.finishLine.spawned) {
      spawnObstacle();
      P5.spawnTimer = THEME_CONFIG.phase.spawnIntervalMin + Math.random() * (THEME_CONFIG.phase.spawnIntervalMax - THEME_CONFIG.phase.spawnIntervalMin);
    }

    for (let i = P5.obstacles.length - 1; i >= 0; i--) {
      const ob = P5.obstacles[i];
      const worldStep = Math.max(120, P5.currentSpeed * 0.62) * ob.speedScale;
      ob.z -= (worldStep * safeDt) / 1180;
      if (ob.isMoving) {
        ob.x = Math.max(
          -THEME_CONFIG.phase.laneHalfWidth + 30,
          Math.min(THEME_CONFIG.phase.laneHalfWidth - 30, ob.baseX + Math.sin(P5.clock * ob.moveFreq + ob.phase) * ob.moveAmp)
        );
      } else {
        ob.x = ob.baseX;
      }

      if (!ob.hit && ob.z <= 0.22 && ob.z >= 0.04) {
        if (Math.abs(ob.x - P5.ship.x) < THEME_CONFIG.player.hitboxX + ob.radius * 0.72) {
          ob.hit = true;
          triggerDamage(ob);
          if (P5.mode !== "playing") return;
        }
      }
      if (ob.z <= -0.08) P5.obstacles.splice(i, 1);
    }

    if (P5.finishLine.spawned && !P5.finishLine.crossed) {
      const lineStep = Math.max(140, P5.currentSpeed * 0.65);
      P5.finishLine.z -= (lineStep * safeDt) / 1180;
      if (P5.finishLine.z <= 0.14) {
        P5.finishLine.crossed = true;
        P5.distance = THEME_CONFIG.phase.totalDistance;
        P5.mode = "docking";
        P5.dockTimer = 0;
        stopAudioElement("water", true);
        if (P5.hudEl) P5.hudEl.classList.remove("active");
        S.cornerCaption.classList.remove("show");
        playHornOnce();
        S.showBanner("Linha ultrapassada! Atracando na Orla de Messias!", 2200);
      }
    }

    syncHudText();
  }

  function drawPastelSeaAndSky(c, progress, showOrla) {
    const horizonY = BASE_H * 0.42;
    const extLeft = -420;
    const extWidth = BASE_W + 840;

    const sky = c.createLinearGradient(0, -240, 0, horizonY);
    sky.addColorStop(0, THEME_CONFIG.palette.skyTop);
    sky.addColorStop(0.58, THEME_CONFIG.palette.skyMid);
    sky.addColorStop(1, THEME_CONFIG.palette.skyHorizon);
    c.fillStyle = sky;
    c.fillRect(extLeft, -280, extWidth, horizonY + 290);

    c.fillStyle = "rgba(255,255,255,0.72)";
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 340 - P5.clock * 18) % (extWidth + 260)) + (extWidth + 260)) % (extWidth + 260) + extLeft - 130;
      const cy = 65 + (i % 2) * 32;
      c.beginPath();
      c.arc(cx, cy, 34, 0, Math.PI * 2);
      c.arc(cx + 32, cy - 8, 42, 0, Math.PI * 2);
      c.arc(cx + 68, cy, 30, 0, Math.PI * 2);
      c.fill();
    }

    const sea = c.createLinearGradient(0, horizonY, 0, BASE_H + 380);
    sea.addColorStop(0, THEME_CONFIG.palette.seaFar);
    sea.addColorStop(1, THEME_CONFIG.palette.seaNear);
    c.fillStyle = sea;
    c.fillRect(extLeft, horizonY, extWidth, BASE_H - horizonY + 420);

    if (showOrla) {
      drawMessiasOrlaHorizon(c, horizonY, progress);
    }

    const scroll = (P5.distance * 0.008) % 1;
    c.strokeStyle = "rgba(255,255,255,0.34)";
    for (let i = 0; i < 12; i++) {
      const t = (i + scroll) / 12;
      const y = horizonY + Math.pow(t, 1.8) * (BASE_H - horizonY + 340);
      c.lineWidth = 1 + t * 2.5;
      c.beginPath();
      c.moveTo(extLeft, y);
      c.lineTo(extLeft + extWidth, y);
      c.stroke();
    }
  }

  function drawSaoPauloSkyline(c, horizonY) {
    const buildings = [
      { x: -160, w: 68, h: 120, color: "#475569" },
      { x: -86, w: 74, h: 148, color: "#334155" },
      { x: 12, w: 56, h: 128, color: "#64748b" },
      { x: 74, w: 46, h: 96, color: "#475569" },
      { x: 126, w: 68, h: 162, color: "#334155" },
      { x: 200, w: 52, h: 112, color: "#64748b" },
      { x: 258, w: 74, h: 146, color: "#475569" },
      { x: 338, w: 58, h: 102, color: "#334155" },
      { x: 402, w: 62, h: 134, color: "#64748b" },
      { x: 470, w: 48, h: 86, color: "#475569" }
    ];
    c.save();
    for (const b of buildings) {
      const y = horizonY - b.h;
      c.fillStyle = b.color;
      c.fillRect(b.x, y, b.w, b.h);
      c.fillStyle = "rgba(254, 240, 138, 0.55)";
      for (let wy = y + 12; wy < horizonY - 14; wy += 18) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 14) {
          c.fillRect(wx, wy, 6, 8);
        }
      }
    }
    c.restore();
  }

  function drawFinishLine3D(c) {
    if (!P5.finishLine.spawned) return;
    const horizonY = BASE_H * 0.42;
    const depth = 1 - Math.max(0, Math.min(1, P5.finishLine.z));
    const y = horizonY + Math.pow(depth, 1.45) * (BASE_H - horizonY - 95);
    const halfSpan = 160 + depth * 520;
    const thickness = 3 + depth * 9;

    c.save();
    c.setLineDash([22, 14]);
    c.strokeStyle = "#facc15";
    c.lineWidth = thickness;
    c.beginPath();
    c.moveTo(BASE_W * 0.5 - halfSpan, y);
    c.lineTo(BASE_W * 0.5 + halfSpan, y);
    c.stroke();
    c.restore();
  }

  function drawMessiasOrlaHorizon(c, horizonY, progress) {
    const rise = P5.mode === "docking" || P5.mode === "won"
      ? 1
      : Math.min(1, Math.max(0, (progress - THEME_CONFIG.phase.orlaRevealProgress) / (1 - THEME_CONFIG.phase.orlaRevealProgress)));

    const totalBandH = 128;
    const visibleH = Math.max(6, rise * totalBandH);
    const clipTop = horizonY + 8 - visibleH;

    c.save();
    c.globalAlpha = Math.min(1, Math.pow(rise, 0.75));
    c.beginPath();
    c.rect(-420, clipTop, BASE_W + 840, visibleH + 10);
    c.clip();

    c.fillStyle = "#fde68a";
    c.fillRect(-420, horizonY - 64, BASE_W + 840, 64);

    for (let i = -3; i < 13; i++) {
      const tx = 70 + i * 142;
      c.fillStyle = THEME_CONFIG.palette.treeTrunk;
      c.fillRect(tx - 5, horizonY - 46, 10, 28);
      c.fillStyle = THEME_CONFIG.palette.treeCanopy;
      c.beginPath();
      c.arc(tx, horizonY - 58, 28 + (Math.abs(i) % 2) * 6, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = THEME_CONFIG.palette.promenadeStone;
    c.fillRect(-420, horizonY - 22, BASE_W + 840, 34);

    [270, 1030].forEach((px) => {
      c.fillStyle = THEME_CONFIG.palette.pergolado;
      c.fillRect(px, horizonY - 42, 8, 42);
      c.fillRect(px + 132, horizonY - 42, 8, 42);
      c.fillRect(px - 8, horizonY - 48, 156, 8);
    });

    const signW = 290;
    const signX = BASE_W * 0.5 - signW * 0.5;
    const signY = horizonY - 36;
    c.fillStyle = "rgba(255,255,255,0.94)";
    S.roundRect(c, signX, signY, signW, 30, 10);
    c.fill();
    c.fillStyle = "#0f172a";
    c.font = "900 15px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("EU ❤️ MESSIAS", BASE_W * 0.5, signY + 20);
    c.textAlign = "left";
    c.restore();
  }

  function drawObstacle3D(c, ob) {
    const horizonY = BASE_H * 0.42;
    const depth = 1 - Math.max(0, Math.min(1, ob.z));
    const scale = 0.24 + Math.pow(depth, 1.55) * 1.4;
    const y = horizonY + Math.pow(depth, 1.45) * (BASE_H - horizonY - 95);
    const x = BASE_W * 0.5 + ob.x * (0.34 + depth * 0.78);

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);

    if (ob.kind === "log") {
      if (P5.images.log.ready && P5.images.log.img) {
        c.drawImage(P5.images.log.img, -46, -24, 92, 48);
      } else {
        c.fillStyle = "#b45309";
        S.roundRect(c, -44, -14, 88, 28, 10);
        c.fill();
      }
    } else if (ob.kind === "barrel") {
      if (P5.images.barrel.ready && P5.images.barrel.img) {
        c.drawImage(P5.images.barrel.img, -30, -34, 60, 68);
      } else {
        c.fillStyle = "#d97706";
        S.roundRect(c, -22, -28, 44, 56, 10);
        c.fill();
      }
    } else if (ob.kind === "buoy") {
      if (P5.images.buoy.ready && P5.images.buoy.img) {
        c.drawImage(P5.images.buoy.img, -34, -38, 68, 76);
      } else {
        c.fillStyle = "#fb7185";
        c.beginPath(); c.arc(0, 0, 24, 0, Math.PI * 2); c.fill();
      }
    } else if (ob.kind === "boat") {
      if (P5.images.boat.ready && P5.images.boat.img) {
        c.drawImage(P5.images.boat.img, -64, -44, 128, 88);
      } else {
        c.fillStyle = "#9a3412";
        S.roundRect(c, -52, -22, 104, 44, 10);
        c.fill();
      }
    } else if (ob.kind === "titanic") {
      c.fillStyle = "#b45309";
      c.strokeStyle = "#451a03";
      c.lineWidth = 2.5;
      S.roundRect(c, -52, -12, 104, 28, 10);
      c.fill(); c.stroke();
      c.fillStyle = "#6d28d9";
      S.roundRect(c, -18, -10, 44, 16, 7);
      c.fill();
      c.fillStyle = "#f3c6a5";
      c.beginPath(); c.arc(-22, -2, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#92400e";
      c.beginPath(); c.ellipse(-28, -2, 12, 9, 0, 0, Math.PI * 2); c.fill();
      S.drawSpeechBubble(c, 0, -24, ["JACK!"]);
    }
    c.restore();
  }

  function drawCruiseShip(c, x, y, tilt, sinkProgress, invuln, showMazinOnShip = true) {
    c.save();
    c.translate(x, y + sinkProgress * 120);
    c.rotate(tilt);
    if (invuln > 0 && Math.floor(P5.clock * 16) % 2 === 0) c.globalAlpha = 0.55;

    const wakeScale = Math.min(1, P5.currentSpeed / THEME_CONFIG.phase.cruiseSpeed);
    if (wakeScale > 0.05) {
      c.fillStyle = `rgba(255,255,255,${0.55 * wakeScale})`;
      c.beginPath();
      c.moveTo(-52, 62); c.lineTo(52, 62); c.lineTo(95, 168); c.lineTo(-95, 168);
      c.closePath();
      c.fill();
    }

    c.fillStyle = THEME_CONFIG.palette.hullMain;
    c.strokeStyle = "#334155";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-84, 22); c.lineTo(84, 22); c.lineTo(62, 74); c.lineTo(-62, 74);
    c.closePath();
    c.fill(); c.stroke();

    c.fillStyle = THEME_CONFIG.palette.hullAccent;
    c.fillRect(-72, 36, 144, 14);

    for (let wx = -58; wx <= 58; wx += 18) {
      c.fillStyle = "#fef08a";
      c.beginPath(); c.arc(wx, 60, 4, 0, Math.PI * 2); c.fill();
    }

    c.fillStyle = "#0f172a";
    c.font = "900 8.5px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("CENTRAL Cruzeiros", 0, 46);
    c.textAlign = "left";

    c.fillStyle = "#ffffff";
    S.roundRect(c, -66, -26, 132, 48, 12);
    c.fill(); c.stroke();
    for (let wy = -16; wy <= 6; wy += 18) {
      for (let wx = -50; wx <= 50; wx += 16) {
        c.fillStyle = "#7dd3fc";
        c.fillRect(wx - 4, wy, 9, 8);
      }
    }

    c.fillStyle = THEME_CONFIG.palette.deck;
    S.roundRect(c, -46, -52, 92, 28, 10);
    c.fill(); c.stroke();
    for (let wx = -32; wx <= 32; wx += 16) {
      c.fillStyle = "#fef08a";
      c.fillRect(wx - 4, -42, 8, 7);
    }

    c.fillStyle = THEME_CONFIG.palette.funnel;
    S.roundRect(c, -16, -78, 32, 28, 7);
    c.fill(); c.stroke();

    if (showMazinOnShip) {
      c.fillStyle = "#e5b89b";
      c.beginPath(); c.arc(0, -34, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#18181b";
      c.beginPath(); c.arc(0, -37, 11.5, Math.PI, 0); c.fill();
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.strokeRect(-8, -36, 6, 4);
      c.strokeRect(2, -36, 6, 4);
    }
    c.restore();
  }

  function drawSpeedometer(c) {
    const cx = BASE_W - 108;
    const cy = BASE_H - 108;
    const r = 64;
    const ratio = Math.max(0, Math.min(1, P5.displayKmh / THEME_CONFIG.phase.maxKmh));
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;

    c.save();
    c.fillStyle = "rgba(15, 23, 42, 0.9)";
    c.beginPath();
    c.arc(cx, cy, r + 6, 0, Math.PI * 2);
    c.fill();

    c.lineWidth = 9;
    c.lineCap = "round";
    c.strokeStyle = "rgba(255, 255, 255, 0.16)";
    c.beginPath();
    c.arc(cx, cy, r - 8, startAngle, endAngle);
    c.stroke();

    c.strokeStyle = P5.slowTimer > 0 ? "#fb7185" : "#34d399";
    c.beginPath();
    c.arc(cx, cy, r - 8, startAngle, startAngle + (endAngle - startAngle) * ratio);
    c.stroke();

    const angle = startAngle + (endAngle - startAngle) * ratio;
    c.strokeStyle = "#fef08a";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(angle) * (r - 16), cy + Math.sin(angle) * (r - 16));
    c.stroke();

    c.fillStyle = "#f8fafc";
    c.font = "900 24px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(`${Math.round(P5.displayKmh)}`, cx, cy + 28);
    c.fillStyle = "#cbd5e1";
    c.font = "800 11px system-ui, sans-serif";
    c.fillText("KM/H", cx, cy + 44);
    c.restore();
  }

  function drawCutscene() {
    drawPastelSeaAndSky(ctx, 0, false);
    drawSaoPauloSkyline(ctx, BASE_H * 0.42);

    ctx.fillStyle = "#e7e5e4";
    ctx.fillRect(-420, BASE_H * 0.66, BASE_W * 0.48 + 420, BASE_H * 0.34 + 420);

    const shipX = BASE_W * 0.68 + Math.sin(P5.clock * 1.4) * 6;
    drawCruiseShip(ctx, shipX, BASE_H * 0.63, Math.sin(P5.clock * 1.2) * 0.02, 0, 0, false);

    const mx = BASE_W * 0.36;
    const my = BASE_H * 0.62 + Math.abs(Math.sin(P5.clock * 3)) * 2.5;
    ctx.fillStyle = "#1e3a8a";
    S.roundRect(ctx, mx - 18, my - 24, 36, 42, 10);
    ctx.fill();
    ctx.fillStyle = "#e5b89b";
    ctx.beginPath();
    ctx.arc(mx, my - 40, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(mx, my - 43, 17.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mx - 12, my - 43, 9, 6);
    ctx.strokeRect(mx + 3, my - 43, 9, 6);

    S.drawSpeechBubble(ctx, mx + 72, my - 104, THEME_CONFIG.cutscene.bubbleLines);
  }

  function render() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const isCutsceneMode = P5.mode === "cutscene" || P5.mode === "briefing";
    const { scale, offsetX: offX, offsetY: offY } = getViewportTransform(
      cw,
      ch,
      isCutsceneMode ? 0.92 : 1.0
    );

    let shakeX = 0, shakeY = 0;
    if (P5.shakeTimer > 0) {
      shakeX = (Math.random() * 2 - 1) * P5.shakeIntensity * scale;
      shakeY = (Math.random() * 2 - 1) * P5.shakeIntensity * scale;
    }

    ctx.translate(offX + shakeX, offY + shakeY);
    ctx.scale(scale, scale);

    if (isCutsceneMode) {
      drawCutscene();
    } else {
      const progress = Math.min(1, P5.distance / THEME_CONFIG.phase.totalDistance);
      const showOrla = progress >= THEME_CONFIG.phase.orlaRevealProgress || P5.mode === "docking" || P5.mode === "won";
      drawPastelSeaAndSky(ctx, progress, showOrla);

      drawFinishLine3D(ctx);

      const sorted = [...P5.obstacles].sort((a, b) => b.z - a.z);
      for (const ob of sorted) drawObstacle3D(ctx, ob);

      const shipScreenX = BASE_W * 0.5 + P5.ship.x * 0.72;
      const shipScreenY = BASE_H * 0.74 - (P5.mode === "docking" ? Math.min(1, P5.dockTimer / THEME_CONFIG.phase.dockingDuration) * 85 : 0);
      drawCruiseShip(ctx, shipScreenX, shipScreenY, P5.ship.tilt, P5.ship.sinkProgress, P5.ship.invuln, true);

      for (const sp of P5.splashes) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.fillStyle = THEME_CONFIG.palette.foam;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawSpeedometer(ctx);
    }

    if (P5.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${P5.flashAlpha})`;
      ctx.fillRect(-420, -280, BASE_W + 840, BASE_H + 700);
    }

    ctx.restore();
  }

  function destroy() {
    hideHud();
    S.cornerCaption.classList.remove("show");
    resetStateOnly();
    P5.mode = "off";
  }

  window.addEventListener("keydown", (e) => {
    if (state.sceneMode !== "phase5_cruise") return;
    if (P5.mode === "cutscene" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      openBriefingModal();
      return;
    }
    if (P5.mode === "briefing" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      modalBackdrop.classList.remove("active");
      startGameplay();
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") P5.keys.left = true;
    else if (e.code === "ArrowRight" || e.code === "KeyD") P5.keys.right = true;
    else if (e.code === "ArrowUp" || e.code === "KeyW") P5.keys.accel = true;
    else if (e.code === "Space" && (P5.mode === "gameover" || P5.mode === "won")) {
      e.preventDefault();
      stopAllPhase5Audio();
      modalBackdrop.classList.remove("active");
      if (P5.mode === "won" || state.lives <= 0) {
        if (window.GameMain && window.GameMain.resetEntireTest) window.GameMain.resetEntireTest();
      } else {
        P5.mode = "retry_ready";
        startGameplay();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") P5.keys.left = false;
    else if (e.code === "ArrowRight" || e.code === "KeyD") P5.keys.right = false;
    else if (e.code === "ArrowUp" || e.code === "KeyW") P5.keys.accel = false;
  });

  window.GamePhase5 = {
    start,
    initPhase5,
    update,
    render,
    destroy,
    reset: resetStateOnly,
    hideHud,
    onCtaClick,
    isPlaying: () => state.sceneMode === "phase5_cruise" && P5.mode === "playing",
    config: { THEME_CONFIG, ASSETS_CONFIG }
  };
})();