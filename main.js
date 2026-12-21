(() => {
  const S = window.GameShared;
  const {
    state,
    btnPause,
    btnSound,
    btnResetTest,
    btnMainCta,
    modalBackdrop,
    startMenu,
    btnStartGame
  } = S;

  let previousSceneModeBeforePause = "station";

  function hideAllPhaseHuds(exceptMode = "") {
    if (exceptMode !== "office_breakfast" && window.GamePhase2Office && window.GamePhase2Office.hideHud) {
      window.GamePhase2Office.hideHud();
    }
    if (exceptMode !== "phase4_fashion" && window.GamePhase4Fashion && window.GamePhase4Fashion.hideHud) {
      window.GamePhase4Fashion.hideHud();
    }
    if (exceptMode !== "phase5_cruise" && window.GamePhase5 && window.GamePhase5.hideHud) {
      window.GamePhase5.hideHud();
    }
    if (exceptMode !== "phase_final_photo" && window.GamePhaseFinal && window.GamePhaseFinal.hideHud) {
      window.GamePhaseFinal.hideHud();
    }
  }

  function syncStartButtonLabel() {
    if (!btnStartGame) return;
    btnStartGame.textContent = state.hasStartedGame && state.isPaused ? "Continuar jogo" : "Iniciar jogo";
  }

  function syncHudVisibility() {
    const isMenu = state.sceneMode === "menu" || state.isPaused;
    const isWagon = state.sceneMode === "wagon";
    const isFashion = state.sceneMode === "phase4_fashion";
    const isPhase5 = state.sceneMode === "phase5_cruise";
    const isFinalPhoto = state.sceneMode === "phase_final_photo";
    const isPhase5Playing =
      isPhase5 &&
      window.GamePhase5 &&
      typeof window.GamePhase5.isPlaying === "function" &&
      window.GamePhase5.isPlaying();

    S.heartsHud.classList.toggle("hidden-hud", isFinalPhoto || isMenu);
    S.cornerCaption.classList.toggle(
      "show",
      !isMenu && ((isWagon && state.phaseState === "playing") || isPhase5Playing)
    );
    S.gaugeContainer.classList.toggle(
      "visible-gauge",
      !isMenu && isWagon && state.selectorVisible && state.phaseState === "playing"
    );

    if (!isFashion && window.GamePhase4Fashion && window.GamePhase4Fashion.hideHud) {
      window.GamePhase4Fashion.hideHud();
    }
    if (!isPhase5 && window.GamePhase5 && window.GamePhase5.hideHud) {
      window.GamePhase5.hideHud();
    }
    if (!isFinalPhoto && window.GamePhaseFinal && window.GamePhaseFinal.hideHud) {
      window.GamePhaseFinal.hideHud();
    }

    if (btnPause) {
      btnPause.textContent = state.isPaused ? "Continuar" : "Pausar";
      btnPause.classList.toggle("active", state.isPaused);
    }
    syncStartButtonLabel();
  }

  function openMenu(asPause = false) {
    if (asPause && state.hasStartedGame && state.sceneMode !== "menu") {
      previousSceneModeBeforePause = state.sceneMode;
      state.isPaused = true;
    } else if (!asPause) {
      state.isPaused = false;
      state.sceneMode = "menu";
    }
    syncStartButtonLabel();
    if (startMenu) startMenu.classList.add("active");
    syncHudVisibility();
  }

  function startOrResumeGame() {
    S.ensureAudio();
    const wasPaused = state.isPaused && state.hasStartedGame;
    state.isPaused = false;
    if (startMenu) startMenu.classList.remove("active");

    if (wasPaused) {
      state.sceneMode = previousSceneModeBeforePause || "station";
      syncHudVisibility();
      S.showBanner("Jogo retomado", 1100);
      return;
    }

    resetEntireTest({ keepMenuOpen: false, showToast: false });
    state.hasStartedGame = true;
    state.sceneMode = "station";
    syncHudVisibility();
  }

  function enterPhase3Almocos() {
    modalBackdrop.classList.remove("active");
    S.setCtaButton(false);
    hideAllPhaseHuds("phase2_chairs");
    state.sceneMode = "phase2_chairs";
    if (window.GamePhase3Almocos && typeof window.GamePhase3Almocos.start === "function") {
      window.GamePhase3Almocos.start();
    } else {
      S.showBanner("Fase 3 (Quintas): cole o código do backup em phase3-almoco.js", 3500);
    }
    syncHudVisibility();
  }

  function enterPhase4Desfile() {
    modalBackdrop.classList.remove("active");
    S.setCtaButton(false);
    hideAllPhaseHuds("phase4_fashion");
    state.sceneMode = "phase4_fashion";
    if (window.GamePhase4Fashion && typeof window.GamePhase4Fashion.start === "function") {
      window.GamePhase4Fashion.start();
    } else {
      S.showBanner("Fase 4: cole o código em phase4-desfile.js", 3500);
    }
    syncHudVisibility();
  }

  function enterFinalPhoto() {
    modalBackdrop.classList.remove("active");
    S.setCtaButton(false);
    hideAllPhaseHuds("phase_final_photo");
    state.sceneMode = "phase_final_photo";
    if (window.GamePhaseFinal && typeof window.GamePhaseFinal.start === "function") {
      window.GamePhaseFinal.start();
    } else {
      S.showBanner("Cena final: cole o código em phase-final-foto.js", 3500);
    }
    syncHudVisibility();
  }

  function resetEntireTest(options = {}) {
    const keepMenuOpen = Boolean(options.keepMenuOpen);
    const showToast = options.showToast !== false;

    modalBackdrop.classList.remove("active");
    hideAllPhaseHuds("");
    state.isPaused = false;
    state.lives = S.MAX_LIVES;
    state.sceneMode = keepMenuOpen ? "menu" : "station";
    previousSceneModeBeforePause = "station";
    state.stationClock = 0;
    state.trainArrivedSoundPlayed = false;
    state.trainArrivalProgress = 0;
    state.phaseState = "playing";
    state.outcome = null;
    state.selectorVisible = false;
    state.particles = [];
    if (window.GamePhase1 && window.GamePhase1.resetPassengers) {
      window.GamePhase1.resetPassengers();
    }
    S.setCtaButton(false);
    S.renderHearts();
    if (startMenu) {
      startMenu.classList.toggle("active", keepMenuOpen);
    }
    syncHudVisibility();
    if (showToast) {
      S.showBanner("Jogo reiniciado na Fase 1", 1400);
    }
  }

  if (btnStartGame) {
    btnStartGame.addEventListener("click", (e) => {
      e.stopPropagation();
      startOrResumeGame();
    });
  }

  if (btnPause) {
    btnPause.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.isPaused || state.sceneMode === "menu") {
        startOrResumeGame();
      } else {
        openMenu(true);
      }
    });
  }

  btnMainCta.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.isPaused || state.sceneMode === "menu") return;
    if (state.sceneMode === "station") {
      window.GamePhase1.enterWagonPhase();
    } else if (state.sceneMode === "office_breakfast") {
      window.GamePhase2Office.onCtaClick();
    } else if (
      (
        state.sceneMode === "phase2_chairs" ||
        state.sceneMode === "p2_scene1" ||
        state.sceneMode === "p2_scene2" ||
        state.sceneMode === "p2_scene3" ||
        state.sceneMode === "p2_game"
      ) &&
      window.GamePhase3Almocos &&
      window.GamePhase3Almocos.onCtaClick
    ) {
      window.GamePhase3Almocos.onCtaClick();
    } else if (
      state.sceneMode === "phase4_fashion" &&
      window.GamePhase4Fashion &&
      window.GamePhase4Fashion.onCtaClick
    ) {
      window.GamePhase4Fashion.onCtaClick();
    } else if (
      state.sceneMode === "phase5_cruise" &&
      window.GamePhase5 &&
      window.GamePhase5.onCtaClick
    ) {
      window.GamePhase5.onCtaClick();
    }
  });

  btnSound.addEventListener("click", (e) => {
    e.stopPropagation();
    state.soundEnabled = !state.soundEnabled;
    btnSound.textContent = state.soundEnabled ? "Som: Ligado" : "Som: Desligado";
  });

  btnResetTest.addEventListener("click", (e) => {
    e.stopPropagation();
    state.hasStartedGame = true;
    resetEntireTest({ keepMenuOpen: false, showToast: true });
  });

  S.wrapper.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.isPaused || state.sceneMode === "menu") return;
    if (state.sceneMode === "phase_final_photo") return;

    if (state.sceneMode === "station") {
      window.GamePhase1.enterWagonPhase();
    } else if (state.sceneMode === "wagon") {
      window.GamePhase1.handlePlayerAction();
    } else if (state.sceneMode === "office_breakfast") {
      window.GamePhase2Office.onCtaClick();
    } else if (
      (
        state.sceneMode === "phase2_chairs" ||
        state.sceneMode === "p2_scene1" ||
        state.sceneMode === "p2_scene2" ||
        state.sceneMode === "p2_scene3" ||
        state.sceneMode === "p2_game"
      ) &&
      window.GamePhase3Almocos &&
      window.GamePhase3Almocos.onCtaClick
    ) {
      window.GamePhase3Almocos.onCtaClick();
    } else if (
      state.sceneMode === "phase4_fashion" &&
      window.GamePhase4Fashion &&
      window.GamePhase4Fashion.onCtaClick
    ) {
      window.GamePhase4Fashion.onCtaClick();
    } else if (
      state.sceneMode === "phase5_cruise" &&
      window.GamePhase5 &&
      window.GamePhase5.onCtaClick
    ) {
      window.GamePhase5.onCtaClick();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") {
      e.preventDefault();
      if (state.isPaused) {
        startOrResumeGame();
      } else if (state.sceneMode !== "menu") {
        openMenu(true);
      }
      return;
    }

    if (state.isPaused || state.sceneMode === "menu") return;
    if (modalBackdrop.classList.contains("active")) return;
    if (state.sceneMode === "phase_final_photo") return;

    if (
      state.sceneMode === "phase2_chairs" ||
      state.sceneMode === "p2_scene1" ||
      state.sceneMode === "p2_scene2" ||
      state.sceneMode === "p2_scene3" ||
      state.sceneMode === "p2_game"
    ) {
      if (state.sceneMode === "p2_game") {
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (window.GamePhase3Almocos && window.GamePhase3Almocos.onCtaClick) {
          window.GamePhase3Almocos.onCtaClick();
        }
      }
      return;
    }

    if (state.sceneMode === "phase4_fashion") {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (window.GamePhase4Fashion && window.GamePhase4Fashion.onCtaClick) {
          window.GamePhase4Fashion.onCtaClick();
        }
      }
      return;
    }

    if (state.sceneMode === "phase5_cruise") {
      return;
    }

    if (state.sceneMode === "station") {
      e.stopPropagation();
      window.GamePhase1.enterWagonPhase();
    } else if (state.sceneMode === "wagon") {
      if (e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        window.GamePhase1.handlePlayerAction();
      }
    } else if (state.sceneMode === "office_breakfast") {
      e.stopPropagation();
      window.GamePhase2Office.onCtaClick();
    }
  });

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!state.isPaused && state.sceneMode !== "menu") {
      if (state.sceneMode === "station") {
        window.GamePhase1.updateStation(dt);
        window.GamePhase1.drawStationScene();
      } else if (state.sceneMode === "wagon") {
        window.GamePhase1.updateWagon(dt);
        window.GamePhase1.drawWagonScene();
        if (state.selectorVisible && state.phaseState === "playing") {
          window.GamePhase1.drawGauge();
        }
      } else if (state.sceneMode === "office_breakfast") {
        window.GamePhase2Office.update(dt);
        if (state.sceneMode === "office_breakfast") {
          window.GamePhase2Office.draw();
        }
      } else if (
        state.sceneMode === "phase2_chairs" ||
        state.sceneMode === "p2_scene1" ||
        state.sceneMode === "p2_scene2" ||
        state.sceneMode === "p2_scene3" ||
        state.sceneMode === "p2_game"
      ) {
        if (window.GamePhase3Almocos) {
          window.GamePhase3Almocos.update(dt);
          window.GamePhase3Almocos.draw();
        }
      } else if (state.sceneMode === "phase4_fashion") {
        if (window.GamePhase4Fashion) {
          window.GamePhase4Fashion.update(dt);
          window.GamePhase4Fashion.draw();
        }
      } else if (state.sceneMode === "phase5_cruise") {
        if (window.GamePhase5) {
          window.GamePhase5.update(dt);
          window.GamePhase5.render();
        }
      } else if (state.sceneMode === "phase_final_photo") {
        if (window.GamePhaseFinal) {
          window.GamePhaseFinal.update(dt);
          window.GamePhaseFinal.render();
        }
      }

      S.updateParticles(dt);
    } else if (state.sceneMode === "menu") {
      window.GamePhase1.drawStationScene();
    }

    requestAnimationFrame(loop);
  }

  S.renderHearts();
  openMenu(false);
  requestAnimationFrame(loop);

  window.GameMain = {
    syncHudVisibility,
    enterPhase3Almocos,
    enterPhase4Desfile,
    enterFinalPhoto,
    resetEntireTest,
    openMenu,
    startOrResumeGame
  };
})();