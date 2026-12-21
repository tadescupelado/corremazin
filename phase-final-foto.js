(() => {
  const S = window.GameShared;
  const { state, ctx, sceneCanvas, BASE_W, BASE_H, modalBackdrop } = S;

  const CONFIG = {
    photoSrc: "foto.jpeg",
    bubbleLines: ["Bem-vindo, Mazin.", "Vamos tirar uma foto juntos"],
    continueDelaySec: 1.0,
    shutterDelaySec: 2.0,
    flashDurationSec: 0.45
  };

  const PF = {
    mode: "off", // "cutscene" | "camera" | "polaroid"
    clock: 0,
    modeClock: 0,
    continueBtnVisible: false,
    shutterBtnVisible: false,
    flashAlpha: 0,
    cameraShake: 0,
    overlayEl: null,
    styleEl: null,
    photoImg: null,
    photoReady: false
  };

  function ensureAssets() {
    if (!PF.photoImg && CONFIG.photoSrc) {
      const img = new Image();
      img.onload = () => {
        PF.photoImg = img;
        PF.photoReady = true;
      };
      img.onerror = () => {
        PF.photoReady = false;
      };
      img.src = CONFIG.photoSrc;
    }
  }

  function ensureStyles() {
    if (PF.styleEl) return;
    const st = document.createElement("style");
    st.id = "pf-final-styles";
    st.textContent = `
      #pf-overlay {
        position: absolute;
        inset: 0;
        z-index: 20;
        display: none;
        pointer-events: none;
      }
      #pf-overlay.active {
        display: block;
      }
      .pf-action-btn {
        position: absolute;
        left: 50%;
        bottom: max(18px, env(safe-area-inset-bottom));
        transform: translateX(-50%);
        pointer-events: auto;
        border: 2px solid rgba(255, 255, 255, 0.35);
        border-radius: 16px;
        padding: 12px 24px;
        font-size: clamp(14px, 3.8vw, 18px);
        font-weight: 900;
        color: #ffffff;
        cursor: pointer;
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.5);
        transition: transform 0.14s ease, filter 0.15s ease;
        white-space: nowrap;
      }
      .pf-action-btn:hover {
        filter: brightness(1.08);
      }
      .pf-action-btn:active {
        transform: translateX(-50%) scale(0.97);
      }
      #pf-btn-continue {
        background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
      }
      #pf-btn-shutter {
        background: linear-gradient(135deg, #e11d48 0%, #be123c 100%);
        padding: 13px 32px;
      }
      #pf-polaroid-layer {
        position: absolute;
        inset: 0;
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 68px 16px 26px;
        background: radial-gradient(circle at top, rgba(30, 41, 59, 0.88), rgba(9, 13, 22, 0.96));
        pointer-events: auto;
      }
      #pf-polaroid-layer.active {
        display: flex;
      }
      .pf-polaroid-card {
        width: min(360px, 86vw);
        max-height: min(70dvh, 520px);
        background: #f8fafc;
        color: #0f172a;
        padding: 12px 12px 44px;
        border-radius: 6px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        transform: rotate(-1.6deg);
        display: flex;
        flex-direction: column;
        align-items: center;
        animation: pfPolaroidIn 0.42s cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes pfPolaroidIn {
        from {
          opacity: 0;
          transform: translateY(22px) scale(0.92) rotate(-4deg);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1) rotate(-1.6deg);
        }
      }
      .pf-polaroid-photo {
        width: 100%;
        flex: 1;
        min-height: 0;
        object-fit: cover;
        border-radius: 2px;
        background: #1e293b;
      }
      .pf-polaroid-caption {
        margin-top: 10px;
        font-family: "Segoe Script", "Bradley Hand", "Comic Sans MS", cursive;
        font-size: clamp(14px, 3.8vw, 18px);
        font-weight: 700;
        color: #1e293b;
        text-align: center;
      }
      #pf-fim-script {
        position: absolute;
        right: clamp(14px, 4vw, 44px);
        bottom: clamp(12px, 4vh, 36px);
        font-family: "Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive;
        font-size: clamp(50px, 12vw, 108px);
        line-height: 0.95;
        color: #fef08a;
        text-shadow: 0 6px 24px rgba(0, 0, 0, 0.72), 0 0 2px #0f172a;
        transform: rotate(-8deg);
        pointer-events: none;
      }
      .pf-restart-mini {
        margin-top: 14px;
        background: rgba(255, 255, 255, 0.14);
        color: #f8fafc;
        border: 1px solid rgba(255, 255, 255, 0.28);
        border-radius: 999px;
        padding: 8px 18px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
    `;
    document.head.appendChild(st);
    PF.styleEl = st;
  }

  function ensureOverlay() {
    ensureStyles();
    if (PF.overlayEl) return PF.overlayEl;

    const el = document.createElement("div");
    el.id = "pf-overlay";
    el.innerHTML = `
      <button type="button" class="pf-action-btn" id="pf-btn-continue" style="display:none;">Continuar ➡️</button>
      <button type="button" class="pf-action-btn" id="pf-btn-shutter" style="display:none;">Tirar foto</button>
      <div id="pf-polaroid-layer">
        <div class="pf-polaroid-card">
          <img id="pf-polaroid-img" class="pf-polaroid-photo" alt="Foto do grupo reunido na Orla de Messias" />
          <div class="pf-polaroid-caption">Orla de Messias • Turma reunida</div>
        </div>
        <button type="button" class="pf-restart-mini" id="pf-btn-restart">Voltar ao início</button>
        <div id="pf-fim-script">Fim</div>
      </div>
    `;
    S.wrapper.appendChild(el);

    const imgEl = document.getElementById("pf-polaroid-img");
    if (imgEl && CONFIG.photoSrc) {
      imgEl.src = CONFIG.photoSrc;
    }

    document.getElementById("pf-btn-continue").addEventListener("click", (e) => {
      e.stopPropagation();
      enterCameraStage();
    });

    document.getElementById("pf-btn-shutter").addEventListener("click", (e) => {
      e.stopPropagation();
      takePhoto();
    });

    document.getElementById("pf-btn-restart").addEventListener("click", (e) => {
      e.stopPropagation();
      hideHud();
      if (window.GameMain && typeof window.GameMain.resetEntireTest === "function") {
        window.GameMain.resetEntireTest();
      }
    });

    PF.overlayEl = el;
    return el;
  }

  function playShutterSound() {
    if (!state.soundEnabled) return;
    const ac = S.ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function syncButtons() {
    ensureOverlay();
    const contBtn = document.getElementById("pf-btn-continue");
    const shutBtn = document.getElementById("pf-btn-shutter");
    const polLayer = document.getElementById("pf-polaroid-layer");

    PF.overlayEl.classList.toggle("active", state.sceneMode === "phase_final_photo");
    contBtn.style.display = PF.mode === "cutscene" && PF.continueBtnVisible ? "block" : "none";
    shutBtn.style.display = PF.mode === "camera" && PF.shutterBtnVisible ? "block" : "none";
    polLayer.classList.toggle("active", PF.mode === "polaroid");
  }

  function enterCameraStage() {
    PF.mode = "camera";
    PF.modeClock = 0;
    PF.shutterBtnVisible = false;
    PF.continueBtnVisible = false;
    S.showBanner("Enquadre o grupo sorrindo e aperte Tirar foto", 2200);
    syncButtons();
  }

  function takePhoto() {
    if (PF.mode !== "camera") return;
    playShutterSound();
    PF.flashAlpha = 1;
    PF.cameraShake = 10;
    PF.shutterBtnVisible = false;
    PF.mode = "polaroid";
    PF.modeClock = 0;
    const imgEl = document.getElementById("pf-polaroid-img");
    if (imgEl && CONFIG.photoSrc && !imgEl.getAttribute("src")) {
      imgEl.src = CONFIG.photoSrc;
    }
    syncButtons();
  }

  function start() {
    ensureAssets();
    ensureOverlay();
    modalBackdrop.classList.remove("active");
    S.setCtaButton(false);
    S.cornerCaption.classList.remove("show");
    if (window.GamePhase2Office && window.GamePhase2Office.hideHud) window.GamePhase2Office.hideHud();
    if (window.GamePhase4Fashion && window.GamePhase4Fashion.hideHud) window.GamePhase4Fashion.hideHud();
    if (window.GamePhase5 && window.GamePhase5.hideHud) window.GamePhase5.hideHud();

    state.sceneMode = "phase_final_photo";
    PF.mode = "cutscene";
    PF.clock = 0;
    PF.modeClock = 0;
    PF.continueBtnVisible = false;
    PF.shutterBtnVisible = false;
    PF.flashAlpha = 0;

    if (window.GameMain && typeof window.GameMain.syncHudVisibility === "function") {
      window.GameMain.syncHudVisibility();
    }
    syncButtons();
  }

  function hideHud() {
    if (PF.overlayEl) {
      PF.overlayEl.classList.remove("active");
      const polLayer = document.getElementById("pf-polaroid-layer");
      if (polLayer) polLayer.classList.remove("active");
      const contBtn = document.getElementById("pf-btn-continue");
      const shutBtn = document.getElementById("pf-btn-shutter");
      if (contBtn) contBtn.style.display = "none";
      if (shutBtn) shutBtn.style.display = "none";
    }
    PF.mode = "off";
  }

  function update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (state.sceneMode !== "phase_final_photo") {
      if (PF.mode !== "off") hideHud();
      return;
    }

    PF.clock += safeDt;
    PF.modeClock += safeDt;

    if (PF.flashAlpha > 0) {
      PF.flashAlpha = Math.max(0, PF.flashAlpha - safeDt / CONFIG.flashDurationSec);
    }
    if (PF.cameraShake > 0) {
      PF.cameraShake = Math.max(0, PF.cameraShake - safeDt * 28);
    }

    if (PF.mode === "cutscene" && !PF.continueBtnVisible && PF.modeClock >= CONFIG.continueDelaySec) {
      PF.continueBtnVisible = true;
      syncButtons();
    } else if (PF.mode === "camera" && !PF.shutterBtnVisible && PF.modeClock >= CONFIG.shutterDelaySec) {
      PF.shutterBtnVisible = true;
      syncButtons();
    }
  }

  function drawOrlaBackground(c, viewW = BASE_W, viewH = BASE_H) {
    const horizonY = viewH * 0.56;

    const sky = c.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, "#7dd3fc");
    sky.addColorStop(0.6, "#fde68a");
    sky.addColorStop(1, "#fed7aa");
    c.fillStyle = sky;
    c.fillRect(0, 0, viewW, horizonY + 8);

    const sea = c.createLinearGradient(0, horizonY, 0, viewH * 0.72);
    sea.addColorStop(0, "#38bdf8");
    sea.addColorStop(1, "#0284c7");
    c.fillStyle = sea;
    c.fillRect(0, horizonY, viewW, viewH * 0.16);

    c.fillStyle = "#e7e5e4";
    c.fillRect(0, viewH * 0.7, viewW, viewH * 0.3);

    const cx = viewW * 0.5;
    const signW = Math.min(260, viewW * 0.62);
    c.fillStyle = "#ea580c";
    c.fillRect(cx - signW * 0.56, horizonY - 56, 9, 56);
    c.fillRect(cx + signW * 0.56 - 9, horizonY - 56, 9, 56);
    c.fillRect(cx - signW * 0.62, horizonY - 64, signW * 1.24, 9);

    S.roundRect(c, cx - signW * 0.5, horizonY - 46, signW, 32, 8);
    c.fillStyle = "rgba(255,255,255,0.94)";
    c.fill();
    c.fillStyle = "#0f172a";
    c.font = `900 ${Math.max(12, Math.min(16, viewW * 0.024))}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillText("ORLA DE MESSIAS", cx, horizonY - 24);
    c.textAlign = "left";
  }

  function drawResponsiveBubble(c, anchorX, anchorY, lines, viewW) {
    c.save();
    const fontSize = viewW < 520 ? 12 : 14;
    c.font = `800 ${fontSize}px system-ui, sans-serif`;

    let maxTextW = 0;
    for (const line of lines) {
      maxTextW = Math.max(maxTextW, c.measureText(line).width);
    }

    const padX = 14;
    const padY = 10;
    const lineH = fontSize + 5;
    const maxBoxW = Math.max(150, viewW - 24);
    const boxW = Math.min(maxBoxW, Math.max(130, maxTextW + padX * 2));
    const boxH = lines.length * lineH + padY * 1.5;

    const minX = 12 + boxW * 0.5;
    const maxX = viewW - 12 - boxW * 0.5;
    const bxCenter = Math.max(minX, Math.min(maxX, anchorX));
    const bx = bxCenter - boxW * 0.5;
    const by = Math.max(66, anchorY - boxH);

    c.fillStyle = "rgba(255, 255, 255, 0.98)";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;
    S.roundRect(c, bx, by, boxW, boxH, 12);
    c.fill();
    c.stroke();

    const tailX = Math.max(bx + 18, Math.min(bx + boxW - 18, anchorX));
    c.beginPath();
    c.moveTo(tailX - 7, by + boxH);
    c.lineTo(tailX, by + boxH + 10);
    c.lineTo(tailX + 7, by + boxH);
    c.closePath();
    c.fill();
    c.stroke();

    c.fillStyle = "#0f172a";
    c.textAlign = "center";
    lines.forEach((line, idx) => {
      c.fillText(line, bxCenter, by + padY + fontSize + idx * lineH - 1);
    });
    c.restore();
  }

  function drawRaisedArm(c, side, wavePhase, shirtColor, skinColor = "#e5b89b") {
    const isLeft = side === "left";
    const shoulderX = isLeft ? -26 : 26;
    const shoulderY = -10;
    const wave = Math.sin(wavePhase) * 0.34;

    c.save();
    c.translate(shoulderX, shoulderY);
    c.rotate(isLeft ? -0.78 - wave : 0.78 + wave);

    // Contorno + manga estendida para fora/cima
    c.lineCap = "round";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -34);
    c.stroke();

    c.strokeStyle = shirtColor;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -21);
    c.stroke();

    c.strokeStyle = skinColor;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(0, -20);
    c.lineTo(0, -34);
    c.stroke();

    // Mão aberta acenando
    c.fillStyle = skinColor;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, -39, 7.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Dedinhos
    [-4.5, 0, 4.5].forEach((dx) => {
      c.beginPath();
      c.moveTo(dx, -45);
      c.lineTo(dx * 1.35, -52);
      c.stroke();
    });

    c.restore();
  }

  function drawBackHair(c, hairColor, longHair) {
    if (!longHair) return;
    c.save();
    c.fillStyle = hairColor || "#292524";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    // Cabelo longo apenas atrás e nas laterais superiores (sem cobrir queixo/peito)
    c.beginPath();
    c.moveTo(-25, -52);
    c.quadraticCurveTo(-32, -16, -24, 10);
    c.lineTo(-14, 10);
    c.lineTo(-15, -36);
    c.lineTo(15, -36);
    c.lineTo(14, 10);
    c.lineTo(24, 10);
    c.quadraticCurveTo(32, -16, 25, -52);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  function drawFriendCharacter(c, x, y, opts, smile, happyGesture) {
    const bob = Math.sin(PF.clock * 4.5 + (opts.phase || 0)) * 3.5;
    const skin = opts.skinColor || "#e5b89b";

    c.save();
    c.translate(x, y + bob);

    // 1. Cabelo longo de fundo
    drawBackHair(c, opts.hairColor, opts.longHair);

    // 2. Pernas
    c.fillStyle = opts.pantsColor || "#1e293b";
    S.roundRect(c, -20, 26, 16, 44, 6);
    c.fill();
    S.roundRect(c, 4, 26, 16, 44, 6);
    c.fill();

    // 3. Tronco
    c.fillStyle = opts.shirtColor;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    S.roundRect(c, -28, -22, 56, 54, 14);
    c.fill();
    c.stroke();

    if (opts.polkaDots) {
      c.fillStyle = "#ffffff";
      [-14, 0, 14].forEach((dx) => {
        c.beginPath();
        c.arc(dx, -6, 3.2, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(dx + 4, 10, 3.2, 0, Math.PI * 2);
        c.fill();
      });
    }
    if (opts.strap) {
      c.strokeStyle = "#0f172a";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-22, -20);
      c.lineTo(18, 28);
      c.stroke();
    }

    // 4. Cabeça
    c.fillStyle = skin;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, -48, 24, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Franja / topo do cabelo
    c.fillStyle = opts.hairColor || "#18181b";
    c.beginPath();
    c.arc(0, -53, 24.5, Math.PI * 0.96, Math.PI * 2.04);
    c.quadraticCurveTo(18, -56, 0, -58);
    c.quadraticCurveTo(-18, -56, -24.2, -53);
    c.closePath();
    c.fill();

    if (opts.glasses) {
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2.4;
      c.strokeRect(-16, -53, 12, 8);
      c.strokeRect(4, -53, 12, 8);
    }

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-8, -49, 2.5, 0, Math.PI * 2);
    c.arc(8, -49, 2.5, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    c.beginPath();
    if (smile) {
      c.arc(0, -42, 9.5, 0.12 * Math.PI, 0.88 * Math.PI);
    } else {
      c.moveTo(-7, -38);
      c.lineTo(7, -38);
    }
    c.stroke();

    // 5. Braço erguido em frente ao ombro (bem visível)
    if (happyGesture) {
      drawRaisedArm(c, opts.armSide || "right", PF.clock * 7.5 + (opts.phase || 0), opts.shirtColor, skin);
    }

    c.restore();
  }

  function drawMazinWhiteShirt(c, x, y, smile, happyGesture) {
    const bob = Math.sin(PF.clock * 4.5) * 3;
    c.save();
    c.translate(x, y + bob);

    c.fillStyle = "#1e293b";
    S.roundRect(c, -20, 26, 16, 44, 6);
    c.fill();
    S.roundRect(c, 4, 26, 16, 44, 6);
    c.fill();

    c.fillStyle = "#ffffff";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.5;
    S.roundRect(c, -29, -22, 58, 54, 14);
    c.fill();
    c.stroke();

    c.fillStyle = "#e5b89b";
    c.beginPath();
    c.arc(0, -48, 24, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = "#18181b";
    c.beginPath();
    c.arc(0, -54, 24.5, Math.PI, 0);
    c.fill();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;
    c.strokeRect(-16, -53, 12, 8);
    c.strokeRect(4, -53, 12, 8);

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-10, -49, 2.2, 0, Math.PI * 2);
    c.arc(10, -49, 2.2, 0, Math.PI * 2);
    c.fill();

    c.beginPath();
    if (smile) {
      c.arc(0, -41, 10.5, 0.1 * Math.PI, 0.9 * Math.PI);
    } else {
      c.moveTo(-7, -38);
      c.lineTo(7, -38);
    }
    c.stroke();

    if (happyGesture) {
      drawRaisedArm(c, "right", PF.clock * 7.5, "#ffffff", "#e5b89b");
    }

    c.restore();
  }

  function drawFriendsGroup(c, centerX, baseY, spacing, smile, happyGesture) {
    drawFriendCharacter(c, centerX - spacing * 1.5, baseY + 4, {
      shirtColor: "#111827",
      pantsColor: "#0f172a",
      skinColor: "#c88a65",
      glasses: true,
      strap: true,
      armSide: "left",
      phase: 0.4
    }, smile, happyGesture);

    drawFriendCharacter(c, centerX - spacing * 0.5, baseY + 8, {
      shirtColor: "#7f1d1d",
      pantsColor: "#1e293b",
      skinColor: "#f3c6a5",
      hairColor: "#3f2e26",
      longHair: true,
      glasses: true,
      armSide: "left",
      phase: 1.1
    }, smile, happyGesture);

    drawFriendCharacter(c, centerX + spacing * 0.5, baseY + 6, {
      shirtColor: "#1f2937",
      pantsColor: "#334155",
      skinColor: "#d69e7e",
      armSide: "right",
      phase: 2.0
    }, smile, happyGesture);

    drawFriendCharacter(c, centerX + spacing * 1.5, baseY + 4, {
      shirtColor: "#ec4899",
      pantsColor: "#1e293b",
      skinColor: "#b87a56",
      hairColor: "#1c1917",
      longHair: true,
      polkaDots: true,
      armSide: "right",
      phase: 2.8
    }, smile, happyGesture);
  }

  // Câmera detalhada 100% por código (sem PNG)
  function drawDetailedCodeCamera(c, viewW, viewH) {
    const isPortrait = viewH > viewW;
    const bodyW = isPortrait ? viewW * 0.94 : Math.min(viewW * 0.88, 1180);
    const bodyH = isPortrait ? Math.min(viewH * 0.58, 490) : Math.min(viewH * 0.78, 590);
    const bx = (viewW - bodyW) * 0.5;
    const by = isPortrait ? viewH * 0.18 : (viewH - bodyH) * 0.52;

    const bezel = Math.max(14, Math.min(28, bodyW * 0.026));
    const rightPanelW = isPortrait ? Math.max(66, bodyW * 0.18) : Math.max(140, bodyW * 0.19);
    const lcdX = bx + bezel;
    const lcdY = by + bezel + 18;
    const lcdW = Math.max(120, bodyW - bezel * 2 - rightPanelW);
    const lcdH = Math.max(120, bodyH - bezel * 2 - 26);

    // 1. Escurecer fora do visor LCD (deixa o centro 100% transparente)
    c.save();
    c.fillStyle = "rgba(9, 13, 22, 0.72)";
    c.fillRect(0, 0, viewW, lcdY);
    c.fillRect(0, lcdY + lcdH, viewW, viewH - (lcdY + lcdH));
    c.fillRect(0, lcdY, lcdX, lcdH);
    c.fillRect(lcdX + lcdW, lcdY, viewW - (lcdX + lcdW), lcdH);

    // 2. Grupo enquadrado dentro do visor LCD
    c.save();
    c.beginPath();
    c.rect(lcdX, lcdY, lcdW, lcdH);
    c.clip();

    const charScale = Math.min(1.08, lcdW / 690, lcdH / 340);
    const spacing = Math.min(115, lcdW / 6.1);
    const groupCenterX = lcdX + lcdW * 0.5;
    const baseY = lcdY + lcdH * 0.77;

    c.save();
    c.translate(groupCenterX, baseY);
    c.scale(charScale, charScale);
    drawFriendsGroup(c, 0, 0, spacing * 0.74, true, true);
    drawMazinWhiteShirt(c, 0, -4, true, true);
    c.restore();

    // Grade de terços + foco
    c.strokeStyle = "rgba(255, 255, 255, 0.24)";
    c.lineWidth = 1.2;
    [1 / 3, 2 / 3].forEach((t) => {
      c.beginPath();
      c.moveTo(lcdX + lcdW * t, lcdY);
      c.lineTo(lcdX + lcdW * t, lcdY + lcdH);
      c.stroke();
      c.beginPath();
      c.moveTo(lcdX, lcdY + lcdH * t);
      c.lineTo(lcdX + lcdW, lcdY + lcdH * t);
      c.stroke();
    });

    const b = 22;
    const pad = 14;
    c.strokeStyle = "#fef08a";
    c.lineWidth = 3;
    [
      [lcdX + pad, lcdY + pad, 1, 1],
      [lcdX + lcdW - pad, lcdY + pad, -1, 1],
      [lcdX + pad, lcdY + lcdH - pad, 1, -1],
      [lcdX + lcdW - pad, lcdY + lcdH - pad, -1, -1]
    ].forEach(([gx, gy, dx, dy]) => {
      c.beginPath();
      c.moveTo(gx + dx * b, gy);
      c.lineTo(gx, gy);
      c.lineTo(gx, gy + dy * b);
      c.stroke();
    });

    c.fillStyle = "rgba(15, 23, 42, 0.72)";
    S.roundRect(c, lcdX + 12, lcdY + 12, 106, 26, 7);
    c.fill();
    c.fillStyle = "#ef4444";
    c.beginPath();
    c.arc(lcdX + 26, lcdY + 25, 5.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f8fafc";
    c.font = "900 12px system-ui, sans-serif";
    c.fillText("REC • AF-C", lcdX + 37, lcdY + 29);

    c.fillStyle = "rgba(15, 23, 42, 0.72)";
    S.roundRect(c, lcdX + lcdW - 86, lcdY + lcdH - 36, 74, 24, 6);
    c.fill();
    c.fillStyle = "#fef08a";
    c.font = "800 11px system-ui, sans-serif";
    c.fillText("EV +0.3", lcdX + lcdW - 76, lcdY + lcdH - 20);
    c.restore();

    // 3. Sapata de flash e dials no topo
    const shoeW = Math.min(92, bodyW * 0.14);
    c.fillStyle = "#94a3b8";
    c.strokeStyle = "#1e293b";
    c.lineWidth = 2;
    S.roundRect(c, bx + bodyW * 0.45, by - 14, shoeW, 18, 4);
    c.fill();
    c.stroke();

    for (let i = 0; i < 9; i++) {
      c.fillStyle = "#3f3f46";
      c.fillRect(bx + bodyW * 0.74 + i * 7, by - 16, 4, 18);
    }

    // 4. Corpo metálico da câmera ao redor do LCD
    const bodyGrad = c.createLinearGradient(bx, by, bx, by + bodyH);
    bodyGrad.addColorStop(0, "#27272a");
    bodyGrad.addColorStop(0.5, "#18181b");
    bodyGrad.addColorStop(1, "#09090b");
    c.fillStyle = bodyGrad;
    c.strokeStyle = "#52525b";
    c.lineWidth = 3;

    // Faixa superior
    S.roundRect(c, bx, by, bodyW, lcdY - by + 4, 24);
    c.fill();
    // Faixa inferior
    S.roundRect(c, bx, lcdY + lcdH - 4, bodyW, by + bodyH - (lcdY + lcdH) + 4, 24);
    c.fill();
    // Faixa esquerda
    c.fillRect(bx, lcdY - 2, lcdX - bx + 2, lcdH + 4);
    // Faixa direita (grip)
    c.fillRect(lcdX + lcdW - 2, lcdY - 2, bx + bodyW - (lcdX + lcdW) + 2, lcdH + 4);
    S.roundRect(c, bx, by, bodyW, bodyH, 24);
    c.stroke();

    // Borda metálica do LCD
    c.strokeStyle = "#71717a";
    c.lineWidth = 3;
    S.roundRect(c, lcdX - 3, lcdY - 3, lcdW + 6, lcdH + 6, 10);
    c.stroke();

    // Detalhes da barra superior
    c.fillStyle = "#e4e4e7";
    c.fillRect(bx + bezel + 4, by + 11, 18, 12);
    c.fillStyle = "#09090b";
    c.fillRect(bx + bezel + 22, by + 11, 18, 12);

    // Painel direito (seletor + botões + grip)
    const rx = lcdX + lcdW + 14;
    const rCenterX = bx + bodyW - rightPanelW * 0.52;

    c.fillStyle = "#27272a";
    S.roundRect(c, rx, by + 16, rightPanelW - 24, 46, 10);
    c.fill();
    c.fillStyle = "#22c55e";
    c.beginPath();
    c.arc(rx + 14, by + 50, 4.5, 0, Math.PI * 2);
    c.fill();

    const dialR = Math.min(34, rightPanelW * 0.34);
    const dialY = by + bodyH * 0.56;
    c.strokeStyle = "#a1a1aa";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(rCenterX, dialY, dialR, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = "#18181b";
    c.beginPath();
    c.arc(rCenterX, dialY, dialR * 0.58, 0, Math.PI * 2);
    c.fill();

    const btnR = Math.max(7, dialR * 0.24);
    [
      [rCenterX - dialR * 0.72, dialY - dialR * 1.35],
      [rCenterX + dialR * 0.72, dialY - dialR * 1.35],
      [rCenterX - dialR * 0.72, dialY + dialR * 1.35],
      [rCenterX + dialR * 0.72, dialY + dialR * 1.35]
    ].forEach(([px, py]) => {
      c.fillStyle = "#e4e4e7";
      c.beginPath();
      c.arc(px, py, btnR, 0, Math.PI * 2);
      c.fill();
    });

    c.restore();
  }

  function render() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    const dpr = window.devicePixelRatio || 1;
    const viewW = Math.max(1, cw / dpr);
    const viewH = Math.max(1, ch / dpr);

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    let sx = 0;
    let sy = 0;
    if (PF.cameraShake > 0) {
      sx = (Math.random() * 2 - 1) * PF.cameraShake;
      sy = (Math.random() * 2 - 1) * PF.cameraShake;
    }

    ctx.scale(dpr, dpr);
    ctx.translate(sx, sy);

    if (PF.mode === "cutscene") {
      drawOrlaBackground(ctx, viewW, viewH);

      const isPortrait = viewH > viewW;
      const baseY = viewH * 0.75;
      const mazinX = isPortrait ? viewW * 0.14 : viewW * 0.2;
      const groupCenterX = isPortrait ? viewW * 0.65 : viewW * 0.66;
      const charScale = isPortrait ? Math.min(0.64, viewW / 560) : Math.min(1.05, viewW / 1280);
      const spacing = isPortrait ? 50 : 96;

      ctx.save();
      ctx.translate(mazinX, baseY);
      ctx.scale(charScale, charScale);
      drawMazinWhiteShirt(ctx, 0, 0, true, true);
      ctx.restore();

      ctx.save();
      ctx.translate(groupCenterX, baseY);
      ctx.scale(charScale, charScale);
      drawFriendsGroup(ctx, 0, 0, spacing, true, true);
      ctx.restore();

      drawResponsiveBubble(ctx, groupCenterX, baseY - 125 * charScale, CONFIG.bubbleLines, viewW);
    } else if (PF.mode === "camera") {
      drawOrlaBackground(ctx, viewW, viewH);
      drawDetailedCodeCamera(ctx, viewW, viewH);
    } else {
      drawOrlaBackground(ctx, viewW, viewH);
    }

    if (PF.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${PF.flashAlpha})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.restore();
  }

  window.GamePhaseFinal = {
    start,
    update,
    render,
    hideHud,
    takePhoto
  };
})();