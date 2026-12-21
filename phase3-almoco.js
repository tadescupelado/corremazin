(() => {
  const S = window.GameShared;
  const { state, ctx, sceneCanvas, BASE_W, BASE_H, MAX_LIVES, modalBackdrop, modalBox } = S;

  const CHAIR_SLOTS_X = [430, 623, 817, 1010];

  const FAMILY_MEMBERS = {
    mazin: {
      id: "mazin",
      label: "Mazin",
      shirt: "#1e3a8a",
      sleeve: "#60a5fa",
      shoe: "#f8fafc",
      pattern: "stripes",
      skin: "#e5b89b",
      hair: "#1c1917",
      glasses: true
    },
    pai: {
      id: "pai",
      label: "mazinpai",
      shirt: "#15803d",
      sleeve: "#166534",
      shoe: "#3f2e21",
      pattern: "collar",
      skin: "#d8a07c",
      hair: "#52525b",
      glasses: true
    },
    mae: {
      id: "mae",
      label: "mazinmãe",
      shirt: "#db2777",
      sleeve: "#f472b6",
      shoe: "#be185d",
      pattern: "floral",
      skin: "#e5b89b",
      hair: "#5c2d16",
      glasses: false
    },
    irma: {
      id: "irma",
      label: "mazinirmã",
      shirt: "#eab308",
      sleeve: "#facc15",
      shoe: "#0284c7",
      pattern: "dots",
      skin: "#f3c6a5",
      hair: "#3b1d0e",
      glasses: false
    }
  };

  function getPortraitScale(cw, ch, portraitFactor = 0.92) {
    const isPortrait = ch > cw;
    const fitW = cw / BASE_W;
    const fitH = ch / BASE_H;
    return isPortrait
      ? Math.max(fitW * portraitFactor, Math.min(fitH * 0.62, fitW * 1.12))
      : Math.max(fitW, fitH);
  }

  function isQuintasScene() {
    return (
      state.sceneMode === "p2_scene1" ||
      state.sceneMode === "p2_scene2" ||
      state.sceneMode === "p2_scene3" ||
      state.sceneMode === "p2_game" ||
      state.sceneMode === "phase2_chairs"
    );
  }

  function syncQuintasHud() {
    const isCutscene =
      state.sceneMode === "p2_scene1" ||
      state.sceneMode === "p2_scene2" ||
      state.sceneMode === "p2_scene3";

    S.heartsHud.classList.toggle("hidden-hud", isCutscene);
    S.gaugeContainer.classList.remove("visible-gauge");

    if (state.sceneMode === "p2_game") {
      S.cornerCaption.textContent = "faça com que a família de mazin não seja atingida";
      S.cornerCaption.classList.add("phase2-pos");
      S.cornerCaption.classList.add("show");
    } else {
      S.cornerCaption.classList.remove("show");
    }
  }

  function start() {
    if (window.GamePhase2Office && window.GamePhase2Office.hideHud) {
      window.GamePhase2Office.hideHud();
    }
    S.ensureAudio();
    modalBackdrop.classList.remove("active");
    state.sceneMode = "p2_scene1";
    state.p2SceneTimer = 0;
    S.setCtaButton(false);
    syncQuintasHud();
    S.showBanner("Chegando no Quintas...", 1600);
  }

  function advanceCutscene() {
    S.ensureAudio();
    if (state.sceneMode === "p2_scene1") {
      state.sceneMode = "p2_scene2";
      state.p2SceneTimer = 0;
      S.setCtaButton(false);
      syncQuintasHud();
    } else if (state.sceneMode === "p2_scene2") {
      state.sceneMode = "p2_scene3";
      state.p2SceneTimer = 0;
      S.setCtaButton(false);
      syncQuintasHud();
    } else if (state.sceneMode === "p2_scene3") {
      startGameplay();
    }
  }

  function startGameplay() {
    state.sceneMode = "p2_game";
    state.p2Attempt = 0;
    state.particles = [];
    S.renderHearts();
    setupRound();
    syncQuintasHud();
  }

  function setupRound() {
    state.p2Attempt += 1;
    state.p2Stage = "front_intro";
    state.p2StageTimer = 2.2;
    state.p2PieProgress = 0;
    state.p2HitChairIdx = -1;
    state.p2HitOccupantId = null;
    state.p2HitSuccess = false;
    state.p2SelectedChairIdx = 1;
    S.setCtaButton(false);

    const initialOrder = ["pai", "mazin", "mae", "irma"];
    state.p2Chairs = initialOrder.map((occ, idx) => ({
      slot: idx,
      x: CHAIR_SLOTS_X[idx],
      fromX: CHAIR_SLOTS_X[idx],
      toX: CHAIR_SLOTS_X[idx],
      occupant: occ,
      hintVisible: false
    }));

    S.showBanner("Observe bem a roupa de cada um antes da câmera virar!", 2100);
  }

  function beginChairShuffle() {
    state.p2Stage = "shuffling";
    state.p2ShuffleSwapsLeft = 5 + Math.min(3, state.p2Attempt);
    state.p2ShuffleStepProgress = 0;
    triggerNextSwap();
  }

  function triggerNextSwap() {
    const i = Math.floor(Math.random() * 4);
    let j = Math.floor(Math.random() * 3);
    if (j >= i) j += 1;

    for (let k = 0; k < 4; k++) {
      state.p2Chairs[k].fromX = state.p2Chairs[k].x;
      state.p2Chairs[k].toX = state.p2Chairs[k].x;
    }
    state.p2Chairs[i].toX = CHAIR_SLOTS_X[j];
    state.p2Chairs[j].toX = CHAIR_SLOTS_X[i];

    const tempSlot = state.p2Chairs[i].slot;
    state.p2Chairs[i].slot = state.p2Chairs[j].slot;
    state.p2Chairs[j].slot = tempSlot;

    S.playSound("whoosh");
  }

  function finishChairShuffle() {
    state.p2Chairs.sort((a, b) => a.slot - b.slot);
    state.p2Chairs.forEach((c, idx) => {
      c.slot = idx;
      c.x = CHAIR_SLOTS_X[idx];
      c.fromX = CHAIR_SLOTS_X[idx];
      c.toX = CHAIR_SLOTS_X[idx];
      c.hintVisible = false;
    });

    if (state.p2Attempt >= 2) {
      const nonMazinIndices = state.p2Chairs
        .map((c, idx) => (c.occupant !== "mazin" ? idx : -1))
        .filter((idx) => idx !== -1);
      const hintCount = Math.min(nonMazinIndices.length, state.p2Attempt - 1);
      const shuffledNonMazin = [...nonMazinIndices].sort(() => Math.random() - 0.5);
      for (let h = 0; h < hintCount; h++) {
        state.p2Chairs[shuffledNonMazin[h]].hintVisible = true;
      }
    }

    state.p2Stage = "selecting";
    state.p2SelectedChairIdx = 1;
    S.setCtaButton(true, "Escolher esta cadeira ➡️", true);
    S.showBanner(
      state.p2Attempt >= 2
        ? "Dica: detalhes de roupas acumulando nas cadeiras!"
        : "Onde está o Mazin? Escolha uma cadeira!",
      2400
    );
  }

  function confirmChoice() {
    if (state.sceneMode !== "p2_game" || state.p2Stage !== "selecting") return;
    S.ensureAudio();
    S.setCtaButton(false);

    const chosenIdx = state.p2SelectedChairIdx;

    if (state.p2Attempt === 1) {
      const maeIdx = state.p2Chairs.findIndex((c) => c.occupant === "mae");
      if (maeIdx !== -1 && maeIdx !== chosenIdx) {
        const tempOcc = state.p2Chairs[chosenIdx].occupant;
        state.p2Chairs[chosenIdx].occupant = "mae";
        state.p2Chairs[maeIdx].occupant = tempOcc;
      }
    }

    const hitOccupant = state.p2Chairs[chosenIdx].occupant;
    state.p2HitChairIdx = chosenIdx;
    state.p2HitOccupantId = hitOccupant;
    state.p2HitSuccess = hitOccupant === "mazin";
    state.p2Stage = "throwing";
    state.p2PieProgress = 0;
  }

  function spawnPieSplatter(x, y) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 165;
      state.particles.push({
        kind: "cream",
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        radius: 5 + Math.random() * 9,
        alpha: 1,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.4,
        color: Math.random() > 0.35 ? "#fffbeb" : "#fde68a"
      });
    }
  }

  function openFailModal() {
    const isOutOfLives = state.lives <= 0;
    const targetMember = FAMILY_MEMBERS[state.p2HitOccupantId] || FAMILY_MEMBERS.mae;
    const targetLabel = targetMember.label;

    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="tweet-top-tag">${isOutOfLives ? "Sem corações • Fim do almoço" : "Confusão no Dia das Mães"}</div>
      <div class="modal-title">Deu tudo errado! Você acertou ${targetLabel}!</div>
      <div class="modal-desc">
        ${isOutOfLives
          ? `A torta voou direto no rosto de ${targetLabel} e acabaram suas vidas.`
          : `A torta voou direto no rosto de ${targetLabel}! Repare bem nas roupas quando as cadeiras embaralharem.`}
      </div>
      <button type="button" class="primary-btn btn-red" id="p2-retry-btn">
        ${isOutOfLives ? "Recomeçar jogo com 5 corações" : "Tentar de novo"}
      </button>
    `;

    document.getElementById("p2-retry-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      modalBackdrop.classList.remove("active");
      if (isOutOfLives) {
        if (window.GameMain && window.GameMain.resetEntireTest) {
          window.GameMain.resetEntireTest();
        } else {
          state.lives = MAX_LIVES;
          start();
        }
      } else {
        setupRound();
      }
    });
  }

  function openWinModal() {
    modalBackdrop.classList.add("active");
    modalBox.className = "modal-card dark-card";
    modalBox.innerHTML = `
      <div class="success-badge">Almoço Concluído</div>
      <div class="modal-title">Boa! A família escapou ilesa!</div>
      <div class="modal-desc">
        A torta acertou em cheio o Mazin, salvando mazinpai, mazinmãe e mazinirmã da confusão do Dia das Mães.
      </div>
      <button type="button" class="primary-btn btn-green" id="p2-finish-btn">
        Continuar ➡️
      </button>
    `;

    document.getElementById("p2-finish-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      modalBackdrop.classList.remove("active");
      if (window.GameMain && window.GameMain.enterPhase4Desfile) {
        window.GameMain.enterPhase4Desfile();
      }
    });
  }

  function onCtaClick() {
    if (
      state.sceneMode === "p2_scene1" ||
      state.sceneMode === "p2_scene2" ||
      state.sceneMode === "p2_scene3"
    ) {
      advanceCutscene();
    } else if (state.sceneMode === "p2_game" && state.p2Stage === "selecting") {
      confirmChoice();
    }
  }

  function handleAction(code) {
    if (modalBackdrop.classList.contains("active")) return;

    if (
      (state.sceneMode === "p2_scene1" ||
        state.sceneMode === "p2_scene2" ||
        state.sceneMode === "p2_scene3") &&
      state.ctaVisible
    ) {
      if (!code || code === "Space" || code === "Enter") {
        advanceCutscene();
      }
      return;
    }

    if (state.sceneMode === "p2_game" && state.p2Stage === "selecting") {
      if (code === "ArrowLeft" || code === "KeyA") {
        state.p2SelectedChairIdx = (state.p2SelectedChairIdx + 3) % 4;
      } else if (code === "ArrowRight" || code === "KeyD") {
        state.p2SelectedChairIdx = (state.p2SelectedChairIdx + 1) % 4;
      } else if (code === "Space" || !code) {
        confirmChoice();
      }
    }
  }

  function update(dt) {
    if (!isQuintasScene()) return;
    if (state.sceneMode === "phase2_chairs") {
      start();
      return;
    }

    syncQuintasHud();

    if (
      state.sceneMode === "p2_scene1" ||
      state.sceneMode === "p2_scene2" ||
      state.sceneMode === "p2_scene3"
    ) {
      state.p2SceneTimer += dt;
      if (state.p2SceneTimer >= 2.0 && !state.ctaVisible) {
        if (state.sceneMode === "p2_scene3") {
          S.setCtaButton(true, "Houve uma confusão no almoço.<br>Continuar ➡️", false);
        } else {
          S.setCtaButton(true, "Continuar ➡️", true);
        }
      }
      return;
    }

    state.trainClock += dt;

    if (state.p2Stage === "front_intro") {
      state.p2StageTimer -= dt;
      if (state.p2StageTimer <= 0) beginChairShuffle();
    } else if (state.p2Stage === "shuffling") {
      const swapSpeed = 3.2 + state.p2Attempt * 0.55;
      state.p2ShuffleStepProgress += dt * swapSpeed;
      const t = Math.min(1, state.p2ShuffleStepProgress);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      for (const ch of state.p2Chairs) {
        ch.x = ch.fromX + (ch.toX - ch.fromX) * ease;
      }

      if (t >= 1) {
        state.p2ShuffleSwapsLeft -= 1;
        if (state.p2ShuffleSwapsLeft > 0) {
          state.p2ShuffleStepProgress = 0;
          triggerNextSwap();
        } else {
          finishChairShuffle();
        }
      }
    } else if (state.p2Stage === "throwing") {
      state.p2PieProgress = Math.min(1, state.p2PieProgress + dt * 2.4);
      if (state.p2PieProgress >= 1) {
        const hitChair = state.p2Chairs[state.p2HitChairIdx];
        S.playSound("splat");
        spawnPieSplatter(hitChair.x, 340);
        state.p2Stage = "revealed";
        state.p2StageTimer = 1.05;

        if (!state.p2HitSuccess) {
          const prevLives = state.lives;
          state.lives = Math.max(0, state.lives - 1);
          S.renderHearts(prevLives > 0 ? state.lives : -1);
          const hitName = (FAMILY_MEMBERS[state.p2HitOccupantId] || FAMILY_MEMBERS.mae).label;
          S.showBanner(`💥 Tortada na cara de ${hitName}!`, 1600);
        } else {
          S.showBanner("🎯 Acertou o Mazin! Família salva!", 1600);
        }
      }
    } else if (state.p2Stage === "revealed") {
      state.p2StageTimer -= dt;
      if (state.p2StageTimer <= 0) {
        state.p2Stage = "modal_wait";
        if (state.p2HitSuccess) openWinModal();
        else openFailModal();
      }
    }
  }

  function drawScene1Quintas() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const baseScale = getPortraitScale(cw, ch, 0.92);
    const focusTargetX = BASE_W * 0.5;
    const baseOffsetX = cw * 0.5 - focusTargetX * baseScale;
    const baseOffsetY = (ch - BASE_H * baseScale) * 0.5;

    const gentleZoom = 1.01 + Math.sin(state.p2SceneTimer * 0.6) * 0.012;
    const driftX = Math.sin(state.p2SceneTimer * 0.4) * 8;

    ctx.translate(cw * 0.5, ch * 0.5);
    ctx.scale(gentleZoom, gentleZoom);
    ctx.translate(-cw * 0.5, -ch * 0.5);

    ctx.translate(baseOffsetX + driftX, baseOffsetY);
    ctx.scale(baseScale, baseScale);

    const extLeft = -360;
    const extWidth = BASE_W + 720;
    const extRight = extLeft + extWidth;

    const sky = ctx.createLinearGradient(0, -100, 0, 320);
    sky.addColorStop(0, "#bae6fd");
    sky.addColorStop(1, "#e2e8f0");
    ctx.fillStyle = sky;
    ctx.fillRect(extLeft, -260, extWidth, 640);

    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(260, -90, 210, 440);
    ctx.fillStyle = "#475569";
    ctx.fillRect(470, -90, 80, 440);
    for (let wy = 20; wy <= 250; wy += 62) {
      for (let wx = 290; wx <= 420; wx += 65) {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(wx, wy, 36, 32);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 36, 32);
      }
    }

    ctx.fillStyle = "#e7e5e4";
    ctx.fillRect(580, -110, 330, 450);
    ctx.fillStyle = "#b08968";
    ctx.fillRect(670, -110, 150, 450);
    for (let vy = 10; vy <= 260; vy += 68) {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(682, vy, 126, 22);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.strokeRect(682, vy, 126, 22);
    }

    ctx.fillStyle = "#f5f0e6";
    ctx.fillRect(1020, -100, 340, 450);
    for (let wy = 25; wy <= 245; wy += 64) {
      for (let wx = 1055; wx <= 1255; wx += 95) {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(wx, wy, 44, 30);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 44, 30);
      }
    }

    ctx.fillStyle = "#15803d";
    for (let gx = 280; gx <= 1260; gx += 75) {
      ctx.beginPath();
      ctx.arc(gx, 320 + ((gx * 13) % 24), 48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#166534";
    for (let gx = 310; gx <= 1220; gx += 95) {
      ctx.beginPath();
      ctx.arc(gx, 338, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    const totX = 635;
    const totY = 232;
    ctx.fillStyle = "#52525b";
    ctx.fillRect(totX + 12, totY + 75, 10, 55);
    ctx.fillRect(totX + 148, totY + 75, 10, 55);
    ctx.fillStyle = "#94a3b8";
    S.roundRect(ctx, totX, totY, 170, 82, 5);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ["#3b82f6", "#eab308", "#22c55e", "#f97316"].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(totX + 46 + i * 20, totY + 11, 16, 15);
    });

    ctx.fillStyle = "#1e293b";
    ctx.font = "800 31px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Quintas", totX + 85, totY + 55);
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillText("137", totX + 85, totY + 72);
    ctx.textAlign = "left";

    const wallTopY = 392;
    const wallH = 88;
    const fenceTopY = 328;
    const gateLeft = 148;
    const gateW = 114;
    const gateRight = gateLeft + gateW;

    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(gateLeft, fenceTopY + 12, gateW, wallTopY + wallH - (fenceTopY + 12));

    const wallGrad = ctx.createLinearGradient(0, wallTopY, 0, wallTopY + wallH);
    wallGrad.addColorStop(0, "#ede6d6");
    wallGrad.addColorStop(1, "#dfd6c3");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(extLeft, wallTopY, gateLeft - extLeft, wallH);
    ctx.fillRect(gateRight, wallTopY, extRight - gateRight, wallH);

    ctx.fillStyle = "#334155";
    ctx.fillRect(extLeft, fenceTopY, gateLeft - extLeft, 6);
    ctx.fillRect(gateRight, fenceTopY, extRight - gateRight, 6);
    ctx.fillRect(extLeft, wallTopY - 8, gateLeft - extLeft, 6);
    ctx.fillRect(gateRight, wallTopY - 8, extRight - gateRight, 6);

    for (let fx = extLeft; fx < gateLeft; fx += 18) ctx.fillRect(fx, fenceTopY, 4, wallTopY - fenceTopY);
    for (let fx = gateRight; fx < extRight; fx += 18) ctx.fillRect(fx, fenceTopY, 4, wallTopY - fenceTopY);

    ctx.fillStyle = "#78716c";
    S.roundRect(ctx, gateLeft - 12, fenceTopY - 14, 14, wallTopY + wallH - (fenceTopY - 14), 3);
    ctx.fill();
    S.roundRect(ctx, gateRight - 2, fenceTopY - 14, 14, wallTopY + wallH - (fenceTopY - 14), 3);
    ctx.fill();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 3;
    ctx.strokeRect(gateLeft + 2, fenceTopY + 8, gateW * 0.44, wallTopY - fenceTopY - 12);
    ctx.strokeRect(gateRight - gateW * 0.44 - 2, fenceTopY + 8, gateW * 0.44, wallTopY - fenceTopY - 12);

    ctx.fillStyle = "#c2410c";
    S.roundRect(ctx, gateRight + 16, wallTopY + 46, 28, 34, 4);
    ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(gateRight + 30, wallTopY + 38, 16, 0, Math.PI * 2);
    ctx.fill();

    const sidewalkY = 480;
    ctx.fillStyle = "#b8b2a8";
    ctx.fillRect(extLeft, sidewalkY, extWidth, 340);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(gateLeft, sidewalkY, gateW, 155);

    ctx.strokeStyle = "rgba(71, 85, 105, 0.25)";
    ctx.lineWidth = 1.5;
    for (let sy = sidewalkY + 24; sy < sidewalkY + 150; sy += 24) {
      ctx.beginPath();
      ctx.moveTo(extLeft, sy);
      ctx.lineTo(extRight, sy);
      ctx.stroke();
    }
    for (let sx = extLeft; sx < extRight; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, sidewalkY);
      ctx.lineTo(sx, sidewalkY + 155);
      ctx.stroke();
    }

    ctx.fillStyle = "#78553a";
    ctx.fillRect(435, 545, 125, 62);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.strokeRect(435, 545, 125, 62);

    ctx.fillStyle = "#5c4033";
    ctx.fillRect(492, 60, 16, 515);
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(495, 55, 145, 0, Math.PI * 2);
    ctx.arc(410, 85, 95, 0, Math.PI * 2);
    ctx.arc(585, 78, 105, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#475569";
    ctx.fillRect(1095, 548, 6, 48);
    ctx.fillStyle = "#1e293b";
    S.roundRect(ctx, 1078, 520, 40, 32, 5);
    ctx.fill();

    ctx.fillStyle = "#d6d3d1";
    ctx.fillRect(extLeft, 635, extWidth, 16);
    ctx.fillStyle = "#334155";
    ctx.fillRect(extLeft, 651, extWidth, 320);

    const mazinX = 655;
    const mazinY = 532;
    const girlX = 795;
    const girlY = 534;

    drawDetailedStationMazin(ctx, mazinX, mazinY, state.p2SceneTimer, {
      expression: "smile",
      showTag: true
    });
    drawGirlfriendCharacter(ctx, girlX, girlY, state.p2SceneTimer, { expression: "smile" });

    S.drawSpeechBubble(ctx, girlX + 18, girlY - 156, ["tudo certo no vagão?"]);
    S.drawSpeechBubble(ctx, mazinX - 28, mazinY - 114, ["tudo sim. está com fome?"]);
    S.drawSpeechBubble(ctx, girlX + 115, girlY - 58, [
      "estou sim. obrigada por me convidar",
      "para o almoço de dia das mães"
    ]);

    ctx.restore();
  }

  function drawScene2DiningIntro() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const baseScale = getPortraitScale(cw, ch, 0.92);
    const baseOffsetX = cw * 0.5 - BASE_W * 0.5 * baseScale;
    const baseOffsetY = (ch - BASE_H * baseScale) * 0.5;

    const gentleZoom = 1.015 + Math.sin(state.p2SceneTimer * 0.7) * 0.014;
    const driftX = Math.cos(state.p2SceneTimer * 0.5) * 6;

    ctx.translate(cw * 0.5, ch * 0.5);
    ctx.scale(gentleZoom, gentleZoom);
    ctx.translate(-cw * 0.5, -ch * 0.5);

    ctx.translate(baseOffsetX + driftX, baseOffsetY);
    ctx.scale(baseScale, baseScale);

    const extLeft = -360;
    const extWidth = BASE_W + 720;

    const wallGrad = ctx.createLinearGradient(0, 0, 0, 500);
    wallGrad.addColorStop(0, "#fef3c7");
    wallGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(extLeft, -260, extWidth, 780);

    ctx.fillStyle = "#78350f";
    ctx.fillRect(extLeft, 488, extWidth, 14);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(extLeft, 502, extWidth, 460);

    drawDetailedWindowWithStaticBuilding(ctx, 255, 86, 215, 175);
    drawDetailedMothersDayFrame(ctx, 845, 92, 235, 145);
    drawDiningCornerTable(ctx, 90, 445);
    drawKitchenCornerAppliances(ctx, 1125, 215);

    const mazinX = 485;
    const mazinY = 442;
    const girlX = 595;
    const girlY = 444;

    drawDetailedStationMazin(ctx, mazinX, mazinY, state.p2SceneTimer, {
      expression: "smile",
      showTag: true
    });
    drawGirlfriendCharacter(ctx, girlX, girlY, state.p2SceneTimer, {
      expression: "smile",
      waving: true
    });

    drawFamilyStandingPerson(ctx, 795, 440, FAMILY_MEMBERS.pai, state.p2SceneTimer, true, true);
    drawFamilyStandingPerson(ctx, 905, 442, FAMILY_MEMBERS.mae, state.p2SceneTimer, true, false);
    drawFamilyStandingPerson(ctx, 1015, 444, FAMILY_MEMBERS.irma, state.p2SceneTimer, true, false);

    S.drawSpeechBubble(ctx, mazinX + 25, mazinY - 118, ["estes são mazinpai, mazinmãe e mazinirmã"]);
    S.drawSpeechBubble(ctx, 905, 324, ["bem-vinda!"]);

    ctx.restore();
  }

  function drawScene3Shock() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const baseScale = getPortraitScale(cw, ch, 0.92);
    const baseOffsetX = cw * 0.5 - BASE_W * 0.5 * baseScale;
    const baseOffsetY = (ch - BASE_H * baseScale) * 0.5;

    const zoomProgress = Math.min(1, state.p2SceneTimer / 0.35);
    const easedZoom = 1 + (1.35 - 1) * (1 - Math.pow(1 - zoomProgress, 3));
    const shakeX = zoomProgress >= 0.6 ? Math.sin(state.p2SceneTimer * 46) * 3 : 0;

    const mazinWorldX = 720;
    const mazinFocusY = 398 + zoomProgress * 22;
    const screenPivotX = baseOffsetX + mazinWorldX * baseScale;
    const screenPivotY = baseOffsetY + mazinFocusY * baseScale;

    ctx.translate(screenPivotX, screenPivotY);
    ctx.scale(easedZoom, easedZoom);
    ctx.translate(-screenPivotX, -screenPivotY);

    ctx.translate(baseOffsetX + shakeX, baseOffsetY);
    ctx.scale(baseScale, baseScale);

    const extLeft = -360;
    const extWidth = BASE_W + 720;

    const bg = ctx.createRadialGradient(720, 380, 60, 720, 380, 560);
    bg.addColorStop(0, "#fef08a");
    bg.addColorStop(0.55, "#fca5a5");
    bg.addColorStop(1, "#7f1d1d");
    ctx.fillStyle = bg;
    ctx.fillRect(extLeft, -260, extWidth, 1180);

    drawKitchenCornerAppliances(ctx, 1080, 200, 0.25);
    drawDiningCornerTable(ctx, 140, 440);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(720 + Math.cos(a) * 125, 385 + Math.sin(a) * 125);
      ctx.lineTo(720 + Math.cos(a) * 520, 385 + Math.sin(a) * 520);
      ctx.stroke();
    }

    drawDetailedStationMazin(ctx, 720, 445, state.p2SceneTimer, {
      expression: "shocked",
      showTag: false,
      desperateArms: true
    });

    S.drawSpeechBubble(ctx, 720, 260, ["NÃOOO..."]);

    ctx.restore();
  }

  function drawGameplay() {
    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    const baseScale = getPortraitScale(cw, ch, 0.92);
    const baseOffsetX = cw * 0.5 - BASE_W * 0.5 * baseScale;
    const baseOffsetY = (ch - BASE_H * baseScale) * 0.5;

    ctx.translate(baseOffsetX, baseOffsetY);
    ctx.scale(baseScale, baseScale);

    const extLeft = -360;
    const extWidth = BASE_W + 720;

    const wallGrad = ctx.createLinearGradient(0, 0, 0, 450);
    wallGrad.addColorStop(0, "#fef3c7");
    wallGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(extLeft, -260, extWidth, 720);

    drawKitchenCornerAppliances(ctx, 1145, 175, 0.78);
    drawKitchenCounterDecor(ctx, 115, 175, 0.75);

    ctx.fillStyle = "#92400e";
    ctx.fillRect(extLeft, 450, extWidth, 540);

    const showFront = state.p2Stage === "front_intro";

    if (showFront) {
      const tableY = 395;
      for (const chair of state.p2Chairs) {
        drawFrontSeatedMember(ctx, chair.x, tableY - 22, FAMILY_MEMBERS[chair.occupant]);
      }

      ctx.fillStyle = "#78350f";
      S.roundRect(ctx, 310, tableY, 820, 145, 16);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      S.roundRect(ctx, 326, tableY + 8, 788, 118, 12);
      ctx.fill();

      for (const px of CHAIR_SLOTS_X) {
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.ellipse(px, tableY + 42, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f97316";
      S.roundRect(ctx, 665, tableY + 62, 110, 34, 12);
      ctx.fill();
    } else {
      const girlX = 720;
      const girlY = 235;
      drawGirlfriendCharacter(ctx, girlX, girlY, state.trainClock, {
        expression: "angry",
        holdingPie: true,
        pieThrown: state.p2Stage === "throwing" || state.p2Stage === "revealed",
        scale: 1.05
      });

      const tableY = 278;
      ctx.fillStyle = "#78350f";
      S.roundRect(ctx, 300, tableY, 840, 165, 18);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      S.roundRect(ctx, 318, tableY + 10, 804, 134, 14);
      ctx.fill();

      ctx.fillStyle = "#fb923c";
      S.roundRect(ctx, 650, tableY + 48, 140, 42, 14);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(520, tableY + 72, 42, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(920, tableY + 72, 42, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      state.p2Chairs.forEach((chair, idx) => {
        const isSelected = state.p2Stage === "selecting" && state.p2SelectedChairIdx === idx;
        const isRevealed = state.p2Stage === "revealed" && state.p2HitChairIdx === idx;
        drawBackChairWithMystery(
          ctx,
          chair.x,
          468,
          FAMILY_MEMBERS[chair.occupant],
          isSelected,
          chair.hintVisible,
          isRevealed,
          state.p2HitSuccess
        );
      });

      if (state.p2Stage === "throwing" && state.p2HitChairIdx >= 0) {
        const targetChair = state.p2Chairs[state.p2HitChairIdx];
        const t = state.p2PieProgress;
        const pieX = girlX + (targetChair.x - girlX) * t;
        const arcLift = Math.sin(t * Math.PI) * 95;
        const pieY = girlY + 8 + (365 - (girlY + 8)) * t - arcLift;
        drawPie(ctx, pieX, pieY, 1 + t * 0.35);
      }
    }

    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function draw() {
    if (state.sceneMode === "p2_scene1") drawScene1Quintas();
    else if (state.sceneMode === "p2_scene2") drawScene2DiningIntro();
    else if (state.sceneMode === "p2_scene3") drawScene3Shock();
    else if (state.sceneMode === "p2_game") drawGameplay();
  }

  function drawDetailedStationMazin(c, x, y, clock, opts = {}) {
    const { expression = "neutral", showTag = true, desperateArms = false } = opts;
    c.save();
    const breathe = Math.sin(clock * 3.2) * 1.6;
    const headY = y - 36 + breathe * 0.8;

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
    if (expression === "smile") {
      c.arc(x, headY + 7, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    } else if (expression === "shocked") {
      c.ellipse(x, headY + 10, 4.5, 6, 0, 0, Math.PI * 2);
    } else {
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
    } else {
      c.beginPath();
      c.moveTo(x - 18, y - 4 + breathe);
      c.lineTo(x - 21, y + 18 + breathe);
      c.moveTo(x + 18, y - 4 + breathe);
      c.lineTo(x + 21, y + 18 + breathe);
      c.stroke();
    }

    if (showTag) {
      c.fillStyle = "rgba(15, 23, 42, 0.92)";
      S.roundRect(c, x - 30, headY - 45, 60, 19, 6);
      c.fill();
      c.fillStyle = "#f8fafc";
      c.font = "800 10.5px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("MAZIN", x, headY - 32);
      c.textAlign = "left";
    }
    c.restore();
  }

  function drawGirlfriendCharacter(c, x, y, clock, options = {}) {
    const { expression = "smile", waving = false, holdingPie = false, pieThrown = false, scale = 1 } = options;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const breathe = Math.sin(clock * 3.4) * 1.4;
    const headY = -35 + breathe * 0.8;

    c.fillStyle = "rgba(15, 23, 42, 0.28)";
    c.beginPath();
    c.ellipse(0, 56, 24, 7.5, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#2b1608";
    S.roundRect(c, -18, headY - 2, 36, 42, 12);
    c.fill();

    c.fillStyle = "#1e293b";
    S.roundRect(c, -12, 16, 9, 34, 4);
    c.fill();
    S.roundRect(c, 3, 16, 9, 34, 4);
    c.fill();

    c.fillStyle = "#f8fafc";
    S.roundRect(c, -14, 47, 12, 8, 4);
    c.fill();
    S.roundRect(c, 2, 47, 12, 8, 4);
    c.fill();

    c.fillStyle = "#7e22ce";
    S.roundRect(c, -16, -16 + breathe, 32, 34, 8);
    c.fill();

    c.fillStyle = "#f3c6a5";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, headY, 17, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = "#2b1608";
    c.beginPath();
    c.arc(0, headY - 2, 17.4, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();

    c.strokeStyle = "#1c1917";
    c.lineWidth = 2.1;
    c.beginPath();
    if (expression === "angry") {
      c.moveTo(-10, headY - 6);
      c.lineTo(-3, headY - 3);
      c.moveTo(10, headY - 6);
      c.lineTo(3, headY - 3);
    } else {
      c.moveTo(-10, headY - 5);
      c.lineTo(-4, headY - 6);
      c.moveTo(4, headY - 6);
      c.lineTo(10, headY - 5);
    }
    c.stroke();

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-6, headY, 2.2, 0, Math.PI * 2);
    c.arc(6, headY, 2.2, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2;
    c.beginPath();
    if (expression === "angry") {
      c.moveTo(-5, headY + 9);
      c.quadraticCurveTo(0, headY + 6, 5, headY + 9);
    } else {
      c.arc(0, headY + 6, 4.8, 0.1 * Math.PI, 0.9 * Math.PI);
    }
    c.stroke();

    c.strokeStyle = "#f3c6a5";
    c.lineWidth = 6;
    c.lineCap = "round";
    if (holdingPie) {
      const armWobble = Math.sin(clock * 7.5) * 3.5;
      c.beginPath();
      c.moveTo(-16, -4 + breathe);
      c.lineTo(-22, 8 + armWobble);
      c.moveTo(16, -4 + breathe);
      c.lineTo(22, 8 + armWobble);
      c.stroke();
      if (!pieThrown) drawPie(c, 0, 8 + armWobble, 1);
    } else if (waving) {
      const waveAngle = Math.sin(clock * 8) * 0.35;
      c.beginPath();
      c.moveTo(-16, -4 + breathe);
      c.lineTo(-19, 16 + breathe);
      c.moveTo(16, -4 + breathe);
      c.lineTo(25 + Math.sin(waveAngle) * 6, -22);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(-16, -4 + breathe);
      c.lineTo(-19, 16 + breathe);
      c.moveTo(16, -4 + breathe);
      c.lineTo(19, 16 + breathe);
      c.stroke();
    }
    c.restore();
  }

  function drawPie(c, x, y, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "#cbd5e1";
    c.strokeStyle = "#475569";
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(0, 4, 24, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#fffbeb";
    c.beginPath();
    c.ellipse(0, 0, 20, 8, 0, Math.PI, 0);
    c.fill();
    c.beginPath();
    c.arc(-7, -3, 7, 0, Math.PI * 2);
    c.arc(6, -3, 7, 0, Math.PI * 2);
    c.arc(0, -6, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#dc2626";
    c.beginPath();
    c.arc(0, -13, 3.2, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawDetailedWindowWithStaticBuilding(c, x, y, w, h) {
    c.save();
    c.beginPath();
    S.roundRect(c, x, y, w, h, 8);
    c.clip();
    const sky = c.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, "#7dd3fc");
    sky.addColorStop(1, "#e0f2fe");
    c.fillStyle = sky;
    c.fillRect(x, y, w, h);
    c.fillStyle = "#94a3b8";
    c.fillRect(x + 24, y + 36, 78, h - 36);
    c.fillStyle = "#64748b";
    c.fillRect(x + 112, y + 54, 72, h - 54);
    for (let wy = y + 48; wy < y + h - 14; wy += 22) {
      c.fillStyle = "#f1f5f9";
      c.fillRect(x + 34, wy, 16, 11);
      c.fillRect(x + 62, wy, 16, 11);
      c.fillRect(x + 124, wy + 12, 16, 11);
      c.fillRect(x + 152, wy + 12, 16, 11);
    }
    c.strokeStyle = "#f8fafc";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(x + w / 2, y);
    c.lineTo(x + w / 2, y + h);
    c.moveTo(x, y + h / 2);
    c.lineTo(x + w, y + h / 2);
    c.stroke();
    c.restore();
    c.strokeStyle = "#78350f";
    c.lineWidth = 6;
    S.roundRect(c, x, y, w, h, 8);
    c.stroke();
    c.fillStyle = "#92400e";
    S.roundRect(c, x - 8, y + h, w + 16, 12, 4);
    c.fill();
  }

  function drawDetailedMothersDayFrame(c, x, y, w, h) {
    c.save();
    c.fillStyle = "#78350f";
    S.roundRect(c, x - 8, y - 8, w + 16, h + 16, 10);
    c.fill();
    c.strokeStyle = "#d97706";
    c.lineWidth = 3;
    S.roundRect(c, x - 3, y - 3, w + 6, h + 6, 7);
    c.stroke();
    c.fillStyle = "#fffbeb";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#f43f5e";
    for (const [fx, fy] of [
      [x + 22, y + 22],
      [x + w - 22, y + 22],
      [x + 22, y + h - 22],
      [x + w - 22, y + h - 22]
    ]) {
      c.beginPath();
      c.arc(fx, fy, 6, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#be123c";
    c.font = "800 20px Georgia, serif";
    c.textAlign = "center";
    c.fillText("Feliz Dia das Mães", x + w / 2, y + h / 2 + 6);
    c.textAlign = "left";
    c.restore();
  }

  function drawDiningCornerTable(c, x, y) {
    c.save();
    c.fillStyle = "#78350f";
    S.roundRect(c, x + 12, y - 26, 36, 42, 6);
    c.fill();
    S.roundRect(c, x + 132, y - 26, 36, 42, 6);
    c.fill();
    c.fillStyle = "#92400e";
    S.roundRect(c, x, y, 180, 52, 10);
    c.fill();
    c.fillStyle = "#ffffff";
    S.roundRect(c, x + 10, y + 6, 160, 34, 6);
    c.fill();
    c.fillStyle = "#cbd5e1";
    c.beginPath();
    c.ellipse(x + 52, y + 23, 14, 7, 0, 0, Math.PI * 2);
    c.ellipse(x + 128, y + 23, 14, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#451a03";
    c.fillRect(x + 14, y + 52, 10, 38);
    c.fillRect(x + 156, y + 52, 10, 38);
    c.restore();
  }

  function drawKitchenCornerAppliances(c, x, y, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    const fridgeW = 86;
    const fridgeH = 285;
    c.fillStyle = "#cbd5e1";
    c.strokeStyle = "#475569";
    c.lineWidth = 2.5;
    S.roundRect(c, x, y, fridgeW, fridgeH, 8);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(x, y + 86);
    c.lineTo(x + fridgeW, y + 86);
    c.stroke();
    c.fillStyle = "#334155";
    c.fillRect(x + 12, y + 42, 5, 28);
    c.fillRect(x + 12, y + 104, 5, 42);

    const stoveX = x + 94;
    const stoveY = y + 185;
    const stoveW = 110;
    const stoveH = 100;
    c.fillStyle = "#e2e8f0";
    S.roundRect(c, stoveX, stoveY, stoveW, stoveH, 6);
    c.fill();
    c.stroke();
    c.fillStyle = "#1e293b";
    for (const bx of [stoveX + 24, stoveX + 82]) {
      c.beginPath();
      c.arc(bx, stoveY - 4, 8, 0, Math.PI * 2);
      c.fill();
    }
    S.roundRect(c, stoveX + 16, stoveY + 24, stoveW - 32, 48, 5);
    c.stroke();
    c.restore();
  }

  function drawKitchenCounterDecor(c, x, y, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = "#d6d3d1";
    c.strokeStyle = "#57534e";
    c.lineWidth = 2;
    S.roundRect(c, x, y, 165, 68, 6);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(x + 82.5, y);
    c.lineTo(x + 82.5, y + 68);
    c.stroke();
    const benchY = y + 150;
    c.fillStyle = "#a8a29e";
    S.roundRect(c, x - 6, benchY, 177, 135, 6);
    c.fill();
    c.stroke();
    c.fillStyle = "#64748b";
    S.roundRect(c, x + 22, benchY + 14, 72, 24, 5);
    c.fill();
    c.fillStyle = "#c2410c";
    S.roundRect(c, x + 114, benchY - 22, 24, 24, 4);
    c.fill();
    c.fillStyle = "#16a34a";
    c.beginPath();
    c.arc(x + 126, benchY - 30, 14, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawClothingPattern(c, x, y, member) {
    if (member.pattern === "floral") {
      c.fillStyle = "#fbcfe8";
      for (const [dx, dy] of [[-7, -4], [7, -2], [-4, 8], [8, 9]]) {
        c.beginPath();
        c.arc(x + dx, y + dy, 3, 0, Math.PI * 2);
        c.fill();
      }
    } else if (member.pattern === "dots") {
      c.fillStyle = "#fef9c3";
      for (const [dx, dy] of [[-8, -5], [0, -2], [8, -5], [-5, 7], [5, 7]]) {
        c.beginPath();
        c.arc(x + dx, y + dy, 2.5, 0, Math.PI * 2);
        c.fill();
      }
    } else if (member.pattern === "collar") {
      c.fillStyle = "#bbf7d0";
      c.beginPath();
      c.moveTo(x - 8, y - 16);
      c.lineTo(x, y - 6);
      c.lineTo(x + 8, y - 16);
      c.closePath();
      c.fill();
    }
  }

  function drawFamilyStandingPerson(c, x, y, member, clock, smiling = true, waving = false) {
    c.save();
    const breathe = Math.sin(clock * 3 + x) * 1.3;
    const headY = y - 35 + breathe * 0.8;

    c.fillStyle = "rgba(15, 23, 42, 0.25)";
    c.beginPath();
    c.ellipse(x, y + 56, 23, 7, 0, 0, Math.PI * 2);
    c.fill();

    if (member.id === "mae" || member.id === "irma") {
      c.fillStyle = member.hair;
      S.roundRect(c, x - 17, headY - 2, 34, 42, 11);
      c.fill();
    }

    c.fillStyle = "#1e293b";
    S.roundRect(c, x - 13, y + 18, 10, 32, 4);
    c.fill();
    S.roundRect(c, x + 3, y + 18, 10, 32, 4);
    c.fill();

    c.fillStyle = member.shoe;
    S.roundRect(c, x - 15, y + 48, 13, 8, 4);
    c.fill();
    S.roundRect(c, x + 2, y + 48, 13, 8, 4);
    c.fill();

    c.strokeStyle = member.skin;
    c.lineWidth = 6.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - 16, y - 4 + breathe);
    c.lineTo(x - 23, y + 17 + breathe);
    if (waving) {
      const wave = Math.sin(clock * 7.5) * 6;
      c.moveTo(x + 16, y - 4 + breathe);
      c.lineTo(x + 28, y - 20 + wave);
    } else {
      c.moveTo(x + 16, y - 4 + breathe);
      c.lineTo(x + 23, y + 17 + breathe);
    }
    c.stroke();

    c.fillStyle = member.shirt;
    S.roundRect(c, x - 17, y - 16 + breathe, 34, 36, 8);
    c.fill();
    drawClothingPattern(c, x, y + breathe, member);

    c.fillStyle = member.skin;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(x, headY, 17, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = member.hair;
    c.beginPath();
    c.arc(x, headY - 2, 17.5, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();

    if (member.glasses) {
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.strokeRect(x - 12, headY - 4, 10, 7);
      c.strokeRect(x + 2, headY - 4, 10, 7);
    }

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(x - 6.5, headY, 2.2, 0, Math.PI * 2);
    c.arc(x + 6.5, headY, 2.2, 0, Math.PI * 2);
    c.fill();

    if (smiling) {
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, headY + 6, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
      c.stroke();
    }

    c.fillStyle = "rgba(15, 23, 42, 0.88)";
    S.roundRect(c, x - 36, headY - 40, 72, 18, 5);
    c.fill();
    c.fillStyle = "#f8fafc";
    c.font = "800 9.5px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(member.label, x, headY - 28);
    c.textAlign = "left";
    c.restore();
  }

  function drawFrontSeatedMember(c, x, y, member) {
    c.save();
    const headY = y - 44;

    c.fillStyle = "#92400e";
    S.roundRect(c, x - 44, y - 58, 88, 74, 12);
    c.fill();

    if (member.id === "mae" || member.id === "irma") {
      c.fillStyle = member.hair;
      S.roundRect(c, x - 21, headY - 2, 42, 34, 11);
      c.fill();
    }

    c.fillStyle = member.shirt;
    S.roundRect(c, x - 24, y - 22, 48, 38, 10);
    c.fill();
    drawClothingPattern(c, x, y - 4, member);

    c.fillStyle = member.skin;
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(x, headY, 19, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    c.fillStyle = member.hair;
    c.beginPath();
    c.arc(x, headY - 3, 19.5, Math.PI * 1.02, Math.PI * 1.98);
    c.fill();

    if (member.glasses) {
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.strokeRect(x - 13, headY - 4, 11, 8);
      c.strokeRect(x + 2, headY - 4, 11, 8);
    }

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(x - 7, headY, 2.3, 0, Math.PI * 2);
    c.arc(x + 7, headY, 2.3, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "rgba(15, 23, 42, 0.9)";
    S.roundRect(c, x - 42, headY - 46, 84, 20, 6);
    c.fill();
    c.fillStyle = "#f8fafc";
    c.font = "800 11px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(member.label, x, headY - 32);
    c.textAlign = "left";
    c.restore();
  }

  function drawBackChairWithMystery(c, x, y, member, isSelected, hintVisible, isRevealed, hitSuccess) {
    c.save();

    if (isRevealed) {
      const headY = y - 132;
      c.fillStyle = member.shirt;
      S.roundRect(c, x - 26, headY + 14, 52, 36, 10);
      c.fill();

      c.fillStyle = member.skin;
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(x, headY, 20, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.fillStyle = "#fffbeb";
      c.beginPath();
      c.arc(x - 5, headY + 2, 11, 0, Math.PI * 2);
      c.arc(x + 7, headY + 4, 9, 0, Math.PI * 2);
      c.arc(x, headY - 4, 8, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = hitSuccess ? "#16a34a" : "#dc2626";
      S.roundRect(c, x - 52, headY - 46, 104, 22, 7);
      c.fill();
      c.fillStyle = "#ffffff";
      c.font = "800 12px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText(member.label, x, headY - 31);
      c.textAlign = "left";
    }

    if (hintVisible && !isRevealed) {
      c.fillStyle = member.shirt;
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      S.roundRect(c, x + 36, y - 92, 24, 44, 9);
      c.fill();
      c.stroke();
      drawClothingPattern(c, x + 46, y - 72, member);

      c.fillStyle = "rgba(15, 23, 42, 0.88)";
      S.roundRect(c, x + 26, y - 116, 46, 18, 5);
      c.fill();
      c.fillStyle = "#facc15";
      c.font = "800 9.5px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("roupa!", x + 49, y - 104);
      c.textAlign = "left";
    }

    c.fillStyle = "#451a03";
    c.fillRect(x - 42, y - 10, 10, 62);
    c.fillRect(x + 32, y - 10, 10, 62);

    const chairGrad = c.createLinearGradient(0, y - 118, 0, y);
    chairGrad.addColorStop(0, "#92400e");
    chairGrad.addColorStop(1, "#78350f");
    c.fillStyle = chairGrad;
    c.strokeStyle = isSelected ? "#facc15" : "#451a03";
    c.lineWidth = isSelected ? 4.5 : 2.5;
    S.roundRect(c, x - 50, y - 118, 100, 118, 14);
    c.fill();
    c.stroke();

    c.fillStyle = "#b45309";
    S.roundRect(c, x - 38, y - 104, 76, 88, 10);
    c.fill();

    if (isSelected) {
      const bounce = Math.sin(state.trainClock * 8) * 7;
      const arrowY = y - 144 + bounce;

      c.fillStyle = "#facc15";
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x, arrowY + 20);
      c.lineTo(x - 18, arrowY);
      c.lineTo(x - 7, arrowY);
      c.lineTo(x - 7, arrowY - 18);
      c.lineTo(x + 7, arrowY - 18);
      c.lineTo(x + 7, arrowY);
      c.lineTo(x + 18, arrowY);
      c.closePath();
      c.fill();
      c.stroke();
    }

    c.restore();
  }

  sceneCanvas.addEventListener("pointerdown", (e) => {
    if (modalBackdrop.classList.contains("active")) return;
    if (state.sceneMode !== "p2_game" || state.p2Stage !== "selecting") return;

    const rect = sceneCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const cw = sceneCanvas.width;
    const ch = sceneCanvas.height;
    const clickCanvasX = ((e.clientX - rect.left) / rect.width) * cw;

    const baseScale = getPortraitScale(cw, ch, 0.92);
    const baseOffsetX = cw * 0.5 - BASE_W * 0.5 * baseScale;
    const worldX = (clickCanvasX - baseOffsetX) / Math.max(0.01, baseScale);

    let closestIdx = 0;
    let minDist = Infinity;
    state.p2Chairs.forEach((chair, idx) => {
      const d = Math.abs(worldX - chair.x);
      if (d < minDist) {
        minDist = d;
        closestIdx = idx;
      }
    });

    if (minDist < 95) {
      e.stopPropagation();
      if (state.p2SelectedChairIdx === closestIdx) {
        confirmChoice();
      } else {
        state.p2SelectedChairIdx = closestIdx;
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    if (modalBackdrop.classList.contains("active")) return;
    if (state.sceneMode !== "p2_game" || state.p2Stage !== "selecting") return;

    const allowed = ["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "Space"];
    if (!allowed.includes(e.code)) return;

    e.preventDefault();
    e.stopPropagation();
    handleAction(e.code);
  });

  window.GamePhase3Almocos = {
    start,
    handleAction,
    update,
    draw,
    onCtaClick
  };
})();