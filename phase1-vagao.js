(() => {
  const S = window.GameShared;
  const { state, ctx, gCtx, sceneCanvas, gaugeCanvas } = S;

  const SHIRT_PALETTE = ["#ef4444", "#f97316", "#eab308", "#10b981", "#06b6d4", "#8b5cf6", "#ec4899", "#f43f5e", "#14b8a6", "#6366f1"];
  const PANTS_PALETTE = ["#1e293b", "#334155", "#1d4ed8", "#78350f", "#3f3f46", "#0f766e"];
  const HAIR_PALETTE = ["#1c1917", "#451a03", "#78350f", "#b45309", "#52525b", "#312e81"];
  const SKIN_PALETTE = ["#f3c6a5", "#e5b89b", "#c68b67", "#8d5524", "#d8a07c"];
  const HAIR_STYLES = ["short", "long", "bun", "curly"];
  const BOTTOM_STYLES = ["pants", "shorts"];

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  const PASSENGER_SLOTS = [
    { x: 210, y: 282, pose: "sit" },
    { x: 375, y: 282, pose: "sit" },
    { x: 715, y: 282, pose: "sit" },
    { x: 860, y: 282, pose: "sit" },
    { x: 1010, y: 282, pose: "sit" },
    { x: 1150, y: 282, pose: "sit" },
    { x: 640, y: 372, pose: "stand" },
    { x: 960, y: 392, pose: "stand" },
    { x: 420, y: 405, pose: "stand" },
    { x: 1190, y: 380, pose: "stand" }
  ];

  function createVariedPassengers() {
    return PASSENGER_SLOTS.map((slot) => ({
      ...slot,
      shirt: pickRandom(SHIRT_PALETTE),
      bottomColor: pickRandom(PANTS_PALETTE),
      bottomStyle: pickRandom(BOTTOM_STYLES),
      hair: pickRandom(HAIR_PALETTE),
      hairStyle: pickRandom(HAIR_STYLES),
      skin: pickRandom(SKIN_PALETTE)
    }));
  }

  const STATION_WALKERS = [
    { baseX: 790, y: 378, dir: -1, speed: 34, shirt: "#2563eb", pants: "#1e293b", skin: "#e5b89b", hair: "#292524", phase: 0.4 },
    { baseX: 980, y: 356, dir: 1, speed: 28, shirt: "#e11d48", pants: "#334155", skin: "#f3c6a5", hair: "#451a03", phase: 2.1 },
    { baseX: 1160, y: 394, dir: -1, speed: 42, shirt: "#0d9488", pants: "#0f172a", skin: "#c68b67", hair: "#1c1917", phase: 4.0 }
  ];

  const STATION_WAITERS = [
    { x: 855, y: 342, shirt: "#f8fafc", pants: "#1d4ed8", skin: "#d8a07c", hair: "#451a03", hasBag: true },
    { x: 1065, y: 332, shirt: "#f97316", pants: "#1e293b", skin: "#8d5524", hair: "#1c1917", hasBag: false }
  ];

  const STATION_MAZIN = { x: 565, y: 408 };
  const MAZIN_POS = { x: 545, y: 282 };

  state.passengers = createVariedPassengers();

  function randomizeZoneLocation() {
    const minC = 0.72;
    const maxC = Math.PI - 0.72;
    let nextCenter = minC + Math.random() * (maxC - minC);
    if (Math.abs(nextCenter - state.zoneCenter) < 0.35) {
      nextCenter = nextCenter < Math.PI * 0.5 ? nextCenter + 0.58 : nextCenter - 0.58;
      nextCenter = Math.max(minC, Math.min(maxC, nextCenter));
    }
    state.zoneCenter = nextCenter;
    state.zoneDriftDir = Math.random() > 0.5 ? 1 : -1;
  }

  function getZones() {
    const pressure = state.missCount + state.yellowBoosts * 0.75;
    const greenHalfWidth = Math.max(0.065, 0.22 - pressure * 0.032);
    const yellowWidth = Math.max(0.11, 0.28 - pressure * 0.025);
    const totalHalfSpan = greenHalfWidth + yellowWidth;
    const safeCenter = Math.max(0.12 + totalHalfSpan, Math.min(Math.PI - 0.12 - totalHalfSpan, state.zoneCenter));
    const greenStart = safeCenter - greenHalfWidth;
    const greenEnd = safeCenter + greenHalfWidth;
    const yellowLeftStart = Math.max(0.05, greenStart - yellowWidth);
    const yellowRightEnd = Math.min(Math.PI - 0.05, greenEnd + yellowWidth);
    return [
      { start: 0.00, end: yellowLeftStart, color: "red" },
      { start: yellowLeftStart, end: greenStart, color: "yellow" },
      { start: greenStart, end: greenEnd, color: "green" },
      { start: greenEnd, end: yellowRightEnd, color: "yellow" },
      { start: yellowRightEnd, end: Math.PI, color: "red" }
    ];
  }

  function getZoneDriftSpeed() {
    if (state.attemptNumber < 1) return 0;
    return 1.35 + Math.max(0, state.attemptNumber - 1) * 0.34;
  }

  function getCurrentSelectorSpeed() {
    return state.baseSpeed * (1 + state.missCount * 0.22) * (1 + state.yellowBoosts * 0.22);
  }

  function getZoneAtAngle(angle) {
    const clamped = Math.max(0, Math.min(Math.PI, angle));
    for (const z of getZones()) {
      if (clamped >= z.start && clamped <= z.end) return z.color;
    }
    return "red";
  }

  function spawnCloudParticles(x, y) {
    for (let i = 0; i < 24; i++) {
      const spreadAngle = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
      const speed = 50 + Math.random() * 145;
      state.particles.push({
        kind: "cloud",
        x: x + (Math.random() - 0.5) * 20,
        y: y + 18 + (Math.random() - 0.5) * 10,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed * 0.75,
        radius: 13 + Math.random() * 20,
        alpha: 0.85,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.5,
        color: Math.random() > 0.45 ? "#84cc16" : "#94a3b8"
      });
    }
  }

  function spawnWhisperParticles(x, y) {
    for (let i = 0; i < 6; i++) {
      state.particles.push({
        kind: "whisper",
        x: x + 12 + i * 7,
        y: y + 12 - i * 3,
        vx: 26 + i * 6,
        vy: -16 - i * 4,
        radius: 4 + i * 0.6,
        alpha: 0.75,
        life: 0,
        maxLife: 0.65,
        color: "#86efac"
      });
    }
  }

  function spawnSweatParticles(x, y) {
    for (let i = 0; i < 5; i++) {
      state.particles.push({
        kind: "sweat",
        x: x + (Math.random() - 0.5) * 26,
        y: y - 34 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 50,
        vy: -40 - Math.random() * 35,
        radius: 3.5,
        alpha: 0.95,
        life: 0,
        maxLife: 0.55,
        color: "#38bdf8"
      });
    }
  }

  function beginWagonGameplay() {
    S.ensureAudio();
    S.modalBackdrop.classList.remove("active");
    state.sceneMode = "wagon";
    S.setCtaButton(false);
    state.attemptNumber = 0;
    state.missCount = 0;
    state.yellowBoosts = 0;
    state.zoneCenter = Math.PI * 0.5;
    state.angle = 0.35;
    state.direction = 1;
    state.phaseState = "playing";
    state.captionShownAt = state.trainClock;
    state.selectorVisible = true;
    S.renderHearts();
    window.GameMain.syncHudVisibility();
    S.showBanner("Mazin embarcou! Segure firme...", 1800);
  }

  function openPhase1IntroModal() {
    S.ensureAudio();
    S.setCtaButton(false);
    state.selectorVisible = false;
    state.phaseState = "intro_modal";
    S.modalBackdrop.classList.add("active");
    S.modalBox.className = "modal-card dark-card";
    S.modalBox.innerHTML = `
      <div class="success-badge">DESCONFORTO NO VAGÃO</div>
      <div class="modal-title">Mazin está sentindo vontade de peidar. Ajude-o a peidar fino sem chamar atenção dos outros passageiros.</div>
      <div class="modal-desc">
        Preste atenção na barra e selecione o trecho verde para peidar fino.
      </div>
      <button type="button" class="primary-btn btn-green" id="start-phase1-btn">
        Começar fase
      </button>
    `;
    window.GameMain.syncHudVisibility();
    document.getElementById("start-phase1-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      beginWagonGameplay();
    });
  }

  function enterWagonPhase() {
    openPhase1IntroModal();
  }

  function handlePlayerAction() {
    if (state.sceneMode !== "wagon" || !state.selectorVisible || state.phaseState !== "playing") return;
    S.ensureAudio();
    state.attemptNumber += 1;

    if (state.attemptNumber === 1) {
      state.wasFirstAttemptJolt = true;
      state.phaseState = "jolting";
      state.joltTimer = 0.85;
      state.joltShake = 16;
      S.playSound("jolt");
      S.showBanner("⚠️ SOLAVANCO DO TREM!", 2400);
      return;
    }

    state.wasFirstAttemptJolt = false;
    const hit = getZoneAtAngle(state.angle);

    if (hit === "yellow") {
      state.yellowBoosts += 1;
      randomizeZoneLocation();
      state.mazinStrain = Math.min(1, state.mazinStrain + 0.45);
      spawnSweatParticles(MAZIN_POS.x, MAZIN_POS.y);
      S.playSound("yellow");
      S.showBanner("Prendeu! Barras diminuíram e mudaram de lugar 🔥", 1400);
      return;
    }

    if (hit === "red") triggerRedOutcome();
    else if (hit === "green") triggerGreenOutcome();
  }

  function triggerRedOutcome() {
    state.missCount += 1;
    randomizeZoneLocation();
    state.phaseState = "animating_outcome";
    state.outcome = "red";
    state.outcomeTimer = 0.75;
    state.impactShake = 20;
    state.passengersAlerted = true;
    state.mazinPanic = 1;
    state.mazinStrain = 0.2;
    const prevLives = state.lives;
    state.lives = Math.max(0, state.lives - 1);
    S.renderHearts(prevLives > 0 ? state.lives : -1);
    spawnCloudParticles(MAZIN_POS.x, MAZIN_POS.y);
    S.playSound("thunder");
    S.showBanner(
      state.wasFirstAttemptJolt ? "⚠️ SOLAVANCO DO TREM! • ⚡ TROVOADA NO VAGÃO!" : "⚡ TROVOADA NO VAGÃO!",
      state.wasFirstAttemptJolt ? 2200 : 1400
    );
  }

  function startTypingTweetSequence() {
    state.phaseState = "typing_tweet";
    state.typingDuration = 1.45;
    state.typingTimer = state.typingDuration;
    S.showBanner("Mazin digitando o tuíte...", 1500);
  }

  function triggerGreenOutcome() {
    randomizeZoneLocation();
    state.phaseState = "animating_outcome";
    state.outcome = "green";
    state.outcomeTimer = 0.95;
    state.mazinRelief = 1;
    state.mazinStrain = 0;
    spawnWhisperParticles(MAZIN_POS.x, MAZIN_POS.y);
    S.playSound("green");
    S.showBanner("Ufa, passou batido...", 1100);
  }

  function drawAvatarInCanvas(targetCanvas, panicked) {
    if (!targetCanvas) return;
    const aCtx = targetCanvas.getContext("2d");
    const w = targetCanvas.width, h = targetCanvas.height;
    aCtx.clearRect(0, 0, w, h);
    aCtx.fillStyle = panicked ? "#fee2e2" : "#dbeafe";
    aCtx.fillRect(0, 0, w, h);
    aCtx.fillStyle = "#1e3a8a";
    aCtx.beginPath();
    aCtx.ellipse(w / 2, h + 6, 36, 26, 0, Math.PI, 0);
    aCtx.fill();
    aCtx.fillStyle = "#60a5fa";
    aCtx.fillRect(w / 2 - 28, h - 22, 14, 24);
    aCtx.fillRect(w / 2 + 14, h - 22, 14, 24);
    aCtx.fillStyle = panicked ? "#fca5a5" : "#e5b89b";
    aCtx.beginPath();
    aCtx.arc(w / 2, h / 2 + 2, 23, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.fillStyle = "#1e1b18";
    aCtx.beginPath();
    aCtx.arc(w / 2, h / 2 - 2, 23.5, Math.PI * 1.02, Math.PI * 1.98);
    aCtx.fill();
    aCtx.strokeStyle = "#0f172a";
    aCtx.lineWidth = 2.6;
    aCtx.strokeRect(w / 2 - 17, h / 2 - 5, 14, 9);
    aCtx.strokeRect(w / 2 + 3, h / 2 - 5, 14, 9);
    aCtx.beginPath();
    aCtx.moveTo(w / 2 - 3, h / 2 - 1);
    aCtx.lineTo(w / 2 + 3, h / 2 - 1);
    aCtx.stroke();
    aCtx.fillStyle = "#0f172a";
    aCtx.beginPath();
    aCtx.arc(w / 2 - 10, h / 2 - 0.5, panicked ? 3.2 : 2.2, 0, Math.PI * 2);
    aCtx.arc(w / 2 + 10, h / 2 - 0.5, panicked ? 3.2 : 2.2, 0, Math.PI * 2);
    aCtx.fill();
  }

  function openTweetModal() {
    state.phaseState = state.lives <= 0 ? "gameover" : "modal";
    S.modalBackdrop.classList.add("active");
    const isOutOfLives = state.lives <= 0;
    S.modalBox.className = "modal-card";
    S.modalBox.innerHTML = `
      <div class="tweet-top-tag">${isOutOfLives ? "Sem corações • Fim da linha" : "Deu ruim • Chamou atenção"}</div>
      <div class="tweet-header">
        <canvas id="avatar-canvas" class="tweet-avatar" width="92" height="92"></canvas>
        <div>
          <div class="tweet-author-name">mazin Ohh +Brabo!!</div>
          <div class="tweet-author-handle">@webmazin</div>
        </div>
      </div>
      <div class="tweet-body">fui solta um peidinho singelo silencioso no trem foi logo a trovoada jss 😨</div>
      <div class="tweet-meta">12:51 AM · 1 de mar de 2023</div>
      <div class="tweet-stats">
        <span><strong>2</strong> Comentários</span>
        <span><strong>14</strong> Reposts</span>
        <span><strong>39</strong> Curtidas</span>
      </div>
      <button type="button" class="primary-btn btn-red" id="modal-action-btn">
        ${isOutOfLives ? "Recomeçar com 7 corações" : "Tentar segurar de novo"}
      </button>
    `;
    drawAvatarInCanvas(document.getElementById("avatar-canvas"), true);
    document.getElementById("modal-action-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      S.modalBackdrop.classList.remove("active");
      state.outcome = null;
      state.wasFirstAttemptJolt = false;
      state.passengersAlerted = false;
      state.mazinPanic = 0;
      if (isOutOfLives) window.GameMain.resetEntireTest();
      else {
        state.selectorVisible = true;
        state.phaseState = "playing";
      }
    });
  }

  function openGreenModal() {
    state.phaseState = "modal";
    S.modalBackdrop.classList.add("active");
    S.modalBox.className = "modal-card dark-card";
    S.modalBox.innerHTML = `
      <div class="success-badge">Fase 1 Concluída</div>
      <div class="modal-title">Ufa, passou batido...</div>
      <div class="modal-desc">
        Saiu só um peidinho fininho e silencioso. Ninguém no vagão desconfiou de nada.
      </div>
      <button type="button" class="primary-btn btn-green" id="next-phase-btn">
        Continuar ➡️
      </button>
    `;
    document.getElementById("next-phase-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      window.GamePhase2Office.start();
    });
  }

  function drawStationPerson(c, x, y, walkPhase, person, isWalking) {
    c.save();
    const bob = isWalking ? Math.abs(Math.sin(walkPhase)) * 3.5 : 0;
    const swing = isWalking ? Math.sin(walkPhase) * 6 : 0;
    c.fillStyle = "rgba(15, 23, 42, 0.24)";
    c.beginPath();
    c.ellipse(x, y + 44, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = person.pants;
    c.lineWidth = 6.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - 4, y + 18 - bob);
    c.lineTo(x - 4 - swing * 0.45, y + 42);
    c.moveTo(x + 4, y + 18 - bob);
    c.lineTo(x + 4 + swing * 0.45, y + 42);
    c.stroke();
    c.fillStyle = person.shirt;
    S.roundRect(c, x - 11, y - 4 - bob, 22, 24, 6);
    c.fill();
    c.fillStyle = person.skin;
    c.beginPath();
    c.arc(x, y - 16 - bob, 11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = person.hair;
    c.beginPath();
    c.arc(x, y - 18 - bob, 11.2, Math.PI, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawDetailedStationMazin(c, x, y, clock, opts = {}) {
    const { lookingPhone = false, expression = "neutral", showTag = true, desperateArms = false } = opts;
    c.save();
    const breathe = Math.sin(clock * 3.2) * 1.6;
    c.fillStyle = "rgba(15, 23, 42, 0.34)";
    c.beginPath();
    c.ellipse(x, y + 58, 28, 8.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#0f172a";
    S.roundRect(c, x - 15, y + 18, 12, 34, 4);
    c.fill();
    S.roundRect(c, x + 3, y + 18, 12, 34, 4);
    c.fill();
    c.fillStyle = "#f8fafc";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 1.8;
    S.roundRect(c, x - 18, y + 48, 16, 9, 4);
    c.fill();
    c.stroke();
    S.roundRect(c, x + 2, y + 48, 16, 9, 4);
    c.fill();
    c.stroke();
    c.fillStyle = "#1e3a8a";
    S.roundRect(c, x - 18, y - 16 + breathe, 36, 36, 8);
    c.fill();
    c.fillStyle = "#60a5fa";
    S.roundRect(c, x - 21, y - 16 + breathe, 10, 14, 4);
    c.fill();
    S.roundRect(c, x + 11, y - 16 + breathe, 10, 14, 4);
    c.fill();
    const headY = y - 36 + breathe * 0.8;
    if (!desperateArms) {
      c.strokeStyle = "#e5b89b";
      c.lineWidth = 6.5;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x - 18, y - 4 + breathe);
      c.lineTo(x - 21, y + 18 + breathe);
      c.stroke();
    }
    c.fillStyle = "#e5b89b";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(x, headY, 18.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#1c1917";
    c.beginPath();
    c.arc(x, headY - 2, 19, Math.PI * 0.98, Math.PI * 2.02);
    c.fill();
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    S.roundRect(c, x - 13, headY - 4, 11, 8, 2);
    c.stroke();
    S.roundRect(c, x + 2, headY - 4, 11, 8, 2);
    c.stroke();
    c.beginPath();
    c.moveTo(x - 2, headY);
    c.lineTo(x + 2, headY);
    c.stroke();
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(x - 7.5, headY, expression === "shocked" ? 3 : 2.3, 0, Math.PI * 2);
    c.arc(x + 7.5, headY, expression === "shocked" ? 3 : 2.3, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2;
    c.beginPath();
    if (expression === "smile") c.arc(x, headY + 7, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    else if (expression === "shocked") c.ellipse(x, headY + 10, 4.5, 6, 0, 0, Math.PI * 2);
    else {
      c.moveTo(x - 5, headY + 9);
      c.quadraticCurveTo(x, headY + 7.2, x + 5, headY + 9.2);
    }
    c.stroke();
    c.strokeStyle = "#e5b89b";
    c.lineWidth = 6.5;
    c.lineCap = "round";
    if (desperateArms) {
      const jitter = Math.sin(clock * 28) * 1.8;
      c.beginPath();
      c.moveTo(x - 18, y - 4 + breathe);
      c.quadraticCurveTo(x - 29, headY + 4, x - 15 + jitter, headY - 12);
      c.moveTo(x + 18, y - 4 + breathe);
      c.quadraticCurveTo(x + 29, headY + 4, x + 15 - jitter, headY - 12);
      c.stroke();
      c.fillStyle = "#e5b89b";
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x - 15 + jitter, headY - 12, 5.5, 0, Math.PI * 2);
      c.arc(x + 15 - jitter, headY - 12, 5.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else if (lookingPhone) {
      c.beginPath();
      c.moveTo(x + 18, y - 4 + breathe);
      c.lineTo(x + 16, y - 2 + breathe);
      c.stroke();
      c.fillStyle = "#0f172a";
      S.roundRect(c, x + 12, y - 14 + breathe, 14, 24, 3);
      c.fill();
      c.fillStyle = "#38bdf8";
      c.fillRect(x + 14, y - 11 + breathe, 10, 17);
    } else {
      c.beginPath();
      c.moveTo(x + 18, y - 4 + breathe);
      c.lineTo(x + 21, y + 18 + breathe);
      c.stroke();
    }
    if (showTag) {
      const tagY = headY - 34;
      c.fillStyle = "rgba(15, 23, 42, 0.92)";
      S.roundRect(c, x - 30, tagY - 11, 60, 19, 6);
      c.fill();
      c.fillStyle = "#f8fafc";
      c.font = "800 10.5px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("MAZIN", x, tagY + 2);
      c.textAlign = "left";
    }
    c.restore();
  }

  function drawStationScene() {
    const cw = sceneCanvas.width, ch = sceneCanvas.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);
    const isPortrait = ch > cw;
    const baseScale = isPortrait
      ? Math.min(ch / S.BASE_H, Math.max(cw / 540, (ch / S.BASE_H) * 0.92))
      : Math.max(cw / S.BASE_W, ch / S.BASE_H);
    const centerX = isPortrait
      ? Math.max(360, Math.min(920, STATION_MAZIN.x + 65))
      : (S.BASE_W * 0.52);
    const baseOffsetX = (cw * 0.5) - centerX * baseScale;
    const baseOffsetY = (ch - S.BASE_H * baseScale) * 0.5;
    const gentleZoom = 1.015 + Math.sin(state.stationClock * 0.65) * 0.018;
    const driftX = Math.sin(state.stationClock * 0.45) * 14;
    const driftY = Math.cos(state.stationClock * 0.55) * 6;
    const focusX = baseOffsetX + STATION_MAZIN.x * baseScale;
    const focusY = baseOffsetY + (STATION_MAZIN.y - 40) * baseScale;
    ctx.translate(focusX, focusY);
    ctx.scale(gentleZoom, gentleZoom);
    ctx.translate(-focusX, -focusY);
    ctx.translate(baseOffsetX + driftX, baseOffsetY + driftY);
    ctx.scale(baseScale, baseScale);

    const extLeft = -360, extWidth = S.BASE_W + 720;
    const concreteGrad = ctx.createLinearGradient(0, 0, 0, 520);
    concreteGrad.addColorStop(0, "#9e9589");
    concreteGrad.addColorStop(0.55, "#877e72");
    concreteGrad.addColorStop(1, "#6f675d");
    ctx.fillStyle = concreteGrad;
    ctx.fillRect(extLeft, -160, extWidth, 690);
    ctx.fillStyle = "#5c554d";
    ctx.fillRect(extLeft, 0, extWidth, 92);
    ctx.fillStyle = "#cfc7bc";
    S.roundRect(ctx, 130, 140, 560, 220, 8);
    ctx.fill();
    ctx.strokeStyle = "#57534e";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "#a8a095";
    ctx.beginPath();
    ctx.moveTo(extLeft, 230);
    ctx.quadraticCurveTo(185, 225, 290, 355);
    ctx.lineTo(395, 495);
    ctx.lineTo(extLeft, 495);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#44403c";
    ctx.lineWidth = 3;
    ctx.stroke();

    const signX = isPortrait ? 430 : 655, signY = 82, signW = 430, signH = 74;
    ctx.fillStyle = "#b91c1c";
    S.roundRect(ctx, signX, signY, signW, signH, 5);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px system-ui, sans-serif";
    ctx.fillText("Tatuapé", signX + 28, signY + 49);
    ctx.fillStyle = "#f8fafc";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 14;
    ctx.fillRect(signX + 6, signY + signH + 2, signW - 12, 6);
    ctx.shadowBlur = 0;

    const floorY = 485;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, S.BASE_H + 160);
    floorGrad.addColorStop(0, "#b8bec6");
    floorGrad.addColorStop(1, "#7c8591");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(extLeft, floorY, extWidth, S.BASE_H - floorY + 180);

    for (const w of STATION_WAITERS) drawStationPerson(ctx, w.x, w.y, 0, w, false);
    for (const walker of STATION_WALKERS) {
      const span = 210;
      const rawPos = ((state.stationClock * walker.speed * walker.dir) % span + span) % span;
      const wx = walker.baseX + (walker.dir > 0 ? rawPos - span * 0.5 : span * 0.5 - rawPos);
      drawStationPerson(ctx, wx, walker.y, state.stationClock * 8 + walker.phase, walker, true);
    }

    const edgeY = 548;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(extLeft, edgeY, extWidth, 14);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(extLeft, edgeY + 14, extWidth, 24);
    const wallFrontY = edgeY + 38;
    ctx.fillStyle = "#78716c";
    ctx.fillRect(extLeft, wallFrontY, extWidth, 95);
    const warnX = isPortrait ? 390 : 495, warnY = wallFrontY + 20;
    ctx.fillStyle = "#facc15";
    S.roundRect(ctx, warnX, warnY, 395, 42, 6);
    ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.font = "800 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Aguarde o trem antes da faixa amarela", warnX + 197.5, warnY + 27);
    ctx.textAlign = "left";

    if (state.trainArrivalProgress > 0.01) {
      const tProg = Math.min(1, state.trainArrivalProgress);
      const trainLen = 1260, trainX = -1120 + tProg * 1060, trainY = wallFrontY + 62;
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(extLeft, trainY, extWidth, 128);
      ctx.fillStyle = "#e2e8f0";
      S.roundRect(ctx, trainX, trainY + 8, trainLen, 98, 12);
      ctx.fill();
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(trainX, trainY + 48, trainLen, 19);
      for (let carIdx = 0; carIdx < 3; carIdx++) {
        const carX = trainX + carIdx * 420;
        for (let jx = carX + 42; jx < carX + 375; jx += 108) {
          ctx.fillStyle = "#0f172a";
          S.roundRect(ctx, jx, trainY + 19, 72, 23, 4);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(trainX + trainLen - 16, trainY + 78, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawDetailedStationMazin(ctx, STATION_MAZIN.x, STATION_MAZIN.y, state.stationClock, {
      lookingPhone: state.stationLookMode === "phone",
      expression: "neutral",
      showTag: true
    });
    S.drawThoughtBubble(ctx, STATION_MAZIN.x + 28, STATION_MAZIN.y - 142, [
      "que trem demorado, estou começando",
      "a sentir uma coisa na barriga..."
    ]);
    ctx.restore();
  }

  function drawMazinPhoneTypingOverlay(cw, ch) {
    const progress = Math.max(0, Math.min(1, 1 - state.typingTimer / Math.max(0.01, state.typingDuration)));
    const pulse = Math.sin(state.trainClock * 14) * 2.5;
    ctx.save();
    ctx.fillStyle = "rgba(9, 13, 22, 0.42)";
    ctx.fillRect(0, 0, cw, ch);
    const phoneW = Math.min(256, cw * 0.68);
    const phoneH = Math.min(430, ch * 0.62);
    const px = (cw - phoneW) * 0.5 + pulse * 0.35;
    const py = (ch - phoneH) * 0.5;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 4;
    S.roundRect(ctx, px, py, phoneW, phoneH, 28);
    ctx.fill();
    ctx.stroke();
    const pad = 10, sx = px + pad, sy = py + 18, sw = phoneW - pad * 2, sh = phoneH - 34;
    ctx.fillStyle = "#ffffff";
    S.roundRect(ctx, sx, sy, sw, sh, 18);
    ctx.fill();
    ctx.fillStyle = "#f1f5f9";
    S.roundRect(ctx, sx, sy, sw, 40, 18);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.fillText("Novo post", sx + 14, sy + 24);
    ctx.fillStyle = "#1d9bf0";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("Postar", sx + sw - 14, sy + 24);
    ctx.textAlign = "left";
    ctx.fillStyle = "#dbeafe";
    ctx.beginPath();
    ctx.arc(sx + 26, sy + 66, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.fillText("mazin Ohh +Brabo!!", sx + 46, sy + 63);
    ctx.fillStyle = "#64748b";
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillText("@webmazin", sx + 46, sy + 76);

    const lineWidths = [0.92, 0.85, 0.72, 0.44];
    const lineStartY = sy + 104, lineGap = 18;
    const rawFill = progress * (lineWidths.length + 0.4);
    let cursorX = sx + 16, cursorY = lineStartY;
    for (let i = 0; i < lineWidths.length; i++) {
      const segProg = Math.max(0, Math.min(1, rawFill - i));
      const maxLineW = sw - 32;
      const curW = maxLineW * lineWidths[i] * segProg;
      ctx.fillStyle = "#e2e8f0";
      S.roundRect(ctx, sx + 16, lineStartY + i * lineGap, maxLineW * lineWidths[i], 8, 4);
      ctx.fill();
      if (curW > 0) {
        ctx.fillStyle = "#0f172a";
        S.roundRect(ctx, sx + 16, lineStartY + i * lineGap, curW, 8, 4);
        ctx.fill();
      }
      if ((segProg > 0 && segProg < 1) || (segProg >= 1 && i === lineWidths.length - 1)) {
        cursorX = sx + 16 + curW + 3;
        cursorY = lineStartY + i * lineGap - 2;
      }
    }
    if (Math.floor(state.trainClock * 8) % 2 === 0) {
      ctx.fillStyle = "#1d9bf0";
      ctx.fillRect(cursorX, cursorY, 2.5, 12);
    }
    const bubbleY = sy + sh - 78;
    ctx.fillStyle = "#f1f5f9";
    S.roundRect(ctx, sx + 16, bubbleY, 76, 26, 13);
    ctx.fill();
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(sx + 34 + d * 14, bubbleY + 13 + Math.sin(state.trainClock * 11 - d * 1.1) * 3.5, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#64748b";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.min(82, Math.floor(progress * 82))}/280`, sx + sw - 16, sy + sh - 20);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawMazinCharacter(c, x, y, isHoldingPhone) {
    c.save();
    c.fillStyle = "rgba(0, 0, 0, 0.35)";
    c.beginPath();
    c.ellipse(x, y + 36, 22, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#0f172a";
    c.fillRect(x - 12, y + 14, 9, 18);
    c.fillRect(x + 3, y + 14, 9, 18);
    c.fillStyle = "#f8fafc";
    S.roundRect(c, x - 14, y + 29, 12, 7, 3);
    c.fill();
    S.roundRect(c, x + 2, y + 29, 12, 7, 3);
    c.fill();
    c.fillStyle = "#1e3a8a";
    S.roundRect(c, x - 15, y - 4, 30, 22, 6);
    c.fill();
    c.fillStyle = "#60a5fa";
    c.fillRect(x - 16, y - 4, 8, 22);
    c.fillRect(x + 8, y - 4, 8, 22);
    let skinColor = "#e5b89b";
    if (state.mazinPanic > 0.1) skinColor = "#fca5a5";
    else if (state.mazinStrain > 0.1) skinColor = S.mixHex("#e5b89b", "#ef4444", state.mazinStrain * 0.65);
    else if (state.mazinRelief > 0.1) skinColor = "#bbf7d0";
    const headY = y - 20;
    c.fillStyle = skinColor;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(x, headY, 15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#1c1917";
    c.beginPath();
    c.arc(x, headY - 2, 15.2, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();
    c.strokeStyle = "#0f172a";
    c.lineWidth = 1.8;
    c.strokeRect(x - 11, headY - 3, 9, 6);
    c.strokeRect(x + 2, headY - 3, 9, 6);
    c.beginPath();
    c.moveTo(x - 2, headY);
    c.lineTo(x + 2, headY);
    c.stroke();
    c.fillStyle = "#0f172a";
    c.fillRect(x - 7.5, headY - 1, 2.5, 2.5);
    c.fillRect(x + 5, headY - 1, 2.5, 2.5);
    if (isHoldingPhone) {
      c.fillStyle = "#0f172a";
      S.roundRect(c, x - 7.5, y - 2, 15, 25, 2.5);
      c.fill();
      c.fillStyle = "#ffffff";
      c.fillRect(x - 6, y, 12, 21);
    }
    const tagY = headY - 28;
    c.fillStyle = "rgba(15, 23, 42, 0.9)";
    S.roundRect(c, x - 28, tagY - 10, 56, 18, 5);
    c.fill();
    c.fillStyle = "#f8fafc";
    c.font = "800 10px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText("MAZIN", x, tagY + 2);
    c.textAlign = "left";
    c.restore();
  }

  function drawPassengerCharacter(c, p) {
    c.save();
    const isStand = p.pose === "stand";
    const footY = isStand ? p.y + 34 : p.y + 35;
    const bodyY = p.y - 4, headY = bodyY - 16;
    c.fillStyle = "rgba(0, 0, 0, 0.3)";
    c.beginPath();
    c.ellipse(p.x, footY, 18, 6.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = p.bottomColor;
    const legH = isStand ? 22 : 16;
    c.fillRect(p.x - 10, bodyY + 16, 7, legH);
    c.fillRect(p.x + 3, bodyY + 16, 7, legH);
    c.fillStyle = p.shirt;
    S.roundRect(c, p.x - 13, bodyY - 2, 26, 20, 5);
    c.fill();
    c.fillStyle = p.skin;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(p.x, headY, 13.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = p.hair;
    c.beginPath();
    c.arc(p.x, headY - 2, 13.8, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();
    let eyeOffsetX = 0;
    if (state.passengersAlerted) eyeOffsetX = Math.max(-4, Math.min(4, (MAZIN_POS.x - p.x) * 0.015));
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(p.x - 5 + eyeOffsetX, headY, state.passengersAlerted ? 2.4 : 1.7, 0, Math.PI * 2);
    c.arc(p.x + 5 + eyeOffsetX, headY, state.passengersAlerted ? 2.4 : 1.7, 0, Math.PI * 2);
    c.fill();
    if (state.passengersAlerted) {
      c.fillStyle = "#fef08a";
      c.strokeStyle = "#0f172a";
      c.lineWidth = 1.8;
      S.roundRect(c, p.x - 10, headY - 34, 20, 20, 6);
      c.fill();
      c.stroke();
      c.fillStyle = "#dc2626";
      c.font = "900 13px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("!", p.x, headY - 19);
      c.textAlign = "left";
    }
    c.restore();
  }

  function drawWagonScene() {
    const cw = sceneCanvas.width, ch = sceneCanvas.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);
    const isPortrait = ch > cw;
    const baseScale = isPortrait
      ? Math.min(ch / S.BASE_H, Math.max(cw / 520, (ch / S.BASE_H) * 0.92))
      : Math.max(cw / S.BASE_W, ch / S.BASE_H);
    const targetCenterX = isPortrait
      ? Math.max(300, Math.min(820, MAZIN_POS.x))
      : (S.BASE_W / 2);
    const baseOffsetX = (cw / 2) - targetCenterX * baseScale;
    const baseOffsetY = (ch - S.BASE_H * baseScale) * 0.5;
    const focusX = baseOffsetX + MAZIN_POS.x * baseScale;
    const focusY = baseOffsetY + (MAZIN_POS.y - (isPortrait ? 55 : 10)) * baseScale;
    ctx.translate(focusX, focusY);
    ctx.scale(state.zoomLevel, state.zoomLevel);
    ctx.translate(-focusX, -focusY);
    ctx.translate(baseOffsetX, baseOffsetY);
    ctx.scale(baseScale, baseScale);

    const subtleX = Math.sin(state.trainClock * 26) * 1.4;
    const subtleY = Math.cos(state.trainClock * 34) * 1.1;
    const shakeMag = Math.max(state.joltShake, state.impactShake);
    ctx.translate(
      subtleX + (shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0),
      subtleY + (shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 1.5 : 0)
    );

    const extLeft = -320, extWidth = S.BASE_W + 640;
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, 88);
    ceilGrad.addColorStop(0, "#cbd5e1");
    ceilGrad.addColorStop(1, "#e2e8f0");
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(extLeft, -120, extWidth, 208);
    ctx.fillStyle = "#ffffff";
    for (let lx = 180; lx <= 1180; lx += 330) {
      S.roundRect(ctx, lx, 28, 260, 14, 6);
      ctx.fill();
    }
    ctx.fillStyle = "#efe8d5";
    ctx.fillRect(extLeft, 88, extWidth, 152);

    const winTop = 104, winHeight = 102, windowSlots = [165, 385, 605, 825, 1045], winW = 185;
    const scrollOffset = (state.trainClock * 270) % 220;
    for (const wx of windowSlots) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, winTop, winW, winHeight);
      ctx.clip();
      const skyGrad = ctx.createLinearGradient(0, winTop, 0, winTop + winHeight);
      skyGrad.addColorStop(0, "#7dd3fc");
      skyGrad.addColorStop(0.65, "#bae6fd");
      skyGrad.addColorStop(1, "#e0f2fe");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, winTop, winW, winHeight);
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      for (let clx = wx - 220 - ((scrollOffset * 0.35) % 160); clx < wx + winW + 120; clx += 160) {
        ctx.beginPath();
        ctx.arc(clx + 25, winTop + 22, 11, 0, Math.PI * 2);
        ctx.arc(clx + 38, winTop + 20, 13, 0, Math.PI * 2);
        ctx.arc(clx + 51, winTop + 23, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let bx = wx - 220 - (scrollOffset % 110); bx < wx + winW + 110; bx += 110) {
        const idx = Math.abs(Math.floor((bx + scrollOffset) / 110));
        const bHeight = 40 + ((idx * 29) % 42);
        ctx.fillStyle = idx % 2 === 0 ? "#94a3b8" : "#64748b";
        ctx.fillRect(bx, winTop + winHeight - bHeight, 76, bHeight);
        ctx.fillStyle = "rgba(241, 245, 249, 0.65)";
        for (let wy = winTop + winHeight - bHeight + 7; wy < winTop + winHeight - 10; wy += 12) {
          ctx.fillRect(bx + 10, wy, 10, 6);
          ctx.fillRect(bx + 32, wy, 10, 6);
          ctx.fillRect(bx + 54, wy, 10, 6);
        }
      }
      ctx.restore();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, winTop, winW, winHeight);
    }

    for (const dx of [32, 1272]) {
      ctx.fillStyle = "#94a3b8";
      S.roundRect(ctx, dx, 90, 104, 150, 6);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      S.roundRect(ctx, dx + 26, 106, 52, 96, 8);
      ctx.fill();
    }

    const signX = isPortrait ? 375 : 176;
    ctx.fillStyle = "#111827";
    ctx.strokeStyle = "#e11d48";
    ctx.lineWidth = 2.5;
    S.roundRect(ctx, signX, 112, 222, 48, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#dc2626";
    S.roundRect(ctx, signX + 2, 114, 218, 21, 5);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.fillText("LINHA 3 - VERMELHA", signX + 12, 129);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText("Corinthians - Itaquera", signX + 12, 150);

    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(extLeft, 232, extWidth, 12);
    const floorTop = 244;
    const floorGrad = ctx.createLinearGradient(0, floorTop, 0, S.BASE_H + 180);
    floorGrad.addColorStop(0, "#476282");
    floorGrad.addColorStop(1, "#24364c");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(extLeft, floorTop, extWidth, S.BASE_H - floorTop + 220);

    ctx.fillStyle = "#2563eb";
    S.roundRect(ctx, 165, 250, 1110, 46, 8);
    ctx.fill();

    const isHoldingPhone =
      state.phaseState === "typing_tweet" ||
      (state.outcome === "red" && (state.phaseState === "modal" || state.phaseState === "gameover"));

    const actors = [
      ...state.passengers.map((p) => ({ ...p, isMazin: false })),
      { x: MAZIN_POS.x, y: MAZIN_POS.y, pose: "sit", isMazin: true }
    ].sort((a, b) => a.y - b.y);

    for (const actor of actors) {
      if (actor.isMazin) drawMazinCharacter(ctx, actor.x, actor.y, isHoldingPhone);
      else drawPassengerCharacter(ctx, actor);
    }

    for (const px of [295, 620, 945, 1220]) {
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 6.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px, 505);
      ctx.lineTo(px, 152);
      ctx.quadraticCurveTo(px, 98, px + 36, 86);
      ctx.stroke();
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      if (pt.kind === "whisper") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, -0.6, 1.1);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    if (state.phaseState === "typing_tweet") drawMazinPhoneTypingOverlay(cw, ch);
  }

  function drawGauge() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = gaugeCanvas.clientWidth || 380;
    const cssH = gaugeCanvas.clientHeight || 146;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (gaugeCanvas.width !== targetW || gaugeCanvas.height !== targetH) {
      gaugeCanvas.width = targetW;
      gaugeCanvas.height = targetH;
    }

    gCtx.save();
    gCtx.clearRect(0, 0, gaugeCanvas.width, gaugeCanvas.height);
    gCtx.scale(dpr, dpr);

    const w = cssW, h = cssH;
    const cx = w / 2, cy = h - 12;
    const radius = Math.min(112, w * 0.31);
    const lineWidth = Math.max(20, Math.min(26, w * 0.07));
    const colorMap = { red: "#ef4444", yellow: "#facc15", green: "#22c55e" };
    for (const z of getZones()) {
      gCtx.strokeStyle = colorMap[z.color];
      gCtx.lineWidth = lineWidth;
      gCtx.lineCap = "butt";
      gCtx.beginPath();
      gCtx.arc(cx, cy, radius, Math.PI + z.start, Math.PI + z.end, false);
      gCtx.stroke();
    }
    const selectorAngle = Math.PI + state.angle;
    const px = cx + Math.cos(selectorAngle) * radius;
    const py = cy + Math.sin(selectorAngle) * radius;
    gCtx.save();
    gCtx.translate(px, py);
    gCtx.rotate(selectorAngle + Math.PI / 2);
    gCtx.fillStyle = "#ffffff";
    gCtx.strokeStyle = "#090d16";
    gCtx.lineWidth = 3;
    S.roundRect(gCtx, -6.5, -20, 13, 40, 5);
    gCtx.fill();
    gCtx.stroke();
    gCtx.restore();
    gCtx.restore();
  }

  function updateStation(dt) {
    state.stationClock += dt;
    state.stationLookTimer -= dt;
    if (state.stationLookTimer <= 0) {
      state.stationLookMode = state.stationLookMode === "train" ? "phone" : "train";
      state.stationLookTimer = state.stationLookMode === "train" ? 2.2 : 1.7;
    }
    if (state.stationClock >= 4.2 && !state.trainArrivedSoundPlayed) {
      state.trainArrivedSoundPlayed = true;
      S.playSound("train_arrive");
      S.showBanner("🚇 O trem está chegando na plataforma!", 2400);
    }
    if (state.trainArrivedSoundPlayed) {
      state.trainArrivalProgress = Math.min(1, state.trainArrivalProgress + dt * 0.55);
      if (state.stationClock >= 5.5 && !state.ctaVisible) {
        S.setCtaButton(true, "Continuar ➡️", false);
      }
    }
  }

  function updateWagon(dt) {
    state.trainClock += dt;
    if (state.joltShake > 0) state.joltShake = Math.max(0, state.joltShake - dt * 26);
    if (state.impactShake > 0) state.impactShake = Math.max(0, state.impactShake - dt * 28);
    if (state.mazinStrain > 0) state.mazinStrain = Math.max(0, state.mazinStrain - dt * 0.22);
    if (state.mazinRelief > 0) state.mazinRelief = Math.max(0, state.mazinRelief - dt * 0.45);

    const keepZoomOnMazin =
      state.phaseState === "typing_tweet" ||
      (state.outcome === "red" && (state.phaseState === "modal" || state.phaseState === "gameover"));
    state.zoomLevel += ((keepZoomOnMazin ? 2.65 : 1) - state.zoomLevel) * Math.min(1, dt * 10);
    window.GameMain.syncHudVisibility();

    if (state.phaseState === "playing") {
      const driftSpeed = getZoneDriftSpeed();
      if (driftSpeed > 0) {
        const pressure = state.missCount + state.yellowBoosts * 0.75;
        const margin = 0.12 + Math.max(0.065, 0.22 - pressure * 0.032) + Math.max(0.11, 0.28 - pressure * 0.025);
        state.zoneCenter += state.zoneDriftDir * driftSpeed * dt;
        if (state.zoneCenter >= Math.PI - margin) { state.zoneCenter = Math.PI - margin; state.zoneDriftDir = -1; }
        else if (state.zoneCenter <= margin) { state.zoneCenter = margin; state.zoneDriftDir = 1; }
      }
      if (state.selectorVisible) {
        state.angle += state.direction * getCurrentSelectorSpeed() * dt;
        if (state.angle >= Math.PI) { state.angle = Math.PI; state.direction = -1; }
        else if (state.angle <= 0) { state.angle = 0; state.direction = 1; }
      }
    } else if (state.phaseState === "jolting") {
      state.joltTimer -= dt;
      state.angle = Math.min(0.65, Math.max(0.15, state.angle - dt * 0.9));
      if (state.joltTimer <= 0) triggerRedOutcome();
    } else if (state.phaseState === "animating_outcome") {
      state.outcomeTimer -= dt;
      if (state.outcomeTimer <= 0) {
        if (state.outcome === "red") startTypingTweetSequence();
        else if (state.outcome === "green") openGreenModal();
      }
    } else if (state.phaseState === "typing_tweet") {
      state.typingTimer -= dt;
      if (state.typingTimer <= 0) openTweetModal();
    }
  }

  function resetPassengers() {
    state.passengers = createVariedPassengers();
  }

  window.GamePhase1 = {
    drawDetailedStationMazin,
    enterWagonPhase,
    openPhase1IntroModal,
    handlePlayerAction,
    updateStation,
    updateWagon,
    drawStationScene,
    drawWagonScene,
    drawGauge,
    resetPassengers
  };
})();