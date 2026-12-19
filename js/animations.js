(function () {
  function spawnFx(sqEl, className, durationMs = 750) {
    if (!sqEl) return;
    const el = document.createElement("div");
    el.className = `chess-fx ${className}`;
    sqEl.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, durationMs);
  }

  function shakeBoard(strong = false) {
    const frame = document.getElementById("board3dFrame");
    if (!frame || typeof frame.animate !== "function") return;
    const amt = strong ? 4 : 2;
    frame.animate(
      [
        { marginLeft: "0px", marginTop: "0px" },
        { marginLeft: `${-amt}px`, marginTop: `${amt}px` },
        { marginLeft: `${amt}px`, marginTop: `${-amt}px` },
        { marginLeft: `${-amt * 0.6}px`, marginTop: "0px" },
        { marginLeft: "0px", marginTop: "0px" }
      ],
      { duration: strong ? 280 : 180, easing: "ease-out" }
    );
  }

  function getCastledRookMove(moveObj) {
    if (!moveObj || !moveObj.flags) return null;
    const rank = moveObj.color === "w" ? "1" : "8";
    if (moveObj.flags.includes("k")) {
      return { from: `h${rank}`, to: `f${rank}` };
    }
    if (moveObj.flags.includes("q")) {
      return { from: `a${rank}`, to: `d${rank}` };
    }
    return null;
  }

  const ORIGIN_FX = {
    wQ: ["fx-stardust-burst", 650],
    wN: ["fx-wind-gust", 550],
    bQ: ["fx-shadow-poof", 600],
    bR: ["fx-purple-aura-step", 600]
  };

  const CAPTURE_FX = {
    wK: [["fx-capture-slash-gold", 650]],
    bK: [["fx-purple-fireball", 700], ["fx-capture-slash-purple", 650]],
    wQ: [["fx-light-wave", 720]],
    bQ: [["fx-shadow-vortex", 760]],
    wB: [["fx-magic-circle-gold", 820]],
    bB: [["fx-purple-lightning", 650]],
    wN: [["fx-capture-slash-gold", 650]],
    bN: [["fx-capture-slash-purple", 650]],
    wR: [["fx-falling-leaves", 950], ["fx-dust-ring", 600]],
    bR: [["fx-purple-blast", 720]],
    wP: [["fx-spear-strike-gold", 550]],
    bP: [["fx-spear-strike-purple", 550]]
  };

  function buildRot(cam, pScale) {
    return `rotateZ(${-cam.yaw}deg) rotateX(${-cam.tilt}deg) scale(${pScale})`;
  }

  function animatePieceMove(pWrap, fromSqEl, toSqEl, piece, dxCols, dyRows, cam, moveObj) {
    if (!pWrap || typeof pWrap.animate !== "function") return;
    if (dxCols === 0 && dyRows === 0) return;

    const is2DClassic = Boolean(
      window.ChessPiecesTheme && window.ChessPiecesTheme.is2D && window.ChessPiecesTheme.is2D()
    );
    if (is2DClassic) {
      // Classic 2D uses an 86% piece box centered inside the square (100 / 86 = 116.279%)
      const stepPct = 116.279;
      pWrap.animate(
        [
          { transform: `translate3d(${dxCols * stepPct}%, ${dyRows * stepPct}%, 0)` },
          { transform: "translate3d(0%, 0%, 0)" }
        ],
        { duration: 170, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      return;
    }

    const isFlat = cam.tilt <= 4;
    const t = Math.min(1, cam.tilt / 50);
    const pScale = isFlat ? 0.78 : Number((0.82 + 0.14 * t).toFixed(3));
    const baseZ = isFlat ? 2 : 8;
    const dxPct = dxCols * 89.286;
    const dyPct = dyRows * 89.286;

    const rotBase = buildRot(cam, pScale);
    const rotMid = buildRot(cam, Number((pScale * 1.12).toFixed(3)));
    const rotLow = buildRot(cam, Number((pScale * 0.94).toFixed(3)));

    const isCapture = Boolean(moveObj && moveObj.captured);
    const key = `${piece.color}${piece.type.toUpperCase()}`;

    const originFx = fromSqEl && ORIGIN_FX[key];
    if (originFx) {
      spawnFx(fromSqEl, originFx[0], originFx[1]);
    }

    // Custom movement trajectory per character
    if (piece.type === "n") {
      // Pegasus / Gargoyle: high winged arc jump (or dive if capturing)
      const peakZ = isFlat ? 6 : isCapture ? 68 : 60;
      const tiltFlight = piece.color === "w" ? "rotateZ(-10deg)" : "rotateZ(10deg)";
      const landSquash = piece.color === "b" ? rotLow : rotBase;
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}` },
          { transform: `translate3d(${dxPct * 0.5}%, ${dyPct * 0.5}%, ${peakZ}px) ${rotMid} ${tiltFlight}`, offset: 0.45 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${landSquash}`, offset: 0.85 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}` }
        ],
        { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      if (piece.color === "w" && isCapture) {
        setTimeout(() => spawnFx(toSqEl, "fx-dust-ring", 600), 260);
      }
    } else if (key === "bQ") {
      // Bat-Cat Sorceress: shadow vanish -> starry reappear
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}`, opacity: 1 },
          { transform: `translate3d(${dxPct * 0.7}%, ${dyPct * 0.7}%, 26px) ${rotLow}`, opacity: 0.12, offset: 0.35 },
          { transform: `translate3d(${dxPct * 0.25}%, ${dyPct * 0.25}%, 30px) ${rotMid}`, opacity: 0.15, offset: 0.65 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}`, opacity: 1 }
        ],
        { duration: 430, easing: "ease-in-out" }
      );
    } else if (piece.type === "q" || piece.type === "b") {
      // Bunny Sorceress & Owls: smooth magical glide / low diagonal flight
      const floatZ = isFlat ? 4 : 30;
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}` },
          { transform: `translate3d(${dxPct * 0.5}%, ${dyPct * 0.5}%, ${floatZ}px) ${rotMid}`, offset: 0.5 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}` }
        ],
        { duration: 370, easing: "cubic-bezier(0.25, 0.8, 0.25, 1)" }
      );
    } else if (piece.type === "r") {
      // Treehouse Golem / Obsidian Fortress: heavy alternating steps + board vibration
      const stepZ = isFlat ? 2 : 16;
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}` },
          { transform: `translate3d(${dxPct * 0.66}%, ${dyPct * 0.66}%, ${stepZ}px) ${rotBase} rotateZ(-5deg)`, offset: 0.32 },
          { transform: `translate3d(${dxPct * 0.33}%, ${dyPct * 0.33}%, ${stepZ}px) ${rotBase} rotateZ(5deg)`, offset: 0.66 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}` }
        ],
        { duration: 410, easing: "ease-in-out" }
      );
      setTimeout(() => shakeBoard(isCapture), 300);
    } else if (piece.type === "p") {
      // Hedgehog / Shadow Kitten: quick rapid scurrying footsteps
      const hopZ = isFlat ? 2 : 14;
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}` },
          { transform: `translate3d(${dxPct * 0.7}%, ${dyPct * 0.7}%, ${hopZ}px) ${rotBase} rotateZ(-6deg)`, offset: 0.25 },
          { transform: `translate3d(${dxPct * 0.45}%, ${dyPct * 0.45}%, ${baseZ + 2}px) ${rotBase} rotateZ(6deg)`, offset: 0.5 },
          { transform: `translate3d(${dxPct * 0.2}%, ${dyPct * 0.2}%, ${hopZ}px) ${rotBase} rotateZ(-5deg)`, offset: 0.75 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}` }
        ],
        { duration: 340, easing: "linear" }
      );
    } else {
      // Kings (Lion Cub / Shadow Dragon): dignified rhythmic march
      const marchZ = isFlat ? 2 : 16;
      pWrap.animate(
        [
          { transform: `translate3d(${dxPct}%, ${dyPct}%, ${baseZ}px) ${rotBase}` },
          { transform: `translate3d(${dxPct * 0.55}%, ${dyPct * 0.55}%, ${marchZ}px) ${rotBase} rotateZ(-4deg)`, offset: 0.45 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase} rotateZ(3deg)`, offset: 0.8 },
          { transform: `translate3d(0%, 0%, ${baseZ}px) ${rotBase}` }
        ],
        { duration: 380, easing: "ease-out" }
      );
    }

    // Special Capture Attack VFX
    if (isCapture && toSqEl) {
      triggerCaptureFx(toSqEl, piece);
    }

    // Special Promotion Whirlwind + Hat Toss
    if (moveObj && moveObj.promotion && toSqEl) {
      const isWhite = piece.color === "w";
      spawnFx(toSqEl, isWhite ? "fx-promo-gold" : "fx-promo-dark", 1100);
      spawnFx(toSqEl, isWhite ? "fx-hat-acorn" : "fx-hat-viking", 1100);
    }

    // Special Castling Gate Glow
    if (moveObj && moveObj.flags && (moveObj.flags.includes("k") || moveObj.flags.includes("q")) && toSqEl) {
      spawnFx(toSqEl, piece.color === "w" ? "fx-gate-gold" : "fx-gate-purple", 950);
    }
  }

  function triggerCaptureFx(sqEl, piece) {
    const effects = CAPTURE_FX[`${piece.color}${piece.type.toUpperCase()}`];
    if (!effects) return;
    setTimeout(() => {
      for (const [className, durationMs] of effects) {
        spawnFx(sqEl, className, durationMs);
      }
    }, 160);
  }

  window.ChessAnimations = {
    getCastledRookMove,
    animatePieceMove,
    spawnFx
  };
})();
