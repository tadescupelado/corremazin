(() => {
  const S = window.GameShared;
  const { state, ctx, sceneCanvas, modalBackdrop, modalBox } = S;

  const GOAL_BRL = 200;
  const TIME_LIMIT = 30;
  const CORRIDOR_LEN = 3600;
  const CORRIDOR_TOP = 250;
  const CORRIDOR_BOTTOM = 605;
  const DOOR_X = CORRIDOR_LEN - 190;

  const HINT_TEXT =
    "Cuidado para não esbarrar no chefe e nem nos outros funcionários. Fique atento aos itens estragados.";

  const ITEM_CATALOG = [
    { name: "Café expresso", emoji: "☕", cat: "Bebidas", value: 10, color: "#6f4e37" },
    { name: "Leite", emoji: "🥛", cat: "Bebidas", value: 10, color: "#f8fafc" },
    { name: "Suco natural", emoji: "🧃", cat: "Bebidas", value: 15, color: "#fb923c" },
    { name: "Iogurte", emoji: "🫙", cat: "Bebidas", value: 15, color: "#fbcfe8" },
    { name: "Pão francês", emoji: "🥖", cat: "Pães e massas", value: 5, color: "#eab308" },
    { name: "Croissant", emoji: "🥐", cat: "Pães e massas", value: 20, color: "#d97706" },
    { name: "Pão de queijo", emoji: "🧀", cat: "Pães e massas", value: 15, color: "#facc15" },
    { name: "Geleias", emoji: "🍓", cat: "Acompanhamentos e pastas", value: 15, color: "#e11d48" },
    { name: "Queijo", emoji: "🧈", cat: "Frios e laticínios", value: 25, color: "#fde047" },
    { name: "Presunto", emoji: "🥓", cat: "Frios e laticínios", value: 25, color: "#fda4af" },
    { name: "Ovos mexidos", emoji: "🍳", cat: "Pratos quentes e proteínas", value: 30, color: "#fef08a" },
    { name: "Panqueca", emoji: "🥞", cat: "Pratos quentes e proteínas", value: 25, color: "#c2410c" },
    { name: "Melancia", emoji: "🍉", cat: "Frutas e cereais", value: 20, color: "#f43f5e" },
    { name: "Banana", emoji: "🍌", cat: "Frutas e cereais", value: 10, color: "#fde047" },
    { name: "Salada de frutas", emoji: "🥗", cat: "Frutas e cereais", value: 30, color: "#4ade80" },
    { name: "Bolo", emoji: "🍰", cat: "Bolos e doces", value: 30, color: "#f9a8d4" },
    { name: "Biscoitos", emoji: "🍪", cat: "Bolos e doces", value: 20, color: "#d6a26a" }
  ];

  const P2 = {
    mode: "off",
    cutsceneTimer: 0,
    cutsceneReady: false,
    timeLeft: TIME_LIMIT,
    collected: 0,
    camX: 0,
    clock: 0,
    doorCooldown: 0,
    player: {
      x: 150,
      y: 430,
      vx: 0,
      vy: 0,
      walkPhase: 0,
      slowTimer: 0,
      stunTimer: 0,
      bossCooldown: 0,
      internCooldown: 0
    },
    keys: {},
    pointerTarget: null,
    items: [],
    obstacles: [],
    cars: [],
    popups: [],
    resultType: null,
    hudEl: null,
    captionEl: null
  };

  function getViewportTransform(cw, ch) {
    const isPortrait = ch > cw;
    const fitW = cw / S.BASE_W;
    const fitH = ch / S.BASE_H;
    const scale = isPortrait
      ? Math.max(fitW * 0.96, Math.min(fitH * 0.62, fitW * 1.18))
      : Math.max(fitW, fitH);
    const offsetX = (cw - S.BASE_W * scale) * 0.5;
    const offsetY = (ch - S.BASE_H * scale) * 0.5;
    return { isPortrait, scale, offsetX, offsetY };
  }

  function ensureHud() {
    if (!P2.hudEl) {
      const el = document.createElement("div");
      el.id = "p2-office-hud";
      el.style.cssText = [
        "position:absolute;top:calc(118px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);",
        "z-index:16;display:none;flex-direction:column;align-items:center;gap:6px;",
        "width:min(620px,calc(100vw - 24px));pointer-events:none;"
      ].join("");
      el.innerHTML = `
        <div style="display:flex;gap:14px;align-items:center;background:rgba(15,23,42,0.92);border:1px solid rgba(255,255,255,0.24);padding:8px 18px;border-radius:999px;font-size:15px;font-weight:900;color:#f8fafc;box-shadow:0 8px 24px rgba(0,0,0,0.28);white-space:nowrap;">
          <span id="p2-money">R$ 0 / R$ 200</span>
          <span style="opacity:0.45;">•</span>
          <span id="p2-timer">30.0s</span>
        </div>
        <div style="position:relative;width:100%;height:11px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.25);border-radius:999px;overflow:hidden;">
          <div id="p2-progress-fill" style="height:100%;width:0%;background:linear-gradient(90deg,#38bdf8,#22c55e);transition:width 0.12s ease;"></div>
          <div id="p2-marker" style="position:absolute;top:-2px;left:0%;width:15px;height:15px;margin-left:-7.5px;border-radius:999px;background:#facc15;border:2px solid #0f172a;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;width:100%;font-size:10px;font-weight:700;color:#e2e8f0;text-shadow:0 1px 3px rgba(0,0,0,0.8);padding:0 2px;">
          <span>ENTRADA</span>
          <span>CORREDOR</span>
          <span>REFEITÓRIO</span>
        </div>
      `;
      S.wrapper.appendChild(el);
      P2.hudEl = el;
    }

    if (!P2.captionEl) {
      const cap = document.createElement("div");
      cap.id = "p2-office-caption";
      cap.style.cssText = [
        "position:absolute;left:calc(12px + env(safe-area-inset-left));bottom:calc(16px + env(safe-area-inset-bottom));z-index:16;display:none;",
        "max-width:min(430px,calc(100vw - 24px));padding:8px 12px;border-radius:12px;",
        "background:rgba(15,23,42,0.88);border:1px solid rgba(255,255,255,0.18);",
        "color:#f8fafc;font-size:11.5px;font-weight:700;line-height:1.35;pointer-events:none;"
      ].join("");
      cap.textContent = "Colete R$ 200 em itens de café da manhã e chegue ao refeitório em menos de 30 segundos";
      S.wrapper.appendChild(cap);
      P2.captionEl = cap;
    }

    return P2.hudEl;
  }

  function hideHud() {
    if (P2.hudEl) P2.hudEl.style.display = "none";
    if (P2.captionEl) P2.captionEl.style.display = "none";
  }

  function closeModal() {
    if (modalBackdrop) modalBackdrop.classList.remove("active");
  }

  function openIntroModal() {
    if (!modalBackdrop || !modalBox) {
      beginGameplay();
      return;
    }
    P2.mode = "briefing";
    hideHud();
    S.setCtaButton(false);

    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">CAFÉ DA MANHÃ NA EMPRESA</div>
      <div class="modal-title">Colete R$ 200 em café da manhã e chegue ao refeitório antes do tempo se esgotar.</div>
      <div class="modal-desc">${HINT_TEXT}</div>
      <button type="button" class="primary-btn btn-green" id="p2-start-btn">Começar fase.</button>
    `;

    document.getElementById("p2-start-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeModal();
      beginGameplay();
    });
  }

  function openResultModal(type) {
    if (!modalBackdrop || !modalBox) return;
    hideHud();
    S.setCtaButton(false);

    const amount = Math.max(0, P2.collected);

    if (type === "win") {
      modalBackdrop.classList.add("active");
      modalBox.className = "modal-card dark-card";
      modalBox.innerHTML = `
        <div class="success-badge">CAFÉ DA MANHÃ NA EMPRESA</div>
        <div class="modal-title">Café garantido! Você reuniu R$ ${P2.collected} / R$ ${GOAL_BRL}.</div>
        <div class="modal-desc">A equipe foi servida a tempo.</div>
        <button type="button" class="primary-btn btn-green" id="p2-next-btn">Continuar ➡️</button>
      `;

      document.getElementById("p2-next-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        closeModal();
        hideHud();
        window.GameMain.enterPhase3Almocos();
      });
      return;
    }

    const isOutOfLives = state.lives <= 0;
    const objectiveText =
      type === "shortfall"
        ? `Você coletou apenas R$ ${amount} e não conseguiu servir toda a empresa`
        : "O tempo esgotou!";

    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">${isOutOfLives ? "SEM CORAÇÕES • FIM DA LINHA" : "CAFÉ DA MANHÃ NA EMPRESA"}</div>
      <div class="modal-title">${objectiveText}</div>
      <div class="modal-desc">${isOutOfLives ? "Suas vidas acabaram. O jogo vai recomeçar do início." : HINT_TEXT}</div>
      <button type="button" class="primary-btn btn-red" id="p2-retry-btn">${isOutOfLives ? "Recomeçar com 7 corações" : "Tentar novamente."}</button>
    `;

    document.getElementById("p2-retry-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (isOutOfLives) {
        hideHud();
        window.GameMain.resetEntireTest();
      } else {
        resetGameplayState();
        openIntroModal();
      }
    });
  }

  function updateHud() {
    const el = ensureHud();
    if (state.sceneMode !== "office_breakfast" || P2.mode !== "playing") {
      hideHud();
      return;
    }
    el.style.display = "flex";
    if (P2.captionEl) P2.captionEl.style.display = "block";

    const moneyEl = document.getElementById("p2-money");
    const timerEl = document.getElementById("p2-timer");
    const fillEl = document.getElementById("p2-progress-fill");
    const markerEl = document.getElementById("p2-marker");

    const pctMoney = Math.max(0, Math.min(100, (P2.collected / GOAL_BRL) * 100));
    const pctPos = Math.max(0, Math.min(100, ((P2.player.x - 150) / (DOOR_X - 150)) * 100));
    moneyEl.textContent = `R$ ${P2.collected} / R$ ${GOAL_BRL}`;
    timerEl.textContent = `${Math.max(0, P2.timeLeft).toFixed(1)}s`;
    timerEl.style.color = P2.timeLeft <= 8 ? "#fca5a5" : "#f8fafc";
    fillEl.style.width = `${pctMoney}%`;
    markerEl.style.left = `${pctPos}%`;
  }

  function seedCorridorEntities() {
    P2.items = [];
    const totalItems = 36;
    for (let i = 0; i < totalItems; i++) {
      const tpl = ITEM_CATALOG[i % ITEM_CATALOG.length];
      const spoiled = Math.random() < 0.24;
      P2.items.push({
        id: i,
        ...tpl,
        spoiled,
        collected: false,
        x: 340 + (i / totalItems) * (CORRIDOR_LEN - 660) + (Math.random() - 0.5) * 65,
        y: CORRIDOR_TOP + 45 + Math.random() * (CORRIDOR_BOTTOM - CORRIDOR_TOP - 90)
      });
    }

    P2.obstacles = [];
    const types = ["boss", "mop", "intern"];
    for (let i = 0; i < 15; i++) {
      const kind = types[i % types.length];
      const baseX = 520 + i * 195;
      P2.obstacles.push({
        id: i,
        kind,
        x: baseX,
        y: CORRIDOR_TOP + 55 + Math.random() * (CORRIDOR_BOTTOM - CORRIDOR_TOP - 110),
        minX: baseX - 95,
        maxX: baseX + 95,
        vx: (kind === "boss" ? 78 : kind === "mop" ? 55 : 44) * (i % 2 === 0 ? 1 : -1),
        phase: i * 1.1
      });
    }

    P2.cars = [
      { x: -200, speed: 290, dir: 1, color: "#93c5fd", lane: 0 },
      { x: 520, speed: 260, dir: 1, color: "#fca5a5", lane: 0 },
      { x: 1240, speed: 310, dir: 1, color: "#fde68a", lane: 0 },
      { x: 1180, speed: -275, dir: -1, color: "#a7f3d0", lane: 1 },
      { x: 380, speed: -300, dir: -1, color: "#ddd6fe", lane: 1 }
    ];
    P2.popups = [];
  }

  function addPopup(text, color, opts = {}) {
    P2.popups.push({
      text,
      color,
      life: 0,
      maxLife: opts.maxLife || 2.0,
      yOffset: opts.yOffset || 0,
      badge: opts.badge || null,
      fontSize: opts.fontSize || 34
    });
  }

  function resetGameplayState() {
    closeModal();
    state.sceneMode = "office_breakfast";
    P2.timeLeft = TIME_LIMIT;
    P2.collected = 0;
    P2.camX = 0;
    P2.clock = 0;
    P2.doorCooldown = 0;
    P2.player.x = 150;
    P2.player.y = 430;
    P2.player.slowTimer = 0;
    P2.player.stunTimer = 0;
    P2.player.bossCooldown = 0;
    P2.player.internCooldown = 0;
    P2.resultType = null;
    P2.keys = {};
    P2.pointerTarget = null;
    seedCorridorEntities();
    S.setCtaButton(false);
    S.renderHearts();
    window.GameMain.syncHudVisibility();
    updateHud();
  }

  function start() {
    S.ensureAudio();
    resetGameplayState();
    P2.mode = "cutscene";
    P2.cutsceneTimer = 0;
    P2.cutsceneReady = false;
    S.showBanner("Fase 2 • Rua da empresa (manhã)", 1600);
  }

  function openBriefing() {
    if (state.sceneMode !== "office_breakfast" || P2.mode !== "cutscene") return;
    S.ensureAudio();
    P2.keys = {};
    P2.pointerTarget = null;
    openIntroModal();
  }

  function beginGameplay() {
    if (state.sceneMode !== "office_breakfast") return;
    S.ensureAudio();
    closeModal();
    P2.mode = "playing";
    P2.keys = {};
    P2.pointerTarget = null;
    S.setCtaButton(false);
    updateHud();
    S.showBanner("Colete R$ 200 até o refeitório em 30s!", 2200);
  }

  function handleAction() {
    if (state.sceneMode !== "office_breakfast") return;
    if (P2.mode === "cutscene" && P2.cutsceneReady) {
      openBriefing();
    } else if (P2.mode === "briefing") {
      beginGameplay();
    }
  }

  function finishPhase(type) {
    P2.mode = "result";
    P2.resultType = type;
    P2.keys = {};
    P2.pointerTarget = null;
    if (type === "win") {
      S.playSound("green");
    } else {
      const prevLives = state.lives;
      state.lives = Math.max(0, state.lives - 1);
      S.renderHearts(prevLives > 0 ? state.lives : -1);
      S.playSound("jolt");
    }
    openResultModal(type);
  }

  function onCtaClick() {
    if (state.sceneMode !== "office_breakfast") return;
    if (P2.mode === "cutscene" && P2.cutsceneReady) {
      openBriefing();
      return;
    }
    if (P2.mode === "briefing") {
      beginGameplay();
      return;
    }
    if (P2.mode === "result") {
      if (P2.resultType === "win") {
        hideHud();
        window.GameMain.enterPhase3Almocos();
      } else if (state.lives <= 0) {
        hideHud();
        window.GameMain.resetEntireTest();
      } else {
        resetGameplayState();
        openIntroModal();
      }
    }
  }

  function update(dt) {
    if (state.sceneMode !== "office_breakfast") {
      hideHud();
      return;
    }

    P2.clock += dt;

    if (P2.mode === "cutscene") {
      hideHud();
      P2.cutsceneTimer += dt;
      for (const car of P2.cars) {
        car.x += car.speed * dt;
        if (car.speed > 0 && car.x > S.BASE_W + 260) car.x = -260;
        if (car.speed < 0 && car.x < -260) car.x = S.BASE_W + 260;
      }
      if (P2.cutsceneTimer >= 2.2 && !P2.cutsceneReady) {
        P2.cutsceneReady = true;
        S.setCtaButton(true, "Entrar no prédio para o café da manhã ➡️", true);
      }
      return;
    }

    if (P2.mode !== "playing") {
      hideHud();
      return;
    }

    P2.timeLeft -= dt;
    if (P2.timeLeft <= 0) {
      P2.timeLeft = 0;
      finishPhase("timeout");
      return;
    }

    const p = P2.player;
    if (P2.doorCooldown > 0) P2.doorCooldown = Math.max(0, P2.doorCooldown - dt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.bossCooldown > 0) p.bossCooldown = Math.max(0, p.bossCooldown - dt);
    if (p.internCooldown > 0) p.internCooldown = Math.max(0, p.internCooldown - dt);

    let dx = 0;
    let dy = 0;
    if (p.stunTimer <= 0) {
      if (P2.keys["ArrowLeft"] || P2.keys["KeyA"]) dx -= 1;
      if (P2.keys["ArrowRight"] || P2.keys["KeyD"]) dx += 1;
      if (P2.keys["ArrowUp"] || P2.keys["KeyW"]) dy -= 1;
      if (P2.keys["ArrowDown"] || P2.keys["KeyS"]) dy += 1;

      if (dx === 0 && dy === 0 && P2.pointerTarget) {
        const tx = P2.pointerTarget.x - p.x;
        const ty = P2.pointerTarget.y - p.y;
        const dist = Math.hypot(tx, ty);
        if (dist > 14) {
          dx = tx / dist;
          dy = ty / dist;
        }
      }
    }

    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
      const baseSpeed = p.slowTimer > 0 ? 135 : 330;
      p.x += dx * baseSpeed * dt;
      p.y += dy * baseSpeed * 0.72 * dt;
      p.walkPhase += dt * (p.slowTimer > 0 ? 5.5 : 13);
    }

    p.x = Math.max(90, Math.min(CORRIDOR_LEN - 90, p.x));
    p.y = Math.max(CORRIDOR_TOP + 24, Math.min(CORRIDOR_BOTTOM - 16, p.y));

    const targetCam = Math.max(0, Math.min(CORRIDOR_LEN - S.BASE_W, p.x - S.BASE_W * 0.36));
    P2.camX += (targetCam - P2.camX) * Math.min(1, dt * 8);

    for (const item of P2.items) {
      if (item.collected) continue;
      if (Math.hypot(p.x - item.x, p.y - item.y) < 42) {
        item.collected = true;
        if (item.spoiled) {
          P2.collected -= item.value;
          S.playSound("jolt");
          addPopup(`-R$ ${item.value}`, "#ef4444", { fontSize: 38 });
        } else {
          P2.collected += item.value;
          S.playSound("green");
          addPopup(`+R$ ${item.value}`, "#22c55e", { fontSize: 38 });
        }
      }
    }

    for (const obs of P2.obstacles) {
      obs.x += obs.vx * dt;
      obs.phase += dt * 4.5;
      if (obs.x >= obs.maxX) { obs.x = obs.maxX; obs.vx = -Math.abs(obs.vx); }
      if (obs.x <= obs.minX) { obs.x = obs.minX; obs.vx = Math.abs(obs.vx); }

      if (Math.hypot(p.x - obs.x, p.y - obs.y) < 46) {
        if (obs.kind === "boss" && p.bossCooldown <= 0) {
          p.bossCooldown = 1.6;
          P2.timeLeft = Math.max(0, P2.timeLeft - 10);
          S.playSound("jolt");
          addPopup("-10 segundos", "#ef4444", { fontSize: 36 });
        } else if (obs.kind === "mop" && p.slowTimer <= 0) {
          p.slowTimer = 2.0;
          S.playSound("yellow");
          addPopup("Cuidado, piso molhado", "#facc15", { badge: "warn", fontSize: 30 });
        } else if (obs.kind === "intern" && p.internCooldown <= 0) {
          p.internCooldown = 2.6;
          p.stunTimer = 2.0;
          S.playSound("whoosh");
          addPopup("Desculpe te segurar um pouco, estou com uma dúvida", "#f8fafc", { fontSize: 27 });
        }
      }
    }

    for (let i = P2.popups.length - 1; i >= 0; i--) {
      const pop = P2.popups[i];
      pop.life += dt;
      pop.yOffset -= 24 * dt;
      if (pop.life >= pop.maxLife) P2.popups.splice(i, 1);
    }

    if (p.x >= DOOR_X - 24) {
      if (P2.collected >= GOAL_BRL) {
        finishPhase("win");
        return;
      }
      if (P2.doorCooldown <= 0) {
        P2.doorCooldown = 2.0;
        finishPhase("shortfall");
        return;
      }
    }

    updateHud();
  }

  function drawCharacter(c, x, y, opts) {
    const {
      shirt = "#38bdf8",
      pants = "#334155",
      hair = "#1e293b",
      skin = "#fde6d8",
      label = "",
      walkPhase = 0,
      role = "player"
    } = opts;

    const bob = Math.abs(Math.sin(walkPhase)) * 4;
    const swing = Math.sin(walkPhase) * 6;
    const lean = role === "mop" ? Math.sin(walkPhase * 0.9) * 0.16 : 0;

    c.save();
    c.translate(x, y);
    if (lean !== 0) c.rotate(lean);

    c.fillStyle = "rgba(15, 23, 42, 0.25)";
    c.beginPath();
    c.ellipse(0, 34, 20, 7, 0, 0, Math.PI * 2);
    c.fill();

    if (role === "intern") {
      c.fillStyle = "#475569";
      S.roundRect(c, -22, -12 - bob, 11, 25, 4);
      c.fill();
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.stroke();
    }

    c.strokeStyle = pants;
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-6, 12 - bob);
    c.lineTo(-6 - swing * 0.5, 32);
    c.moveTo(6, 12 - bob);
    c.lineTo(6 + swing * 0.5, 32);
    c.stroke();

    c.fillStyle = shirt;
    S.roundRect(c, -14, -12 - bob, 28, 26, 8);
    c.fill();
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2;
    c.stroke();

    if (role === "boss") {
      c.fillStyle = "#f8fafc";
      c.beginPath();
      c.moveTo(-5, -12 - bob);
      c.lineTo(5, -12 - bob);
      c.lineTo(0, 4 - bob);
      c.closePath();
      c.fill();
      c.fillStyle = "#dc2626";
      c.fillRect(-2, -10 - bob, 4, 18);
    }

    c.strokeStyle = skin;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-14, -6 - bob);
    c.lineTo(-20, 8 - bob + swing * 0.35);
    c.moveTo(14, -6 - bob);
    c.lineTo(20, 8 - bob - swing * 0.35);
    c.stroke();

    if (role === "intern") {
      c.fillStyle = "#1e293b";
      S.roundRect(c, 12, -2 - bob, 18, 13, 2);
      c.fill();
      c.fillStyle = "#e2e8f0";
      c.fillRect(15, 1 - bob, 12, 3);
    }

    if (role === "mop") {
      const pull = Math.sin(walkPhase * 0.9) * 10;
      c.strokeStyle = "#78350f";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(14, 4 - bob);
      c.lineTo(24 + pull, 34);
      c.stroke();
      c.fillStyle = "#e2e8f0";
      c.strokeStyle = "#334155";
      c.lineWidth = 2;
      S.roundRect(c, 10 + pull, 29, 28, 10, 4);
      c.fill();
      c.stroke();
    }

    const hy = -27 - bob;
    c.fillStyle = skin;
    c.beginPath();
    c.arc(0, hy, 16, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.stroke();

    c.fillStyle = hair;
    c.beginPath();
    c.arc(0, hy - 3, 16.5, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();

    if (role === "boss") {
      c.fillStyle = "#1e293b";
      S.roundRect(c, -18, hy - 20, 36, 8, 4);
      c.fill();
      S.roundRect(c, -11, hy - 30, 22, 12, 4);
      c.fill();
    }

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-6, hy + 1, 2.6, 0, Math.PI * 2);
    c.arc(6, hy + 1, 2.6, 0, Math.PI * 2);
    c.fill();

    if (label) {
      c.fillStyle = "rgba(15, 23, 42, 0.9)";
      S.roundRect(c, -34, hy - 38, 68, 18, 6);
      c.fill();
      c.fillStyle = "#fef08a";
      c.font = "800 10px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText(label, 0, hy - 26);
      c.textAlign = "left";
    }
    c.restore();
  }

  function drawCutscene(scale, offsetX, offsetY) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const sky = ctx.createLinearGradient(0, 0, 0, 480);
    sky.addColorStop(0, "#bae6fd");
    sky.addColorStop(1, "#fef9c3");
    ctx.fillStyle = sky;
    ctx.fillRect(-360, -180, S.BASE_W + 720, 760);

    const buildings = [
      { x: 40, w: 190, h: 300, c: "#e2e8f0" },
      { x: 260, w: 220, h: 350, c: "#cbd5e1" },
      { x: 520, w: 200, h: 280, c: "#fed7aa" },
      { x: 760, w: 240, h: 365, c: "#ddd6fe" },
      { x: 1040, w: 230, h: 315, c: "#bfdbfe" }
    ];
    for (const b of buildings) {
      ctx.fillStyle = b.c;
      S.roundRect(ctx, b.x, 420 - b.h, b.w, b.h, 8);
      ctx.fill();
      ctx.fillStyle = "#64748b";
      for (let wy = 450 - b.h; wy < 380; wy += 42) {
        for (let wx = b.x + 20; wx < b.x + b.w - 30; wx += 42) {
          ctx.fillRect(wx, wy, 22, 24);
        }
      }
    }

    ctx.fillStyle = "#64748b";
    ctx.fillRect(-360, 420, S.BASE_W + 720, 360);
    ctx.fillStyle = "#fef08a";
    for (let rx = -240; rx < S.BASE_W + 360; rx += 90) {
      ctx.fillRect(rx, 525, 48, 8);
    }

    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-360, 395, S.BASE_W + 720, 34);

    for (const car of P2.cars) {
      const cy = car.lane === 0 ? 452 : 548;
      ctx.fillStyle = car.color;
      S.roundRect(ctx, car.x, cy, 136, 44, 12);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(car.x + 30, cy + 44, 12, 0, Math.PI * 2);
      ctx.arc(car.x + 106, cy + 44, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCharacter(ctx, 480, 368, {
      shirt: "#2563eb",
      pants: "#1e293b",
      label: "MAZIN",
      walkPhase: Math.sin(P2.cutsceneTimer * 4) * 0.4,
      role: "player"
    });

    S.drawSpeechBubble(ctx, 480, 232, ["Ufa, esse vagão foi difícil."]);
    if (P2.cutsceneTimer >= 1.0) {
      S.drawSpeechBubble(ctx, 730, 294, ["Agora vamos para esse café da manhã + q pfto."]);
    }

    ctx.restore();
  }

  function drawOfficeDecor(parallaxX) {
    const winSpan = 420;
    const startIdx = Math.floor(parallaxX / winSpan) - 1;
    const endIdx = startIdx + Math.ceil((S.BASE_W + 800) / winSpan) + 2;

    for (let i = startIdx; i <= endIdx; i++) {
      const wx = i * winSpan - (parallaxX % winSpan);
      ctx.save();
      ctx.fillStyle = "#bae6fd";
      S.roundRect(ctx, wx + 60, 74, 180, 122, 10);
      ctx.fill();

      const bShift = (parallaxX * 0.35) % 120;
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(wx + 76 - bShift * 0.25, 118, 44, 78);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(wx + 132 - bShift * 0.25, 102, 48, 94);
      ctx.fillStyle = "#a5b4fc";
      ctx.fillRect(wx + 188 - bShift * 0.25, 130, 42, 66);

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 4;
      S.roundRect(ctx, wx + 60, 74, 180, 122, 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + 150, 74);
      ctx.lineTo(wx + 150, 196);
      ctx.stroke();
      ctx.restore();
    }

    for (let x = 240; x < CORRIDOR_LEN - 450; x += 680) {
      ctx.fillStyle = "#e2e8f0";
      S.roundRect(ctx, x, 178, 38, 68, 6);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      S.roundRect(ctx, x + 7, 152, 24, 28, 8);
      ctx.fill();

      ctx.fillStyle = "#92400e";
      S.roundRect(ctx, x + 170, 208, 92, 38, 5);
      ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      S.roundRect(ctx, x + 190, 184, 52, 24, 4);
      ctx.fill();

      ctx.fillStyle = "#c2410c";
      S.roundRect(ctx, x + 360, 214, 26, 32, 4);
      ctx.fill();
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.arc(x + 373, 202, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTiledFloor() {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-200, CORRIDOR_TOP, CORRIDOR_LEN + 400, CORRIDOR_BOTTOM - CORRIDOR_TOP + 360);

    const tileW = 72;
    const tileH = 54;
    for (let x = -200; x < CORRIDOR_LEN + 300; x += tileW) {
      for (let y = CORRIDOR_TOP; y < CORRIDOR_BOTTOM + 340; y += tileH) {
        const checker = ((Math.floor(x / tileW) + Math.floor(y / tileH)) & 1) === 0;
        ctx.fillStyle = checker ? "#e2e8f0" : "#dbe4ee";
        ctx.fillRect(x, y, tileW, tileH);
        ctx.strokeStyle = "rgba(100,116,139,0.28)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, tileW, tileH);
      }
    }
  }

  function drawPopups(cw, ch) {
    for (const pop of P2.popups) {
      const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const x = cw * 0.5;
      const y = ch * 0.34 + pop.yOffset;
      const fontSize = Math.min(pop.fontSize, Math.max(18, Math.round(cw * 0.065)));

      if (pop.badge === "warn") {
        const boxW = Math.min(420, cw - 32);
        ctx.fillStyle = "#facc15";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 3;
        S.roundRect(ctx, x - boxW * 0.5, y - 26, boxW, 52, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
        ctx.fillText(pop.text, x, y + 1);
      } else {
        ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
        ctx.strokeText(pop.text, x, y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, x, y);
      }
      ctx.restore();
    }
  }

  function draw() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const { scale, offsetX, offsetY } = getViewportTransform(cw, ch);

    if (P2.mode === "cutscene") {
      drawCutscene(scale, offsetX, offsetY);
      return;
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.translate(-P2.camX, 0);

    const wall = ctx.createLinearGradient(0, 0, 0, CORRIDOR_TOP);
    wall.addColorStop(0, "#e0f2fe");
    wall.addColorStop(1, "#f8fafc");
    ctx.fillStyle = wall;
    ctx.fillRect(-200, -240, CORRIDOR_LEN + 400, CORRIDOR_TOP + 240);

    drawOfficeDecor(P2.camX);
    drawTiledFloor();

    ctx.fillStyle = "#16a34a";
    S.roundRect(ctx, DOOR_X, CORRIDOR_TOP - 40, 130, 210, 12);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("REFEITÓRIO", DOOR_X + 65, CORRIDOR_TOP - 52);
    ctx.textAlign = "left";

    for (const item of P2.items) {
      if (item.collected) continue;
      ctx.save();
      ctx.font = "34px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.emoji, item.x, item.y);
      ctx.restore();
    }

    for (const obs of P2.obstacles) {
      if (obs.kind === "boss") {
        drawCharacter(ctx, obs.x, obs.y, {
          shirt: "#1e293b",
          pants: "#0f172a",
          label: "Chefe",
          walkPhase: obs.phase,
          role: "boss"
        });
      } else if (obs.kind === "mop") {
        drawCharacter(ctx, obs.x, obs.y, {
          shirt: "#0ea5e9",
          pants: "#1e293b",
          label: "",
          walkPhase: obs.phase,
          role: "mop"
        });
      } else {
        drawCharacter(ctx, obs.x, obs.y, {
          shirt: "#a855f7",
          pants: "#334155",
          label: "Estagiário",
          walkPhase: obs.phase,
          role: "intern"
        });
      }
    }

    drawCharacter(ctx, P2.player.x, P2.player.y, {
      shirt: "#2563eb",
      pants: "#1e293b",
      label: "MAZIN",
      walkPhase: P2.player.walkPhase,
      role: "player"
    });

    ctx.restore();

    drawPopups(cw, ch);
  }

  window.addEventListener("keydown", (e) => {
    P2.keys[e.code] = true;
  });
  window.addEventListener("keyup", (e) => {
    P2.keys[e.code] = false;
  });

  sceneCanvas.addEventListener("pointerdown", (e) => {
    if (state.sceneMode !== "office_breakfast" || P2.mode !== "playing") return;
    const rect = sceneCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    const clickX = ((e.clientX - rect.left) / rect.width) * cw;
    const clickY = ((e.clientY - rect.top) / rect.height) * ch;
    const { scale, offsetX, offsetY } = getViewportTransform(cw, ch);

    P2.pointerTarget = {
      x: P2.camX + (clickX - offsetX) / Math.max(0.01, scale),
      y: (clickY - offsetY) / Math.max(0.01, scale)
    };
  });

  window.GamePhase2Office = {
    start,
    handleAction,
    update,
    draw,
    onCtaClick,
    hideHud
  };
})();