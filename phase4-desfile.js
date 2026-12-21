(() => {
  const S = window.GameShared;
  const { state, ctx, sceneCanvas, modalBackdrop, modalBox } = S;

  // 4 recursos (cabelo curto preto fixo; 4a peça = sapato)
  const SLOTS = [
    { key: "hat", file: "chapeu.png" },
    { key: "top", file: "camisa.png" },
    { key: "bottom", file: "calca.png" },
    { key: "shoes", file: "sapato.png" }
  ];

  // 4 cores (dificuldade intermediária fixa, sem rótulos de texto na HUD)
  const COLORS = [
    { id: "blue", hex: "#2563eb", soft: "#93c5fd" },
    { id: "green", hex: "#10b981", soft: "#86efac" },
    { id: "yellow", hex: "#facc15", soft: "#fef08a" },
    { id: "rose", hex: "#f43f5e", soft: "#fda4af" }
  ];

  const MAX_GUESSES = 5;
  const RUNWAY_DURATION = 7.0;

  const P4 = {
    mode: "off", // "cutscene" | "intro" | "playing" | "approved_popup" | "runway" | "aftermath" | "fail"
    cutsceneTimer: 0,
    ctaShown: false,
    runwayTimer: 0,
    laughTimer: 0,
    aftermathTimer: 0,
    aftermathBubbleShown: false,
    aftermathCtaShown: false,
    clock: 0,
    secret: [],
    current: ["blue", "green", "yellow", "rose"],
    approvedLook: null,
    approvedGuess: null,
    selectedSlot: 0,
    guesses: [],
    localAudioCtx: null,
    crowdAudio: null,
    crowdAudioReady: false,
    assets: {
      bg: null,
      bgReady: false,
      icons: {},
      tinted: {}
    },
    hudEl: null,
    styleEl: null
  };

  function loadAssets() {
    const bgImg = new Image();
    bgImg.onload = () => {
      P4.assets.bg = bgImg;
      P4.assets.bgReady = true;
    };
    bgImg.src = "camarim-ref.jpg";

    for (const s of SLOTS) {
      const img = new Image();
      img.onload = () => {
        P4.assets.icons[s.key] = img;
        P4.assets.tinted = {};
      };
      img.src = s.file;
    }
  }

  function getTintedIcon(slotKey, hex) {
    const key = `${slotKey}_${hex}`;
    if (P4.assets.tinted[key]) return P4.assets.tinted[key];
    const baseImg = P4.assets.icons[slotKey];
    if (!baseImg) return null;

    const c = document.createElement("canvas");
    c.width = 144;
    c.height = 144;
    const g = c.getContext("2d");

    g.drawImage(baseImg, 6, 6, 132, 132);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = hex;
    g.fillRect(0, 0, 144, 144);

    g.globalCompositeOperation = "destination-over";
    g.drawImage(baseImg, 6, 6, 132, 132);

    P4.assets.tinted[key] = c;
    return c;
  }

  function isAudioMuted() {
    return Boolean(state.muted || state.soundEnabled === false);
  }

  function getAudioContext() {
    try {
      if (typeof S.ensureAudio === "function") S.ensureAudio();
    } catch (_) {}

    const candidates = [
      S.audioCtx,
      S.ctx,
      state.audioCtx,
      state.ctx,
      P4.localAudioCtx
    ];
    let ac = candidates.find((item) => item && typeof item.createOscillator === "function");

    if (!ac) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        P4.localAudioCtx = P4.localAudioCtx || new AudioCtx();
        ac = P4.localAudioCtx;
      }
    }

    if (ac && ac.state === "suspended" && typeof ac.resume === "function") {
      ac.resume().catch(() => {});
    }
    return ac || null;
  }

  function ensureCrowdAudio() {
    if (P4.crowdAudio) return P4.crowdAudio;
    const audio = new Audio("risada-plateia.mp3");
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0.95;
    audio.addEventListener("canplaythrough", () => {
      P4.crowdAudioReady = true;
    });
    audio.addEventListener("error", () => {
      P4.crowdAudioReady = false;
    });
    P4.crowdAudio = audio;
    return audio;
  }

  function playCrowdLaughSynthBurst() {
    if (isAudioMuted()) return;
    const ac = getAudioContext();
    if (!ac) return;

    try {
      const now = ac.currentTime;

      const comp = ac.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-18, now);
      comp.knee.setValueAtTime(12, now);
      comp.ratio.setValueAtTime(6, now);
      comp.attack.setValueAtTime(0.005, now);
      comp.release.setValueAtTime(0.12, now);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.9, now);

      comp.connect(master);
      master.connect(ac.destination);

      const voices = [
        { base: 230, detune: 0, gain: 0.34 },
        { base: 310, detune: 18, gain: 0.28 },
        { base: 185, detune: -12, gain: 0.32 }
      ];

      voices.forEach((v, vIdx) => {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.095 + vIdx * 0.015;
          const osc = ac.createOscillator();
          const filter = ac.createBiquadFilter();
          const gain = ac.createGain();

          osc.type = i % 2 === 0 ? "sawtooth" : "triangle";
          const startFreq = v.base + (i === 1 ? 65 : 25) + v.detune;
          osc.frequency.setValueAtTime(startFreq, t);
          osc.frequency.exponentialRampToValueAtTime(Math.max(90, v.base * 0.58), t + 0.08);

          filter.type = "bandpass";
          filter.frequency.setValueAtTime(760 + i * 140, t);
          filter.Q.setValueAtTime(1.2, t);

          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(v.gain, t + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(comp);

          osc.start(t);
          osc.stop(t + 0.1);
        }
      });
    } catch (_) {}
  }

  function startCrowdLaughAudio() {
    if (isAudioMuted()) return;
    const audio = ensureCrowdAudio();
    try {
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => playCrowdLaughSynthBurst());
      }
    } catch (_) {
      playCrowdLaughSynthBurst();
    }
  }

  function stopCrowdLaughAudio() {
    if (!P4.crowdAudio) return;
    try {
      P4.crowdAudio.pause();
      P4.crowdAudio.currentTime = 0;
    } catch (_) {}
  }

  function colorObj(id) {
    return COLORS.find((c) => c.id === id) || COLORS[0];
  }

  function ensureStyles() {
    if (P4.styleEl) return;
    const st = document.createElement("style");
    st.id = "p4-fashion-styles";
    st.textContent = `
      #p4-hud {
        position:absolute; inset:56px 14px 14px 14px; z-index:16;
        display:none; flex-direction:column; justify-content:space-between;
        pointer-events:none; font-family:system-ui,-apple-system,sans-serif;
        gap:8px;
      }
      #p4-hud.active { display:flex; }
      .p4-top-row {
        display:flex; justify-content:flex-end; align-items:flex-start; gap:10px;
      }
      .p4-match-card {
        background:rgba(186,230,253,0.95); border:3px solid #0284c7;
        color:#0c4a6e; border-radius:22px; padding:12px 22px; text-align:center;
        font-weight:900; font-size:20px; line-height:1.12; pointer-events:auto;
        box-shadow:0 10px 24px rgba(15,23,42,0.22); min-width:110px;
      }
      .p4-mid-grid {
        display:grid; grid-template-columns:minmax(220px,0.82fr) minmax(300px,1fr);
        gap:16px; flex:1; min-height:0; align-items:center;
      }
      .p4-shelf {
        background:linear-gradient(180deg,#b45309 0%,#78350f 100%);
        border:4px solid #451a03; border-radius:20px; padding:8px;
        display:grid; grid-template-rows:repeat(4,1fr); gap:6px; pointer-events:auto;
        box-shadow:0 14px 30px rgba(15,23,42,0.32);
        width:100%; max-height:360px; height:100%;
      }
      .p4-shelf-row {
        display:grid; grid-template-columns:repeat(4,1fr); gap:6px; align-items:center;
        background:rgba(69,26,3,0.55); border-radius:12px; padding:4px;
      }
      .p4-item-btn {
        height:100%; min-height:52px; border-radius:12px; border:3px solid transparent;
        background:rgba(255,255,255,0.16); display:flex; align-items:center; justify-content:center;
        cursor:pointer; transition:transform 0.1s ease, border-color 0.1s ease; padding:2px;
      }
      .p4-item-btn.selected {
        border-color:#fef08a; background:rgba(255,255,255,0.36); transform:scale(1.03);
      }
      .p4-item-btn canvas {
        width:52px; height:52px; object-fit:contain; filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));
      }
      .p4-bottom-bar {
        display:flex; align-items:flex-end; justify-content:space-between; gap:10px; flex-wrap:wrap;
      }
      .p4-bottom-left {
        display:flex; flex-direction:column; gap:6px; flex:1; min-width:220px; max-width:440px;
      }
      .p4-hint-chip {
        background:rgba(15,23,42,0.88); border:1px solid rgba(255,255,255,0.22);
        color:#f8fafc; font-size:12px; font-weight:700; padding:7px 11px; border-radius:12px;
        pointer-events:none;
      }
      .p4-guesses-panel {
        background:rgba(7,59,124,0.92); border:2px solid #93c5fd;
        border-radius:16px; padding:8px 12px; color:#f8fafc; pointer-events:auto;
        max-height:126px; overflow:auto;
      }
      .p4-guesses-title {
        font-size:12px; font-weight:900; text-align:center; margin-bottom:6px;
        background:#0369a1; border-radius:10px; padding:2px 8px; display:inline-block;
      }
      .p4-guess-line {
        display:flex; align-items:center; justify-content:space-between; gap:8px;
        padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.14); font-size:12px; font-weight:800;
      }
      .p4-guess-line:last-child { border-bottom:none; }
      .p4-dots { display:flex; gap:5px; }
      .p4-dot { width:16px; height:16px; border-radius:999px; border:2px solid #0f172a; }
      .p4-dot.hit { outline:2.5px solid #4ade80; }
      .p4-submit-btn {
        border:none; border-radius:999px; padding:13px 24px; font-weight:900; font-size:14px;
        background:linear-gradient(90deg,#ec4899,#8b5cf6); color:#fff; cursor:pointer;
        pointer-events:auto; box-shadow:0 8px 20px rgba(15,23,42,0.28); white-space:nowrap;
      }
      @media (max-width:780px) {
        #p4-hud { inset:54px 8px 8px 8px; justify-content:flex-end; gap:6px; }
        .p4-top-row { position:absolute; top:4px; right:4px; }
        .p4-match-card { font-size:15px; padding:8px 14px; border-radius:16px; min-width:86px; }
        .p4-mid-grid { grid-template-columns:1fr; flex:none; }
        .p4-shelf {
          height:auto; min-height:0; max-height:none; overflow:hidden;
          padding:6px; gap:4px; background:rgba(120,53,15,0.96);
        }
        .p4-shelf-row { padding:3px; gap:4px; min-height:0; }
        .p4-item-btn { min-height:0; height:42px; padding:2px; }
        .p4-item-btn canvas { width:34px; height:34px; }
        .p4-bottom-bar { flex-direction:column; align-items:stretch; gap:5px; }
        .p4-bottom-left { max-width:none; }
        .p4-guesses-panel { max-height:84px; padding:6px 10px; }
        .p4-hint-chip { font-size:11px; padding:5px 8px; }
        .p4-submit-btn { width:100%; padding:10px 14px; text-align:center; }
      }
    `;
    document.head.appendChild(st);
    P4.styleEl = st;
  }

  function ensureHud() {
    ensureStyles();
    if (P4.hudEl) return P4.hudEl;

    const el = document.createElement("div");
    el.id = "p4-hud";
    el.innerHTML = `
      <div class="p4-top-row">
        <div class="p4-match-card" id="p4-match-box">0<br>itens<br>certos</div>
      </div>
      <div class="p4-mid-grid">
        <div></div>
        <div class="p4-shelf" id="p4-shelf"></div>
      </div>
      <div class="p4-bottom-bar">
        <div class="p4-bottom-left">
          <div class="p4-guesses-panel">
            <div style="text-align:center;"><span class="p4-guesses-title" id="p4-guesses-title">Tentativas: 0/5</span></div>
            <div id="p4-guesses-list"></div>
          </div>
          <div class="p4-hint-chip">Combine as peças e tente agradar a professora.</div>
        </div>
        <button type="button" class="p4-submit-btn" id="p4-submit-btn">Apresentar Look</button>
      </div>
    `;
    S.wrapper.appendChild(el);
    P4.hudEl = el;

    document.getElementById("p4-submit-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      submitGuess();
    });

    return el;
  }

  function hideHud() {
    stopCrowdLaughAudio();
    if (P4.hudEl) P4.hudEl.classList.remove("active");
  }

  function setupRound() {
    P4.secret = Array.from({ length: SLOTS.length }, () => COLORS[Math.floor(Math.random() * COLORS.length)].id);
    P4.current = ["blue", "green", "yellow", "rose"];
    P4.approvedLook = null;
    P4.approvedGuess = null;
    P4.selectedSlot = 0;
    P4.guesses = [];
  }

  function evaluateGuess(guess) {
    let exact = 0;
    const slotStatus = [];
    for (let i = 0; i < SLOTS.length; i++) {
      if (guess[i] === P4.secret[i]) {
        exact += 1;
        slotStatus.push("exact");
      } else {
        slotStatus.push("none");
      }
    }
    return { exact, slotStatus };
  }

  function startRunwayScene(guess) {
    P4.approvedLook = {
      hat: guess[0],
      top: guess[1],
      bottom: guess[2],
      shoes: guess[3]
    };
    P4.mode = "runway";
    P4.runwayTimer = 0;
    P4.laughTimer = 0;
    if (P4.hudEl) P4.hudEl.classList.remove("active");
    S.setCtaButton(false);
    startCrowdLaughAudio();
  }

  function startAftermathScene() {
    stopCrowdLaughAudio();
    P4.mode = "aftermath";
    P4.aftermathTimer = 0;
    P4.aftermathBubbleShown = false;
    P4.aftermathCtaShown = false;
    if (P4.hudEl) P4.hudEl.classList.remove("active");
    S.setCtaButton(false);
  }

  function submitGuess() {
    if (P4.mode !== "playing") return;
    getAudioContext();
    const guess = [...P4.current];
    const res = evaluateGuess(guess);
    P4.guesses.unshift({ guess, ...res });

    if (res.exact === SLOTS.length) {
      P4.approvedGuess = guess;
      S.playSound("green");
      openApprovedModal();
      return;
    }

    if (P4.guesses.length >= MAX_GUESSES) {
      P4.mode = "fail";
      hideHud();
      const prevLives = state.lives;
      state.lives = Math.max(0, state.lives - 1);
      S.renderHearts(prevLives > 0 ? state.lives : -1);
      S.playSound("jolt");
      openFailModal();
      return;
    }

    renderHud();
  }

  function renderHud() {
    const el = ensureHud();
    if (state.sceneMode !== "phase4_fashion" || P4.mode !== "playing") {
      hideHud();
      return;
    }
    el.classList.add("active");

    const latest = P4.guesses[0];
    const exactNow = latest ? latest.exact : 0;
    document.getElementById("p4-match-box").innerHTML = `${exactNow}<br>itens<br>certos`;
    document.getElementById("p4-guesses-title").textContent = `Tentativas: ${P4.guesses.length}/${MAX_GUESSES}`;

    const shelf = document.getElementById("p4-shelf");
    shelf.innerHTML = "";

    COLORS.forEach((col) => {
      const row = document.createElement("div");
      row.className = "p4-shelf-row";

      SLOTS.forEach((slot, sIdx) => {
        const isSelected = P4.selectedSlot === sIdx && P4.current[sIdx] === col.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `p4-item-btn ${isSelected ? "selected" : ""}`;
        btn.setAttribute("aria-label", slot.key);

        const tinted = getTintedIcon(slot.key, col.hex);
        if (tinted) {
          const clone = document.createElement("canvas");
          clone.width = tinted.width;
          clone.height = tinted.height;
          clone.getContext("2d").drawImage(tinted, 0, 0);
          btn.appendChild(clone);
        } else {
          const dot = document.createElement("span");
          dot.style.cssText = `width:36px;height:36px;border-radius:10px;background:${col.hex};border:2px solid #0f172a;`;
          btn.appendChild(dot);
        }

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          P4.selectedSlot = sIdx;
          P4.current[sIdx] = col.id;
          renderHud();
        });
        row.appendChild(btn);
      });

      shelf.appendChild(row);
    });

    const list = document.getElementById("p4-guesses-list");
    list.innerHTML = P4.guesses
      .map((g, idx) => {
        const dots = g.guess
          .map((cid, i) => {
            const c = colorObj(cid);
            const hitCls = g.slotStatus[i] === "exact" ? "hit" : "";
            return `<span class="p4-dot ${hitCls}" style="background:${c.hex};"></span>`;
          })
          .join("");
        return `<div class="p4-guess-line"><span>#${P4.guesses.length - idx}</span><div class="p4-dots">${dots}</div><span>${g.exact}/${SLOTS.length}</span></div>`;
      })
      .join("");
  }

  function openIntroModal() {
    P4.mode = "intro";
    hideHud();
    S.setCtaButton(false);
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">DESFILE DO CURSO DE TEATRO</div>
      <div class="modal-title">Ajude Mazin a montar uma roupa para o desfile de Teatro.</div>
      <div class="modal-desc">Escolha na prateleira as roupas e acessórios disponíveis e tente adivinhar o pedido da professora.</div>
      <button type="button" class="primary-btn btn-green" id="p4-choose-btn">Escolher roupas</button>
    `;
    document.getElementById("p4-choose-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      getAudioContext();
      modalBackdrop.classList.remove("active");
      setupRound();
      P4.mode = "playing";
      renderHud();
    });
  }

  function openApprovedModal() {
    P4.mode = "approved_popup";
    hideHud();
    S.setCtaButton(false);
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">DESFILE DO CURSO DE TEATRO</div>
      <div class="modal-title">Você acertou o look!</div>
      <button type="button" class="primary-btn btn-green" id="p4-runway-btn">Desfilar na passarela ➡️</button>
    `;
    document.getElementById("p4-runway-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      getAudioContext();
      modalBackdrop.classList.remove("active");
      S.playSound("green");
      startRunwayScene(P4.approvedGuess || P4.current);
    });
  }

  function openFailModal() {
    const out = state.lives <= 0;
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">${out ? "SEM CORAÇÕES • FIM DA LINHA" : "DESFILE DO CURSO DE TEATRO"}</div>
      <div class="modal-title">${out ? "Suas vidas acabaram!" : "As tentativas acabaram."}</div>
      <div class="modal-desc">${out ? "O jogo vai recomeçar do início." : "Você perdeu 1 vida. Tente novamente."}</div>
      <button type="button" class="primary-btn btn-red" id="p4-retry-btn">${out ? "Recomeçar jogo" : "Tentar novamente"}</button>
    `;
    document.getElementById("p4-retry-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      modalBackdrop.classList.remove("active");
      if (out) {
        window.GameMain.resetEntireTest();
      } else {
        setupRound();
        P4.mode = "playing";
        renderHud();
      }
    });
  }

  function start() {
    loadAssets();
    ensureCrowdAudio();
    getAudioContext();
    stopCrowdLaughAudio();
    state.sceneMode = "phase4_fashion";
    P4.mode = "cutscene";
    P4.cutsceneTimer = 0;
    P4.ctaShown = false;
    if (P4.hudEl) P4.hudEl.classList.remove("active");
    S.setCtaButton(false);
    S.renderHearts();
    window.GameMain.syncHudVisibility();
  }

  function onCtaClick() {
    if (state.sceneMode !== "phase4_fashion") return;
    getAudioContext();
    if (P4.mode === "cutscene" && P4.ctaShown) {
      openIntroModal();
      return;
    }
    if (P4.mode === "aftermath" && P4.aftermathCtaShown) {
      hideHud();
      S.setCtaButton(false);
      if (window.GamePhase5 && typeof window.GamePhase5.start === "function") {
        window.GamePhase5.start();
      } else {
        modalBackdrop.classList.add("active");
        modalBox.className = "modal-card dark-card";
        modalBox.innerHTML = `
          <div class="tweet-top-tag">FASE 5</div>
          <div class="modal-title">Em breve</div>
          <div class="modal-desc">A Fase 5 ainda não foi criada. Quando você adicionar o arquivo, este botão abrirá ela automaticamente.</div>
          <button type="button" class="primary-btn btn-green" id="p4-back-btn">Voltar ao início</button>
        `;
        document.getElementById("p4-back-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          modalBackdrop.classList.remove("active");
          window.GameMain.resetEntireTest();
        });
      }
    }
  }

  function update(dt) {
    if (state.sceneMode !== "phase4_fashion") {
      hideHud();
      return;
    }
    P4.clock += dt;

    if (P4.mode === "cutscene") {
      P4.cutsceneTimer += dt;
      if (P4.cutsceneTimer >= 1.0 && !P4.ctaShown) {
        P4.ctaShown = true;
        S.setCtaButton(true, "Continuar ➡️", true);
      }
      return;
    }

    if (P4.mode === "runway") {
      P4.runwayTimer += dt;
      if (!isAudioMuted() && P4.crowdAudio && P4.crowdAudio.paused && !P4.crowdAudioReady) {
        P4.laughTimer += dt;
        if (P4.laughTimer >= 0.34) {
          P4.laughTimer = 0;
          playCrowdLaughSynthBurst();
        }
      }
      if (P4.runwayTimer >= RUNWAY_DURATION) {
        startAftermathScene();
      }
      return;
    }

    if (P4.mode === "aftermath") {
      P4.aftermathTimer += dt;
      if (P4.aftermathTimer >= 1.0) P4.aftermathBubbleShown = true;
      if (P4.aftermathTimer >= 3.0 && !P4.aftermathCtaShown) {
        P4.aftermathCtaShown = true;
        S.setCtaButton(true, "Continuar ➡️", true);
      }
    }
  }

  function drawShortBlackHair(c, headY) {
    c.fillStyle = "#18181b";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, headY - 4, 58, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(54, headY - 12);
    c.lineTo(20, headY - 28);
    c.lineTo(0, headY - 14);
    c.lineTo(-22, headY - 28);
    c.lineTo(-54, headY - 12);
    c.closePath();
    c.fill();
    c.stroke();
  }

  function drawSquareGlasses(c, headY) {
    c.strokeStyle = "#0f172a";
    c.lineWidth = 3.2;
    S.roundRect(c, -42, headY - 16, 34, 24, 5);
    c.stroke();
    S.roundRect(c, 8, headY - 16, 34, 24, 5);
    c.stroke();
    c.beginPath();
    c.moveTo(-8, headY - 4);
    c.lineTo(8, headY - 4);
    c.stroke();
  }

  function drawMazinCutscene(c, x, y) {
    c.save();
    c.translate(x, y);

    c.fillStyle = "rgba(15,23,42,0.22)";
    c.beginPath();
    c.ellipse(0, 182, 68, 15, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#0f172a";
    S.roundRect(c, -42, 68, 36, 98, 10);
    c.fill();
    S.roundRect(c, 6, 68, 36, 98, 10);
    c.fill();

    c.fillStyle = "#f8fafc";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    S.roundRect(c, -48, 154, 44, 22, 8);
    c.fill(); c.stroke();
    S.roundRect(c, 4, 154, 44, 22, 8);
    c.fill(); c.stroke();

    c.fillStyle = "#1e3a8a";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 3;
    S.roundRect(c, -56, -4, 112, 82, 16);
    c.fill(); c.stroke();

    c.fillStyle = "#60a5fa";
    c.beginPath();
    c.moveTo(-16, -4);
    c.lineTo(16, -4);
    c.lineTo(0, 56);
    c.closePath();
    c.fill();

    const headY = -62;
    c.fillStyle = "#e5b89b";
    c.beginPath();
    c.ellipse(0, headY, 56, 54, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();

    drawSquareGlasses(c, headY);
    drawShortBlackHair(c, headY);

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-25, headY - 4, 4, 0, Math.PI * 2);
    c.arc(25, headY - 4, 4, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, headY + 34, 12, 1.15 * Math.PI, 1.85 * Math.PI);
    c.stroke();

    c.restore();
  }

  function drawMazinDressingBase(c, x, y, look, isBaseOnly, isSad) {
    c.save();
    c.translate(x, y);

    c.fillStyle = "rgba(15,23,42,0.2)";
    c.beginPath();
    c.ellipse(0, 182, 66, 14, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#e5b89b";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.8;
    S.roundRect(c, -38, 72, 30, 102, 12);
    c.fill(); c.stroke();
    S.roundRect(c, 8, 72, 30, 102, 12);
    c.fill(); c.stroke();

    c.fillStyle = "#e5b89b";
    S.roundRect(c, -70, 8, 24, 82, 11);
    c.fill(); c.stroke();
    S.roundRect(c, 46, 8, 24, 82, 11);
    c.fill(); c.stroke();

    c.fillStyle = "#e5b89b";
    S.roundRect(c, -46, -2, 92, 74, 16);
    c.fill(); c.stroke();

    if (!isBaseOnly && look && look.top) {
      const tc = colorObj(look.top);
      c.fillStyle = tc.hex;
      S.roundRect(c, -48, -2, 96, 74, 16);
      c.fill(); c.stroke();
    }

    if (!isBaseOnly && look && look.bottom) {
      const bc = colorObj(look.bottom);
      c.fillStyle = bc.hex;
      S.roundRect(c, -42, 68, 38, 96, 10);
      c.fill(); c.stroke();
      S.roundRect(c, 4, 68, 38, 96, 10);
      c.fill(); c.stroke();
    } else {
      c.fillStyle = "#18181b";
      S.roundRect(c, -40, 62, 80, 34, 10);
      c.fill(); c.stroke();
    }

    if (!isBaseOnly && look && look.shoes) {
      const sc = colorObj(look.shoes);
      c.fillStyle = sc.hex;
      S.roundRect(c, -46, 156, 44, 22, 9);
      c.fill(); c.stroke();
      S.roundRect(c, 2, 156, 44, 22, 9);
      c.fill(); c.stroke();
    }

    const headY = -62;
    c.fillStyle = "#e5b89b";
    c.beginPath();
    c.ellipse(0, headY, 56, 54, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();

    drawSquareGlasses(c, headY);
    drawShortBlackHair(c, headY);

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-25, headY - 4, 4, 0, Math.PI * 2);
    c.arc(25, headY - 4, 4, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.8;
    if (isSad) {
      c.beginPath();
      c.arc(0, headY + 34, 12, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(-12, headY + 24);
      c.lineTo(12, headY + 24);
      c.stroke();
    }

    if (!isBaseOnly && look && look.hat) {
      const hc = colorObj(look.hat);
      c.fillStyle = hc.hex;
      S.roundRect(c, -72, headY - 68, 144, 18, 9);
      c.fill(); c.stroke();
      S.roundRect(c, -42, headY - 102, 84, 38, 14);
      c.fill(); c.stroke();
    }

    c.restore();
  }

  function drawLaughingAudience(c, progress) {
    const shirts = ["#ef4444", "#3b82f6", "#eab308", "#10b981", "#a855f7", "#f97316", "#ec4899"];
    const count = 14;
    for (let i = 0; i < count; i++) {
      const x = -140 + i * 125;
      const bounce = Math.abs(Math.sin(P4.clock * 11 + i * 1.3)) * 12;
      const y = 635 - bounce;
      const pointing = i % 3 === 0;

      c.save();
      c.translate(x, y);

      c.fillStyle = shirts[i % shirts.length];
      S.roundRect(c, -30, 0, 60, 80, 16);
      c.fill();

      if (pointing) {
        c.strokeStyle = "#e5b89b";
        c.lineWidth = 10;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(22, 22);
        c.lineTo(66, -10 - Math.sin(P4.clock * 9 + i) * 6);
        c.stroke();
      }

      c.fillStyle = "#e5b89b";
      c.beginPath();
      c.arc(0, -28, 28, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = "#0f172a";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(-10, -33, 6, Math.PI, 0);
      c.arc(10, -33, 6, Math.PI, 0);
      c.stroke();

      const openH = 14 + Math.abs(Math.sin(P4.clock * 14 + i)) * 8;
      c.fillStyle = "#7f1d1d";
      c.beginPath();
      c.ellipse(0, -13, 12, openH * 0.55, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.restore();
    }

    c.fillStyle = `rgba(255,255,255,${0.08 + 0.04 * Math.sin(progress * Math.PI * 4)})`;
    c.fillRect(-200, 0, S.BASE_W + 400, 360);
  }

  function drawRunwayScene(cw, ch) {
    const progress = Math.min(1, P4.runwayTimer / RUNWAY_DURATION);
    const walkX = -160 + progress * (S.BASE_W + 320);
    const camFollowX = (S.BASE_W * 0.5 - walkX) * 0.28;
    const zoom = 1.06 + Math.sin(progress * Math.PI) * 0.08;
    const baseScale = Math.max(cw / S.BASE_W, ch / S.BASE_H) * zoom;

    ctx.save();
    ctx.translate(cw * 0.5, ch * 0.5);
    ctx.scale(baseScale, baseScale);
    ctx.translate(-S.BASE_W * 0.5 + camFollowX, -S.BASE_H * 0.5);

    const sky = ctx.createLinearGradient(0, 0, 0, S.BASE_H);
    sky.addColorStop(0, "#1e1b4b");
    sky.addColorStop(0.55, "#4c1d95");
    sky.addColorStop(1, "#0f172a");
    ctx.fillStyle = sky;
    ctx.fillRect(-450, -280, S.BASE_W + 900, S.BASE_H + 560);

    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.moveTo(220, 390);
    ctx.lineTo(S.BASE_W - 220, 390);
    ctx.lineTo(S.BASE_W + 140, S.BASE_H + 120);
    ctx.lineTo(-140, S.BASE_H + 120);
    ctx.closePath();
    ctx.fill();

    const stepBob = Math.abs(Math.sin(P4.clock * 9)) * 10;
    drawMazinDressingBase(ctx, walkX, 435 - stepBob, P4.approvedLook, false, false);
    drawLaughingAudience(ctx, progress);

    ctx.restore();
  }

  function drawDressingRoom(cw, ch, zoom, isPortrait, isAftermath) {
    const mazinX = 275;
    const mazinY = isPortrait ? (P4.mode === "playing" ? 260 : 340) : 365;
    const focusY = mazinY - 25;

    const anchorX = isPortrait ? cw * 0.5 : cw * 0.24;
    const anchorY = isPortrait ? (P4.mode === "playing" ? ch * 0.31 : ch * 0.48) : ch * 0.52;

    const scale = isPortrait
      ? Math.min(cw / 420, ch / 720)
      : Math.min(cw / 1080, ch / 720);

    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.scale(scale, scale);
    ctx.translate(-mazinX, -focusY);

    const bg = ctx.createLinearGradient(0, 0, 0, S.BASE_H);
    bg.addColorStop(0, "#fdf2f8");
    bg.addColorStop(0.55, "#ede9fe");
    bg.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = bg;
    ctx.fillRect(-1600, -1600, S.BASE_W + 3200, S.BASE_H + 3200);

    if (P4.assets.bgReady && P4.assets.bg) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(P4.assets.bg, -520, -240, S.BASE_W + 1040, S.BASE_H + 480);
      ctx.restore();
    }

    ctx.fillStyle = "rgba(255,251,235,0.78)";
    S.roundRect(ctx, mazinX - 175, mazinY - 265, 350, 400, 26);
    ctx.fill();
    ctx.strokeStyle = "#f472b6";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.save();
    ctx.translate(mazinX, mazinY - 20);
    ctx.scale(zoom, zoom);
    ctx.translate(-mazinX, -(mazinY - 20));

    if (P4.mode === "cutscene") {
      drawMazinCutscene(ctx, mazinX, mazinY - 5);
      S.drawSpeechBubble(ctx, mazinX + (isPortrait ? 0 : 165), mazinY - 215, [
        "Poxa, tudo dando errado, até no almoço.",
        "Tomara que esse desfile salve o dia."
      ]);
    } else if (isAftermath) {
      drawMazinDressingBase(ctx, mazinX, mazinY, P4.approvedLook, false, true);
      if (P4.aftermathBubbleShown) {
        S.drawSpeechBubble(ctx, mazinX + (isPortrait ? 0 : 175), mazinY - 205, [
          "Poxa, ninguém gostou do meu look..."
        ]);
      }
    } else {
      const look = {
        hat: P4.current[0],
        top: P4.current[1],
        bottom: P4.current[2],
        shoes: P4.current[3]
      };
      drawMazinDressingBase(ctx, mazinX, mazinY, look, P4.mode === "intro", false);
    }

    ctx.restore();
    ctx.restore();
  }

  function draw() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    ctx.clearRect(0, 0, cw, ch);
    const isPortrait = ch > cw;

    if (P4.mode === "runway") {
      drawRunwayScene(cw, ch);
      return;
    }

    const zoom = P4.mode === "cutscene" ? 1.03 + Math.sin(P4.clock * 1.4) * 0.025 : 1.0;
    drawDressingRoom(cw, ch, zoom, isPortrait, P4.mode === "aftermath");
  }

  window.GamePhase4Fashion = {
    start,
    onCtaClick,
    update,
    draw,
    hideHud
  };
})();