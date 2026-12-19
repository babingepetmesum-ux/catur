(function () {
  function wrapSvg(body) {
    return `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }

  const W_FILL = "#ffffff";
  const W_STROKE = "#1e293b";
  const B_FILL = "#1e293b";
  const B_STROKE = "#0f172a";
  const B_DETAIL = "#cbd5e1";

  const classicSvgs = {
    wP: wrapSvg(`
      <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        fill="${W_FILL}" stroke="${W_STROKE}" stroke-width="1.6" stroke-linecap="round"/>
    `),
    bP: wrapSvg(`
      <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        fill="${B_FILL}" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round"/>
    `),
    wR: wrapSvg(`
      <g fill="${W_FILL}" stroke="${W_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
        <path d="M34 14l-3 3H14l-3-3"/>
        <path d="M31 17v12.5H14V17"/>
        <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
        <path d="M11 14h23" fill="none"/>
      </g>
    `),
    bR: wrapSvg(`
      <g fill="${B_FILL}" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/>
        <path d="M14 29.5v-13h17v13H14z"/>
        <path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/>
        <path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="${B_DETAIL}" stroke-width="1"/>
      </g>
    `),
    wN: wrapSvg(`
      <g fill="none" stroke="${W_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="${W_FILL}"/>
        <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="${W_FILL}"/>
        <circle cx="15" cy="15.5" r=".7" fill="${W_STROKE}"/>
        <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="${W_STROKE}"/>
      </g>
    `),
    bN: wrapSvg(`
      <g fill="none" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="${B_FILL}"/>
        <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="${B_FILL}"/>
        <circle cx="15" cy="15.5" r=".8" fill="${B_DETAIL}" stroke="${B_DETAIL}"/>
        <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="${B_DETAIL}" stroke="${B_DETAIL}"/>
        <path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="${B_DETAIL}" stroke="none"/>
      </g>
    `),
    wB: wrapSvg(`
      <g fill="none" stroke="${W_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <g fill="${W_FILL}">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
          <circle cx="22.5" cy="8" r="2.5"/>
        </g>
        <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"/>
      </g>
    `),
    bB: wrapSvg(`
      <g fill="none" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <g fill="${B_FILL}">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
          <circle cx="22.5" cy="8" r="2.5"/>
        </g>
        <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="${B_DETAIL}"/>
      </g>
    `),
    wQ: wrapSvg(`
      <g fill="${W_FILL}" stroke="${W_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="12" r="2.5"/>
        <circle cx="14" cy="9" r="2.5"/>
        <circle cx="22.5" cy="8" r="2.5"/>
        <circle cx="31" cy="9" r="2.5"/>
        <circle cx="39" cy="12" r="2.5"/>
        <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z"/>
        <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
        <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/>
      </g>
    `),
    bQ: wrapSvg(`
      <g fill="${B_FILL}" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="12" r="2.5"/>
        <circle cx="14" cy="9" r="2.5"/>
        <circle cx="22.5" cy="8" r="2.5"/>
        <circle cx="31" cy="9" r="2.5"/>
        <circle cx="39" cy="12" r="2.5"/>
        <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
        <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
        <path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke="${B_DETAIL}"/>
        <path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="${B_DETAIL}" stroke-width="1"/>
      </g>
    `),
    wK: wrapSvg(`
      <g fill="none" stroke="${W_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 11.63V6M20 8h5"/>
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="${W_FILL}"/>
        <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="${W_FILL}"/>
        <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/>
      </g>
    `),
    bK: wrapSvg(`
      <g fill="none" stroke="${B_STROKE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 11.63V6" stroke="${B_STROKE}"/>
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="${B_FILL}"/>
        <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="${B_FILL}"/>
        <path d="M20 8h5" stroke="${B_STROKE}"/>
        <path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9" stroke="${B_DETAIL}"/>
        <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="${B_DETAIL}"/>
      </g>
    `)
  };

  const FANTASY_LABELS = {
    wK: "Lion Cub King",
    wQ: "Bunny Sorceress Queen",
    wB: "Owl Wizard Bishop",
    wN: "Winged Pegasus Knight",
    wR: "Treehouse Golem Rook",
    wP: "Hedgehog Warrior Pawn",
    bK: "Shadow Dragon King",
    bQ: "Bat-Cat Sorceress Queen",
    bB: "Hooded Owl Bishop",
    bN: "Gargoyle Steed Knight",
    bR: "Obsidian Fortress Rook",
    bP: "Shadow Kitten Pawn"
  };

  const NATURAL_FACING = {
    wN: "right",
    bN: "left",
    wR: "right",
    wP: "left",
    bP: "left",
    wQ: "right",
    bQ: "right",
    wB: "right",
    bB: "right"
  };

  const PROP_OVERLAYS = {
    wR: `
      <span class="piece-prop prop-flag-gold" aria-hidden="true"></span>
      <span class="piece-prop prop-window-glow" aria-hidden="true"></span>
      <span class="piece-prop prop-chimney-smoke" aria-hidden="true"></span>
    `,
    bR: `
      <span class="piece-prop prop-banner-purple" aria-hidden="true"></span>
      <span class="piece-prop prop-crystal-glow" aria-hidden="true"></span>
      <span class="piece-prop prop-gargoyle-eyes" aria-hidden="true"></span>
    `,
    wN: `<span class="piece-prop prop-slash-gold" aria-hidden="true"></span>`,
    bN: `<span class="piece-prop prop-slash-purple" aria-hidden="true"></span>`,
    wQ: `<span class="piece-prop prop-star-sparkle" aria-hidden="true"></span>`,
    bQ: `<span class="piece-prop prop-moon-glow" aria-hidden="true"></span>`,
    wB: `
      <span class="piece-prop prop-lantern-front" aria-hidden="true"></span>
      <span class="piece-prop prop-glasses-glint" aria-hidden="true"></span>
    `,
    bB: `
      <span class="piece-prop prop-orb-front" aria-hidden="true"></span>
      <span class="piece-prop prop-owl-tome" aria-hidden="true"></span>
    `,
    wK: `<span class="piece-prop prop-royal-glint" aria-hidden="true"></span>`,
    bK: `
      <span class="piece-prop prop-dragon-aura" aria-hidden="true"></span>
      <span class="piece-prop prop-dragon-puff" aria-hidden="true"></span>
    `
  };

  const CUSTOM_PACKS = {
    gibran: {
      dir: "assets/pieces/gibran",
      labels: {
        wK: "Raja Gibran Putih (Keraton Solo)",
        wQ: "Ratu Gibran Putih (Putri Solo)",
        wR: "Benteng Gibran Putih (Gapura Keraton)",
        wB: "Telajuk Gibran Putih (Penasihat Solo)",
        wN: "Kuda Gibran Putih (Kuda Kencana)",
        wP: "Pion Gibran Putih (Prajurit Solo)",
        bK: "Raja Gibran Hitam (Raja Keraton)",
        bQ: "Ratu Gibran Hitam (Permaisuri Keraton)",
        bR: "Benteng Gibran Hitam (Benteng Keraton)",
        bB: "Telajuk Gibran Hitam (Patih Keraton)",
        bN: "Kuda Gibran Hitam (Kuda Kencana Hitam)",
        bP: "Pion Gibran Hitam (Prajurit Keraton)"
      }
    },
    satpam: {
      dir: "assets/pieces/satpam",
      labels: {
        wK: "Komandan Satpam Putih (Raja)",
        wQ: "Sekretaris Satpam Putih (Ratu)",
        wR: "Pos Jaga Satpam Putih (Benteng)",
        wB: "Patroli Satpam Putih (Telajuk)",
        wN: "Satpam Berkuda Putih (Kuda)",
        wP: "Prajurit Satpam Putih (Pion)",
        bK: "Bos Maling Hitam (Raja)",
        bQ: "Ratu Pencuri Hitam (Ratu)",
        bR: "Markas Maling Hitam (Benteng)",
        bB: "Pengintai Maling Hitam (Telajuk)",
        bN: "Maling Motor Hitam (Kuda)",
        bP: "Anak Buah Maling Hitam (Pion)"
      }
    },
    beladiri: {
      dir: "assets/pieces/beladiri",
      labels: {
        wK: "Juara Heavyweight MMA Putih (Raja)",
        wQ: "Juara MMA Wanita Putih (Ratu)",
        wR: "Menara Octagon MMA Putih (Benteng)",
        wB: "Pelatih MMA Putih (Telajuk)",
        wN: "Petarung Gulat MMA Putih (Kuda)",
        wP: "Petarung Junior MMA Putih (Pion)",
        bK: "Pendekar Agung PSHT Hitam (Raja)",
        bQ: "Pendekar Wanita PSHT Hitam (Ratu)",
        bR: "Menara Padepokan PSHT Hitam (Benteng)",
        bB: "Pendekar Bertapa PSHT Hitam (Telajuk)",
        bN: "Pesilat Guntingan PSHT Hitam (Kuda)",
        bP: "Pesilat Cilik PSHT Hitam (Pion)"
      }
    },
    kerajaan: {
      dir: "assets/pieces/kerajaan",
      labels: {
        wK: "Raja Eropa Putih (King)",
        wQ: "Ratu Eropa Putih (Queen)",
        wR: "Menara Kastil Eropa Putih (Benteng)",
        wB: "Uskup Eropa Putih (Telajuk)",
        wN: "Ksatria Berkuda Eropa Putih (Kuda)",
        wP: "Prajurit Infanteri Eropa Putih (Pion)",
        bK: "Sultan Kerajaan Arab Hitam (Raja)",
        bQ: "Permaisuri Arab Hitam (Ratu)",
        bR: "Benteng Kerajaan Arab Hitam (Benteng)",
        bB: "Penasihat Sultan Arab Hitam (Telajuk)",
        bN: "Kavaleri Faris Arab Hitam (Kuda)",
        bP: "Prajurit Tombak Arab Hitam (Pion)"
      }
    },
    religisains: {
      dir: "assets/pieces/religisains",
      labels: {
        wK: "Paus Patriark Religius Putih (Raja)",
        wQ: "Ratu Muslimah Religius Putih (Ratu)",
        wR: "Menara Katedral Suci Putih (Benteng)",
        wB: "Biksu Sepuh Religius Putih (Telajuk)",
        wN: "Paladin Berkuda Suci Putih (Kuda)",
        wP: "Umat Beriman Religius Putih (Pion)",
        bK: "Raja Ilmuwan Sekuler Hitam (Raja)",
        bQ: "Ratu Medis Modern Hitam (Ratu)",
        bR: "Observatorium Kuantum Sains Hitam (Benteng)",
        bB: "Inovator Roket Sekuler Hitam (Telajuk)",
        bN: "Pengendara Skyboard Siber Hitam (Kuda)",
        bP: "Peneliti Muda Sains Hitam (Pion)"
      }
    },
    elfdevil: {
      dir: "assets/pieces/elfdevil",
      labels: {
        wK: "Raja Agung High Elf Putih (Raja)",
        wQ: "Ratu Bulan Elf Putih (Ratu)",
        wR: "Menara Marmer Elf Putih (Benteng)",
        wB: "Pendeta Druid Elf Putih (Telajuk)",
        wN: "Ksatria Rusa Putih Elf (Kuda)",
        wP: "Pemanah Pengintai Elf Putih (Pion)",
        bK: "Kaisar Devil Merah Hitam (Raja)",
        bQ: "Ratu Sihir Devil Ungu Hitam (Ratu)",
        bR: "Benteng Vulkanik Devil Hitam (Benteng)",
        bB: "Pendeta Tinggi Devil Hitam (Telajuk)",
        bN: "Ksatria Monster Bertanduk Devil Hitam (Kuda)",
        bP: "Pengintai Muda Devil Hitam (Pion)"
      }
    }
  };

  const THEME_STORAGE_KEY = "shidochess_piece_theme_v1";
  const VALID_THEMES = new Set(["fantasy", "sculpted", "classic", "classic2d", ...Object.keys(CUSTOM_PACKS)]);
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  let currentTheme = VALID_THEMES.has(savedTheme) ? savedTheme : "fantasy";

  function getMarkup(key, opts = {}) {
    if (!key) return "";
    if (currentTheme === "classic" || currentTheme === "classic2d") {
      return classicSvgs[key] || "";
    }

    const customPack = Object.prototype.hasOwnProperty.call(CUSTOM_PACKS, currentTheme)
      ? CUSTOM_PACKS[currentTheme]
      : null;
    const natural = customPack ? "center" : (NATURAL_FACING[key] || "center");
    const desired = opts.faceDir || natural;
    const mirror = natural !== "center" && desired !== "center" && natural !== desired;

    const labelMap = customPack ? customPack.labels : FANTASY_LABELS;
    const label = labelMap[key] || key;
    const mirrorClass = mirror ? " mirror-x" : "";
    const propsHtml = !customPack && opts.withProps ? (PROP_OVERLAYS[key] || "") : "";
    const spriteBase = customPack ? customPack.dir : "assets/pieces";
    const imgSrc = `${spriteBase}/${key}.png?v=3d17`;

    return `
      <div class="piece-sprite-stage${mirrorClass}">
        <img class="piece-img" src="${imgSrc}" alt="${label}" draggable="false" />
        ${propsHtml}
      </div>
    `;
  }

  const ROLE_LABELS = {
    k: "RAJA",
    q: "RATU",
    r: "BENTENG",
    b: "GAJAH",
    n: "KUDA",
    p: "PION"
  };

  function getClassicSvg(key) {
    return classicSvgs[key] || "";
  }

  function getRoleLabel(pieceTypeOrKey) {
    const raw = String(pieceTypeOrKey || "").trim();
    const type = (raw.length === 2 ? raw[1] : raw[0] || "").toLowerCase();
    const labels =
      window.ChessI18n && typeof window.ChessI18n.getRoleLabels === "function"
        ? window.ChessI18n.getRoleLabels()
        : ROLE_LABELS;
    return labels[type] || "";
  }

  function getTheme() {
    return currentTheme;
  }

  function setTheme(theme) {
    currentTheme = VALID_THEMES.has(theme) ? theme : "fantasy";
    localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
  }

  function is2D() {
    return currentTheme === "classic2d";
  }

  window.ChessPiecesTheme = {
    getMarkup,
    getClassicSvg,
    getRoleLabel,
    ROLE_LABELS,
    getTheme,
    setTheme,
    is2D
  };
})();
