(() => {
  const MAX_LIVES = 7;
  const BASE_W = 1440;
  const BASE_H = 760;

  const wrapper = document.getElementById("game-wrapper");
  const sceneCanvas = document.getElementById("scene-canvas");
  const ctx = sceneCanvas.getContext("2d");
  const gaugeCanvas = document.getElementById("gauge-canvas");
  const gCtx = gaugeCanvas.getContext("2d");
  const heartsHud = document.getElementById("hud-hearts");
  const statusBanner = document.getElementById("status-banner");
  const cornerCaption = document.getElementById("corner-caption");
  const gaugeContainer = document.getElementById("gauge-container");
  const bottomCtaWrap = document.getElementById("bottom-cta-wrap");
  const btnMainCta = document.getElementById("btn-main-cta");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalBox = document.getElementById("modal-box");
  const btnPause = document.getElementById("btn-pause");
  const btnSound = document.getElementById("btn-sound");
  const btnResetTest = document.getElementById("btn-reset-test");
  const startMenu = document.getElementById("start-menu");
  const btnStartGame = document.getElementById("btn-start-game");

  const state = {
    sceneMode: "menu",
    isPaused: false,
    hasStartedGame: false,
    stationClock: 0,
    stationLookMode: "train",
    stationLookTimer: 2.1,
    trainArrivedSoundPlayed: false,
    trainArrivalProgress: 0,
    ctaVisible: false,

    lives: MAX_LIVES,
    attemptNumber: 0,
    missCount: 0,
    yellowBoosts: 0,
    zoneCenter: Math.PI * 0.5,
    zoneDriftDir: 1,

    captionShownAt: 0,
    selectorVisible: false,

    phaseState: "playing",
    outcome: null,
    wasFirstAttemptJolt: false,
    outcomeTimer: 0,
    typingTimer: 0,
    typingDuration: 1.45,
    zoomLevel: 1,
    joltTimer: 0,
    joltShake: 0,
    impactShake: 0,
    trainClock: 0,
    railStepTimer: 0,
    railStepIndex: 0,
    soundEnabled: true,

    angle: 0.35,
    direction: 1,
    baseSpeed: 2.25,

    particles: [],
    passengers: [],
    passengersAlerted: false,
    mazinStrain: 0,
    mazinRelief: 0,
    mazinPanic: 0,

    // Reservado para a nova Fase 2 (café da manhã no escritório)
    p2OfficeTimer: 0,
    p2OfficeStage: "intro",

    // Fase 3 (antigo almoço no Quintas)
    p2SceneTimer: 0,
    p2Attempt: 0,
    p2Stage: "front_intro",
    p2StageTimer: 0,
    p2Chairs: [],
    p2ShuffleSwapsLeft: 0,
    p2ShuffleStepProgress: 0,
    p2SelectedChairIdx: 1,
    p2PieProgress: 0,
    p2HitChairIdx: -1,
    p2HitOccupantId: null,
    p2HitSuccess: false
  };

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = wrapper.getBoundingClientRect();
    sceneCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    sceneCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  let audioCtx = null;
  function ensureAudio() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTrainArrivingSound(ac, now) {
    const rollOsc = ac.createOscillator();
    const rollGain = ac.createGain();
    const rollFilter = ac.createBiquadFilter();
    rollOsc.type = "sawtooth";
    rollOsc.frequency.setValueAtTime(52, now);
    rollOsc.frequency.linearRampToValueAtTime(78, now + 0.9);
    rollOsc.frequency.exponentialRampToValueAtTime(36, now + 2.3);
    rollFilter.type = "lowpass";
    rollFilter.frequency.setValueAtTime(140, now);
    rollFilter.frequency.linearRampToValueAtTime(340, now + 1.1);
    rollFilter.frequency.exponentialRampToValueAtTime(110, now + 2.3);
    rollGain.gain.setValueAtTime(0.01, now);
    rollGain.gain.linearRampToValueAtTime(0.24, now + 1.0);
    rollGain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
    rollOsc.connect(rollFilter);
    rollFilter.connect(rollGain);
    rollGain.connect(ac.destination);
    rollOsc.start(now);
    rollOsc.stop(now + 2.4);
  }

  function playRailClack(ac, now, isSecondBeat) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const filter = ac.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isSecondBeat ? 64 : 78, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(190, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isSecondBeat ? 0.055 : 0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function playThunderSound(ac, now) {
    const crackOsc = ac.createOscillator();
    const crackGain = ac.createGain();
    crackOsc.type = "triangle";
    crackOsc.frequency.setValueAtTime(175, now);
    crackOsc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    crackGain.gain.setValueAtTime(0.45, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    crackOsc.connect(crackGain);
    crackGain.connect(ac.destination);
    crackOsc.start(now);
    crackOsc.stop(now + 0.21);

    const rumbleOsc = ac.createOscillator();
    const rumbleSub = ac.createOscillator();
    const rumbleFilter = ac.createBiquadFilter();
    const rumbleGain = ac.createGain();
    rumbleOsc.type = "sawtooth";
    rumbleOsc.frequency.setValueAtTime(56, now);
    rumbleOsc.frequency.linearRampToValueAtTime(41, now + 1.35);
    rumbleSub.type = "sine";
    rumbleSub.frequency.setValueAtTime(38, now);
    rumbleSub.frequency.linearRampToValueAtTime(28, now + 1.35);
    rumbleFilter.type = "lowpass";
    rumbleFilter.frequency.setValueAtTime(240, now);
    rumbleFilter.frequency.exponentialRampToValueAtTime(85, now + 1.35);
    rumbleGain.gain.setValueAtTime(0.01, now);
    rumbleGain.gain.linearRampToValueAtTime(0.36, now + 0.06);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    rumbleOsc.connect(rumbleFilter);
    rumbleSub.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(ac.destination);
    rumbleOsc.start(now);
    rumbleSub.start(now);
    rumbleOsc.stop(now + 1.42);
    rumbleSub.stop(now + 1.42);
  }

  function playPieSplatSound(ac, now) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.24);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  function playSound(type) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    if (type === "train_arrive") playTrainArrivingSound(ac, now);
    else if (type === "jolt") {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "yellow") {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(260, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "green") {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === "thunder") playThunderSound(ac, now);
    else if (type === "splat") playPieSplatSound(ac, now);
    else if (type === "whoosh") {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }

  function setCtaButton(visible, htmlContent = "", isAmber = false) {
    state.ctaVisible = visible;
    if (htmlContent) btnMainCta.innerHTML = htmlContent;
    btnMainCta.classList.toggle("amber-cta", isAmber);
    bottomCtaWrap.classList.toggle("show", visible);
  }

  function renderHearts(lostIndex = -1) {
    heartsHud.innerHTML = "";
    for (let i = 0; i < MAX_LIVES; i++) {
      const isLost = i >= state.lives;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.classList.add("heart");
      if (isLost) svg.classList.add("lost");
      if (i === lostIndex) svg.classList.add("pop");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute(
        "d",
        "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      );
      path.setAttribute("fill", isLost ? "#475569" : "#ef4444");
      svg.appendChild(path);
      heartsHud.appendChild(svg);
    }
  }

  let bannerTimeout = null;
  function showBanner(text, duration = 1500) {
    statusBanner.textContent = text;
    statusBanner.classList.add("show");
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => {
      statusBanner.classList.remove("show");
    }, duration);
  }

  function roundRect(c, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + radius, y);
    c.arcTo(x + w, y, x + w, y + h, radius);
    c.arcTo(x + w, y + h, x, y + h, radius);
    c.arcTo(x, y + h, x, y, radius);
    c.arcTo(x, y, x + w, y, radius);
    c.closePath();
  }

  function mixHex(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const rA = (a >> 16) & 255, gA = (a >> 8) & 255, bA = a & 255;
    const rB = (b >> 16) & 255, gB = (b >> 8) & 255, bB = b & 255;
    const r = Math.round(rA + (rB - rA) * t);
    const g = Math.round(gA + (gB - gA) * t);
    const bl = Math.round(bA + (bB - bA) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function drawSpeechBubble(c, x, y, lines, tailDirection = "down") {
    c.save();
    c.font = "700 13px system-ui, sans-serif";
    let maxW = 0;
    for (const line of lines) maxW = Math.max(maxW, c.measureText(line).width);
    const padX = 13, padY = 10, lineH = 18;
    const boxW = Math.max(105, maxW + padX * 2);
    const boxH = lines.length * lineH + padY * 1.65;
    const bx = x - boxW / 2;
    const by = y - boxH;
    c.fillStyle = "rgba(255, 255, 255, 0.98)";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    roundRect(c, bx, by, boxW, boxH, 12);
    c.fill();
    c.stroke();
    c.beginPath();
    if (tailDirection === "down") {
      c.moveTo(x - 6, by + boxH);
      c.lineTo(x, by + boxH + 9);
      c.lineTo(x + 6, by + boxH);
    } else {
      c.moveTo(x - 6, by);
      c.lineTo(x, by - 9);
      c.lineTo(x + 6, by);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#0f172a";
    lines.forEach((line, idx) => c.fillText(line, bx + padX, by + padY + 12.5 + idx * lineH));
    c.restore();
  }

  function drawThoughtBubble(c, x, y, lines) {
    c.save();
    const boxW = 315, boxH = 62, bx = x, by = y - boxH;
    c.fillStyle = "rgba(255, 255, 255, 0.96)";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(x - 16, y + 18, 5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(x - 6, y + 9, 8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    roundRect(c, bx, by, boxW, boxH, 14);
    c.fill();
    c.stroke();
    c.fillStyle = "#0f172a";
    c.font = "700 13.5px system-ui, sans-serif";
    lines.forEach((line, i) => c.fillText(line, bx + 14, by + 25 + i * 20));
    c.restore();
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === "sweat" || pt.kind === "cream") pt.vy += 170 * dt;
      else if (pt.kind === "cloud") pt.radius += 14 * dt;
      pt.alpha = 1 - pt.life / pt.maxLife;
    }
  }

  window.GameShared = {
    MAX_LIVES,
    BASE_W,
    BASE_H,
    wrapper,
    sceneCanvas,
    ctx,
    gaugeCanvas,
    gCtx,
    heartsHud,
    statusBanner,
    cornerCaption,
    gaugeContainer,
    bottomCtaWrap,
    btnMainCta,
    modalBackdrop,
    modalBox,
    btnPause,
    btnSound,
    btnResetTest,
    startMenu,
    btnStartGame,
    state,
    ensureAudio,
    playRailClack,
    playSound,
    setCtaButton,
    renderHearts,
    showBanner,
    roundRect,
    mixHex,
    drawSpeechBubble,
    drawThoughtBubble,
    updateParticles
  };
})();