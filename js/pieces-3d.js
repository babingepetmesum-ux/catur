(function () {
  // Parametric procedural 3D miniature sculptures for all 12 ShidoChess characters.
  // Each model faces +Z locally, sits grounded at y = 0, and exposes articulated
  // child groups (headGroup, crownGroup, wingL/R, earL/R, hatGroup, doorGroup, etc.)
  // so board-3d.js can drive rich 3D animations even before .glb files are supplied.

  function createPalette(THREE) {
    const std = (hex, rough = 0.48, metal = 0.08, extra = {}) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: rough,
        metalness: metal,
        ...extra
      });

    const phys = (hex, rough = 0.25, metal = 0.06, clearcoat = 0.45) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: rough,
        metalness: metal,
        clearcoat,
        clearcoatRoughness: 0.18
      });

    return {
      ivoryPed: phys(0xf3ead7, 0.26, 0.06, 0.42),
      obsidianPed: phys(0x1f2330, 0.22, 0.14, 0.48),
      gold: std(0xeab308, 0.24, 0.84, { emissive: 0x452b03, emissiveIntensity: 0.2 }),
      silver: std(0xcbd5e1, 0.26, 0.82),
      darkIron: std(0x3f4756, 0.38, 0.72),
      violetTrim: std(0x8b5cf6, 0.28, 0.65, { emissive: 0x3b0764, emissiveIntensity: 0.45 }),
      purpleGlow: std(0xc084fc, 0.18, 0.2, { emissive: 0xa855f7, emissiveIntensity: 1.25 }),
      amberGlow: std(0xfef08a, 0.18, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 1.15 }),
      ruby: std(0xe11d48, 0.18, 0.25, { emissive: 0x881337, emissiveIntensity: 0.35 }),
      eyeDark: phys(0x0f172a, 0.12, 0.1, 0.9),
      eyeGold: std(0xfacc15, 0.15, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 0.85 }),
      eyeViolet: std(0xd8b4fe, 0.15, 0.1, { emissive: 0xa855f7, emissiveIntensity: 1.0 }),
      eyeSky: std(0x60a5fa, 0.15, 0.1, { emissive: 0x2563eb, emissiveIntensity: 0.55 }),
      whiteSoft: std(0xf8fafc, 0.62, 0.04),
      creamFur: std(0xf5dfb8, 0.68, 0.03),
      lionFur: std(0xd99b43, 0.64, 0.04),
      lionMane: std(0x854d1b, 0.76, 0.03),
      redVelvet: std(0xb91c1c, 0.72, 0.05),
      bunnyGown: phys(0xf3e8ff, 0.38, 0.08, 0.25),
      roseTrim: std(0xf472b6, 0.42, 0.22),
      owlBrown: std(0x7c5838, 0.72, 0.04),
      owlCream: std(0xeadbc5, 0.68, 0.03),
      woodDark: std(0x5b3a21, 0.78, 0.04),
      woodMid: std(0x785032, 0.74, 0.04),
      moss: std(0x4d7c0f, 0.82, 0.03),
      flagYellow: std(0xfacc15, 0.42, 0.1),
      hedgeBody: std(0xf3dec2, 0.68, 0.03),
      hedgeQuill: std(0x633c20, 0.80, 0.03),
      dragonScale: std(0x28293a, 0.42, 0.24),
      dragonBelly: std(0x43465e, 0.52, 0.16),
      dragonWing: std(0x4c1d95, 0.55, 0.12),
      batCatFur: std(0x2b2d3f, 0.60, 0.08),
      batGown: phys(0x1e1b4b, 0.36, 0.18, 0.35),
      hoodOwlCloth: std(0x1e222e, 0.75, 0.06),
      gargoyleStone: std(0x474c59, 0.78, 0.12),
      obsidianWall: std(0x2d313f, 0.68, 0.16),
      kittenFur: std(0x1c1e28, 0.66, 0.05),
      // Naruto & Akatsuki palette
      skinPeach: std(0xf6c7a6, 0.66, 0.02),
      narutoOrange: std(0xf97316, 0.56, 0.06, { emissive: 0x7c2d12, emissiveIntensity: 0.14 }),
      narutoBlack: std(0x1e293b, 0.65, 0.08),
      narutoYellow: std(0xfacc15, 0.52, 0.08, { emissive: 0x854d0e, emissiveIntensity: 0.16 }),
      hokageWhite: phys(0xf8fafc, 0.34, 0.05, 0.25),
      hokageRed: std(0xdc2626, 0.52, 0.08, { emissive: 0x7f1d1d, emissiveIntensity: 0.18 }),
      kuramaGold: std(0xfbbf24, 0.22, 0.25, { emissive: 0xf59e0b, emissiveIntensity: 0.95 }),
      konohaGreen: std(0x15803d, 0.66, 0.06),
      kakashiHair: std(0xe2e8f0, 0.52, 0.12),
      akatsukiCoat: std(0x11131a, 0.58, 0.12),
      akatsukiCloud: std(0xef4444, 0.36, 0.12, { emissive: 0x991b1b, emissiveIntensity: 0.45 }),
      painHair: std(0xea580c, 0.52, 0.08),
      uchihaHair: std(0x172554, 0.46, 0.14),
      sharinganGlow: std(0xef4444, 0.16, 0.1, { emissive: 0xdc2626, emissiveIntensity: 1.1 }),
      rinneganGlow: std(0xd8b4fe, 0.2, 0.15, { emissive: 0x9333ea, emissiveIntensity: 0.8 }),
      tobiMask: std(0xf97316, 0.38, 0.12),
      rasenganCore: new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
      rasenganShell: new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        depthWrite: false
      }),
      rasenganRing: new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
      }),
      chidoriCore: new THREE.MeshBasicMaterial({ color: 0xddd6fe }),
      chidoriShell: new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        transparent: true,
        opacity: 0.68,
        depthWrite: false
      })
    };
  }

  function addTurnedBase(THREE, P, group, radius, isWhite) {
    const pts = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(radius, 0.00),
      new THREE.Vector2(radius, 0.055),
      new THREE.Vector2(radius * 0.88, 0.095),
      new THREE.Vector2(radius * 0.92, 0.125),
      new THREE.Vector2(radius * 0.76, 0.155),
      new THREE.Vector2(0.00, 0.155)
    ];
    const base = new THREE.Mesh(
      new THREE.LatheGeometry(pts, 28),
      isWhite ? P.ivoryPed : P.obsidianPed
    );
    base.castShadow = true;
    base.receiveShadow = true;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.89, 0.018, 8, 28),
      isWhite ? P.gold : P.violetTrim
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.125;

    group.add(base, ring);
    return 0.15;
  }

  function makeMesh(THREE, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function addEyePair(THREE, P, parent, mat, xSpread, y, z, radius = 0.032) {
    [-1, 1].forEach((side) => {
      const eye = makeMesh(THREE, new THREE.SphereGeometry(radius, 10, 8), mat, side * xSpread, y, z);
      parent.add(eye);
      const spec = makeMesh(
        THREE,
        new THREE.SphereGeometry(radius * 0.34, 6, 6),
        P.whiteSoft,
        side * (xSpread - radius * 0.18),
        y + radius * 0.32,
        z + radius * 0.78
      );
      spec.castShadow = false;
      parent.add(spec);
    });
  }

  // ---------- WHITE 6: CELESTIAL FOREST GUARDIANS ----------

  function buildLionCub(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.37, true);

    // Flowing red royal cape curving behind (-Z)
    const cape = makeMesh(
      THREE,
      new THREE.CylinderGeometry(0.18, 0.27, 0.56, 16, 1, false, Math.PI * 0.62, Math.PI * 0.76),
      P.redVelvet,
      0,
      y0 + 0.32,
      -0.05
    );
    const ermine = makeMesh(THREE, new THREE.TorusGeometry(0.17, 0.042, 8, 16), P.whiteSoft, 0, y0 + 0.56, -0.02, Math.PI / 2, 0, 0);
    g.add(cape, ermine);

    // Body + paws
    const torso = makeMesh(THREE, new THREE.SphereGeometry(0.22, 18, 14), P.lionFur, 0, y0 + 0.27, 0);
    torso.scale.set(0.95, 1.18, 0.88);
    const belly = makeMesh(THREE, new THREE.SphereGeometry(0.15, 14, 10), P.creamFur, 0, y0 + 0.25, 0.09);
    belly.scale.set(0.9, 1.1, 0.7);
    const pawL = makeMesh(THREE, new THREE.SphereGeometry(0.068, 10, 8), P.lionFur, -0.14, y0 + 0.06, 0.16);
    const pawR = makeMesh(THREE, new THREE.SphereGeometry(0.068, 10, 8), P.lionFur, 0.14, y0 + 0.06, 0.16);
    g.add(torso, belly, pawL, pawR);

    // Front broadsword held upright in paws
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0, y0 + 0.28, 0.23);
    weapon.add(
      makeMesh(THREE, new THREE.BoxGeometry(0.055, 0.36, 0.022), P.silver, 0, -0.02, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.19, 0.036, 0.04), P.gold, 0, 0.16, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.024, 0.024, 0.10, 8), P.woodDark, 0, 0.22, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.036, 10, 8), P.gold, 0, 0.28, 0)
    );
    const armL = makeMesh(THREE, new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), P.lionFur, -0.14, y0 + 0.40, 0.14, 0.4, 0, -0.45);
    const armR = makeMesh(THREE, new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), P.lionFur, 0.14, y0 + 0.40, 0.14, 0.4, 0, 0.45);
    g.add(weapon, armL, armR);

    // Head + fluffy lion mane ring
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.72, 0.02);

    const skull = makeMesh(THREE, new THREE.SphereGeometry(0.20, 18, 14), P.lionFur, 0, 0, 0);
    const muzzle = makeMesh(THREE, new THREE.SphereGeometry(0.095, 12, 10), P.creamFur, 0, -0.045, 0.15);
    muzzle.scale.set(1.15, 0.85, 0.85);
    const nose = makeMesh(THREE, new THREE.SphereGeometry(0.032, 8, 8), P.woodDark, 0, -0.01, 0.23);
    head.add(skull, muzzle, nose);
    addEyePair(THREE, P, head, P.eyeDark, 0.075, 0.035, 0.165, 0.032);

    // 12 sculpted 3D mane puffs encircling head
    const tuftGeo = new THREE.SphereGeometry(0.095, 10, 8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      head.add(makeMesh(THREE, tuftGeo, P.lionMane, Math.cos(a) * 0.19, Math.sin(a) * 0.19, -0.035));
    }
    const earGeo = new THREE.SphereGeometry(0.058, 10, 8);
    head.add(makeMesh(THREE, earGeo, P.lionFur, -0.15, 0.17, 0.01));
    head.add(makeMesh(THREE, earGeo, P.lionFur, 0.15, 0.17, 0.01));

    // Oversized golden jeweled crown
    const crown = new THREE.Group();
    crown.name = "crownGroup";
    crown.position.set(0, 0.21, 0.01);
    crown.rotation.z = -0.08; // charming slight tilt
    crown.add(makeMesh(THREE, new THREE.CylinderGeometry(0.165, 0.135, 0.11, 16), P.gold, 0, 0.05, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tip = makeMesh(THREE, new THREE.ConeGeometry(0.036, 0.08, 6), P.gold, Math.sin(a) * 0.145, 0.135, Math.cos(a) * 0.145);
      crown.add(tip);
    }
    crown.add(makeMesh(THREE, new THREE.SphereGeometry(0.034, 8, 8), P.ruby, 0, 0.06, 0.155));
    head.add(crown);
    g.add(head);
    return g;
  }

  function buildBunnySorceress(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, true);

    // Flared sorceress gown
    const gownPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.15, 0.44),
      new THREE.Vector2(0.13, 0.56),
      new THREE.Vector2(0.0, 0.56)
    ];
    const gown = makeMesh(THREE, new THREE.LatheGeometry(gownPts, 24), P.bunnyGown, 0, y0, 0);
    const sash = makeMesh(THREE, new THREE.TorusGeometry(0.145, 0.025, 8, 20), P.roseTrim, 0, y0 + 0.43, 0, Math.PI / 2, 0, 0);
    const puffTail = makeMesh(THREE, new THREE.SphereGeometry(0.075, 10, 8), P.whiteSoft, 0, y0 + 0.14, -0.25);
    g.add(gown, sash, puffTail);

    // Head + twin tall floppy bunny ears
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.68, 0.01);
    head.add(makeMesh(THREE, new THREE.SphereGeometry(0.175, 18, 14), P.whiteSoft, 0, 0, 0));
    head.add(makeMesh(THREE, new THREE.SphereGeometry(0.026, 8, 8), P.roseTrim, 0, -0.035, 0.165));
    addEyePair(THREE, P, head, P.eyeDark, 0.068, 0.015, 0.145, 0.03);

    const tiara = makeMesh(THREE, new THREE.TorusGeometry(0.135, 0.016, 8, 20), P.gold, 0, 0.13, 0.02, Math.PI / 2 - 0.15, 0, 0);
    head.add(tiara);

    const earGeo = new THREE.CapsuleGeometry(0.048, 0.24, 6, 10);
    const earInnerGeo = new THREE.CapsuleGeometry(0.024, 0.16, 4, 8);
    const earL = new THREE.Group();
    earL.name = "earL";
    earL.position.set(-0.085, 0.18, -0.02);
    earL.rotation.set(-0.1, 0, 0.18);
    earL.add(
      makeMesh(THREE, earGeo, P.whiteSoft, 0, 0.14, 0),
      makeMesh(THREE, earInnerGeo, P.roseTrim, 0, 0.13, 0.028)
    );
    const earR = new THREE.Group();
    earR.name = "earR";
    earR.position.set(0.085, 0.18, -0.02);
    earR.rotation.set(-0.05, 0, -0.16);
    earR.add(
      makeMesh(THREE, earGeo, P.whiteSoft, 0, 0.14, 0),
      makeMesh(THREE, earInnerGeo, P.roseTrim, 0, 0.13, 0.028)
    );
    head.add(earL, earR);
    g.add(head);

    // Arms + Starlight Wand
    g.add(
      makeMesh(THREE, new THREE.CapsuleGeometry(0.038, 0.14, 6, 8), P.whiteSoft, -0.16, y0 + 0.45, 0.08, 0.4, 0, 0.25),
      makeMesh(THREE, new THREE.CapsuleGeometry(0.038, 0.14, 6, 8), P.whiteSoft, 0.17, y0 + 0.45, 0.08, -0.5, 0, -0.28)
    );
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0.24, y0 + 0.42, 0.12);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8), P.gold, 0, 0.14, 0),
      makeMesh(THREE, new THREE.OctahedronGeometry(0.078, 0), P.amberGlow, 0, 0.51, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.095, 0.012, 8, 18), P.gold, 0, 0.51, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildOwlWizard(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.34, true);

    const body = makeMesh(THREE, new THREE.SphereGeometry(0.22, 18, 14), P.owlBrown, 0, y0 + 0.27, 0);
    body.scale.set(0.95, 1.18, 0.92);
    const breast = makeMesh(THREE, new THREE.SphereGeometry(0.16, 14, 10), P.owlCream, 0, y0 + 0.25, 0.085);
    const wingBackL = makeMesh(THREE, new THREE.SphereGeometry(0.14, 12, 10), P.owlBrown, -0.18, y0 + 0.28, -0.05, 0, 0, 0.25);
    wingBackL.scale.set(0.55, 1.35, 0.95);
    const wingBackR = makeMesh(THREE, new THREE.SphereGeometry(0.14, 12, 10), P.owlBrown, 0.18, y0 + 0.28, -0.05, 0, 0, -0.25);
    wingBackR.scale.set(0.55, 1.35, 0.95);
    const scroll = makeMesh(THREE, new THREE.CylinderGeometry(0.042, 0.042, 0.22, 12), P.owlCream, -0.12, y0 + 0.29, 0.19, 0.1, 0, Math.PI / 2 - 0.22);
    g.add(body, breast, wingBackL, wingBackR, scroll);

    // Head + spectacles + Bishop mitre
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.56, 0.02);
    head.add(makeMesh(THREE, new THREE.SphereGeometry(0.175, 16, 14), P.owlBrown, 0, 0, 0));
    [-1, 1].forEach((side) => {
      head.add(makeMesh(THREE, new THREE.CylinderGeometry(0.068, 0.068, 0.03, 14), P.owlCream, side * 0.065, 0.02, 0.135, Math.PI / 2, 0, 0));
      head.add(makeMesh(THREE, new THREE.TorusGeometry(0.058, 0.009, 6, 16), P.gold, side * 0.065, 0.02, 0.165));
    });
    head.add(makeMesh(THREE, new THREE.ConeGeometry(0.034, 0.08, 6), P.gold, 0, -0.025, 0.185, Math.PI / 2, 0, 0));
    addEyePair(THREE, P, head, P.eyeDark, 0.065, 0.02, 0.145, 0.03);

    const mitrePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.135, 0.0),
      new THREE.Vector2(0.14, 0.12),
      new THREE.Vector2(0.085, 0.26),
      new THREE.Vector2(0.0, 0.30)
    ];
    const hat = new THREE.Group();
    hat.name = "hatGroup";
    hat.position.set(0, 0.12, -0.01);
    hat.add(
      makeMesh(THREE, new THREE.LatheGeometry(mitrePts, 16), P.owlCream, 0, 0, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.026, 0.10, 0.02), P.gold, 0, 0.15, 0.115),
      makeMesh(THREE, new THREE.BoxGeometry(0.075, 0.024, 0.02), P.gold, 0, 0.17, 0.115)
    );
    head.add(hat);
    g.add(head);

    // Staff + hanging golden lantern
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0.24, y0 + 0.34, 0.10);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.018, 0.020, 0.64, 8), P.woodDark, 0, 0.05, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.05, 0.014, 6, 12, Math.PI * 1.1), P.woodDark, 0.04, 0.36, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.05, 0.04, 0.11, 8), P.amberGlow, 0.085, 0.27, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.06, 0.04, 8), P.gold, 0.085, 0.34, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildPegasus(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, true);

    // Rearing steed torso + legs + flowing golden tail
    const torso = makeMesh(THREE, new THREE.CapsuleGeometry(0.145, 0.26, 8, 14), P.whiteSoft, 0, y0 + 0.30, -0.02, -0.58, 0, 0);
    const hindL = makeMesh(THREE, new THREE.CapsuleGeometry(0.05, 0.18, 6, 8), P.whiteSoft, -0.10, y0 + 0.12, -0.10);
    const hindR = makeMesh(THREE, new THREE.CapsuleGeometry(0.05, 0.18, 6, 8), P.whiteSoft, 0.10, y0 + 0.12, -0.10);
    const foreL = makeMesh(THREE, new THREE.CapsuleGeometry(0.042, 0.16, 6, 8), P.whiteSoft, -0.10, y0 + 0.34, 0.18, 0.95, 0, 0);
    const foreR = makeMesh(THREE, new THREE.CapsuleGeometry(0.042, 0.16, 6, 8), P.whiteSoft, 0.10, y0 + 0.30, 0.20, 0.65, 0, 0);
    const chestArmor = makeMesh(THREE, new THREE.TorusGeometry(0.14, 0.028, 8, 18), P.gold, 0, y0 + 0.42, 0.06, 0.9, 0, 0);
    const tail = makeMesh(THREE, new THREE.ConeGeometry(0.075, 0.28, 10), P.creamFur, 0, y0 + 0.18, -0.24, -0.65, 0, 0);
    g.add(torso, hindL, hindR, foreL, foreR, chestArmor, tail);

    // Neck & horse head facing +Z
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.56, 0.08);
    head.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.085, 0.125, 0.24, 12), P.whiteSoft, 0, -0.02, -0.02, 0.25, 0, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.115, 14, 12), P.whiteSoft, 0, 0.12, 0.04),
      makeMesh(THREE, new THREE.CapsuleGeometry(0.068, 0.13, 6, 10), P.whiteSoft, 0, 0.08, 0.14, Math.PI * 0.42, 0, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.03, 0.09, 6), P.whiteSoft, -0.065, 0.23, 0.0, -0.1, 0, 0.15),
      makeMesh(THREE, new THREE.ConeGeometry(0.03, 0.09, 6), P.whiteSoft, 0.065, 0.23, 0.0, -0.1, 0, -0.15),
      makeMesh(THREE, new THREE.BoxGeometry(0.055, 0.24, 0.08), P.creamFur, 0, 0.07, -0.09, 0.22, 0, 0)
    );
    addEyePair(THREE, P, head, P.eyeSky, 0.078, 0.145, 0.11, 0.026);
    g.add(head);

    // Articulated Angel Wings
    const wingGeo = new THREE.BoxGeometry(0.28, 0.22, 0.04);
    const wingFeatherGeo = new THREE.ConeGeometry(0.075, 0.26, 6);
    const makeWing = (side, name) => {
      const wg = new THREE.Group();
      wg.name = name;
      wg.position.set(side * 0.13, y0 + 0.44, -0.02);
      wg.add(
        makeMesh(THREE, wingGeo, P.whiteSoft, side * 0.15, 0.08, -0.06, -0.2, side * -0.4, side * 0.32),
        makeMesh(THREE, wingFeatherGeo, P.creamFur, side * 0.24, 0.19, -0.10, -0.3, 0, side * -0.55)
      );
      return wg;
    };
    g.add(makeWing(-1, "wingL"), makeWing(1, "wingR"));

    // Golden Jousting Lance
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0.20, y0 + 0.42, 0.14);
    weapon.rotation.x = 0.22;
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.012, 0.018, 0.62, 8), P.gold, 0, 0.14, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.042, 0.16, 8), P.gold, 0, 0.50, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildTreehouseGolem(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.36, true);

    // Flared tree-trunk body + roots around 360°
    const trunkPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.25, 0.12),
      new THREE.Vector2(0.22, 0.48),
      new THREE.Vector2(0.27, 0.58),
      new THREE.Vector2(0.27, 0.69),
      new THREE.Vector2(0.20, 0.69),
      new THREE.Vector2(0.20, 0.60),
      new THREE.Vector2(0.0, 0.60)
    ];
    g.add(makeMesh(THREE, new THREE.LatheGeometry(trunkPts, 18), P.woodDark, 0, y0, 0));

    // Battlement crenellations + mossy canopy rim + chimney
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(makeMesh(THREE, new THREE.BoxGeometry(0.11, 0.10, 0.09), P.woodMid, Math.sin(a) * 0.22, y0 + 0.72, Math.cos(a) * 0.22, 0, a, 0));
      g.add(makeMesh(THREE, new THREE.SphereGeometry(0.085, 8, 8), P.moss, Math.sin(a + 0.5) * 0.24, y0 + 0.58, Math.cos(a + 0.5) * 0.24));
    }
    const chimney = makeMesh(THREE, new THREE.CylinderGeometry(0.048, 0.056, 0.16, 8), P.woodMid, -0.11, y0 + 0.76, -0.06);
    g.add(chimney);

    // Front wooden door (hinged to swing open during castling!) + glowing amber windows
    const doorPivot = new THREE.Group();
    doorPivot.name = "doorGroup";
    doorPivot.position.set(-0.075, y0 + 0.16, 0.23);
    doorPivot.add(makeMesh(THREE, new THREE.BoxGeometry(0.15, 0.24, 0.03), P.woodMid, 0.075, 0, 0));
    g.add(doorPivot);

    g.add(
      makeMesh(THREE, new THREE.BoxGeometry(0.085, 0.11, 0.03), P.amberGlow, -0.08, y0 + 0.44, 0.22),
      makeMesh(THREE, new THREE.BoxGeometry(0.085, 0.11, 0.03), P.amberGlow, 0.08, y0 + 0.44, 0.22)
    );

    // Yellow rooftop banner flag
    const flagGroup = new THREE.Group();
    flagGroup.name = "flagGroup";
    flagGroup.position.set(0, y0 + 0.70, 0);
    flagGroup.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), P.gold, 0, 0.06, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.18, 0.10, 0.018), P.flagYellow, 0.09, 0.13, 0)
    );
    g.add(flagGroup);
    return g;
  }

  function buildHedgehogWarrior(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.31, true);

    const body = makeMesh(THREE, new THREE.SphereGeometry(0.19, 16, 12), P.hedgeBody, 0, y0 + 0.21, 0.02);
    body.scale.set(1.0, 1.05, 0.95);
    g.add(body);

    // 3D spiky brown quills wrapping the entire back (-Z)
    const quillGeo = new THREE.ConeGeometry(0.055, 0.17, 6);
    for (let row = 0; row < 3; row++) {
      for (let col = -2; col <= 2; col++) {
        const yaw = col * 0.42;
        const pitch = -0.7 - row * 0.35;
        const q = makeMesh(
          THREE,
          quillGeo,
          P.hedgeQuill,
          Math.sin(yaw) * 0.16,
          y0 + 0.16 + row * 0.10,
          -Math.cos(yaw) * 0.17,
          pitch,
          yaw,
          0
        );
        g.add(q);
      }
    }

    // Head + tilted acorn cap helmet
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.43, 0.04);
    head.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.155, 16, 12), P.hedgeBody, 0, 0, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.026, 8, 8), P.woodDark, 0, -0.02, 0.155)
    );
    addEyePair(THREE, P, head, P.eyeDark, 0.06, 0.025, 0.132, 0.026);

    const hat = new THREE.Group();
    hat.name = "hatGroup";
    hat.position.set(0, 0.11, -0.01);
    hat.rotation.z = 0.08;
    hat.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), P.woodMid, 0, 0, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.022, 0.026, 0.07, 8), P.woodDark, 0, 0.175, 0)
    );
    head.add(hat);
    g.add(head);

    // Shield + Spear
    const shield = new THREE.Group();
    shield.name = "shieldGroup";
    shield.position.set(0.18, y0 + 0.24, 0.13);
    shield.rotation.y = 0.45;
    shield.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.13, 0.13, 0.032, 16), P.woodMid, 0, 0, 0, Math.PI / 2, 0, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.128, 0.016, 6, 16), P.gold, 0, 0, 0.01)
    );
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(-0.19, y0 + 0.28, 0.12);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), P.woodDark, 0, 0.02, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.045, 0.13, 6), P.silver, 0, 0.30, 0)
    );
    g.add(shield, weapon);
    return g;
  }

  // ---------- BLACK 6: MIDNIGHT SHADOW GUARDIANS ----------

  function buildShadowDragon(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.37, false);

    // Dragon body + plated belly + spiked curving tail
    const torso = makeMesh(THREE, new THREE.SphereGeometry(0.22, 18, 14), P.dragonScale, 0, y0 + 0.28, 0);
    torso.scale.set(0.96, 1.18, 0.90);
    const belly = makeMesh(THREE, new THREE.SphereGeometry(0.155, 14, 10), P.dragonBelly, 0, y0 + 0.25, 0.085);
    const tail = makeMesh(THREE, new THREE.ConeGeometry(0.085, 0.40, 10), P.dragonScale, 0, y0 + 0.15, -0.25, -0.82, 0, 0);
    const footL = makeMesh(THREE, new THREE.SphereGeometry(0.072, 10, 8), P.dragonScale, -0.14, y0 + 0.06, 0.15);
    const footR = makeMesh(THREE, new THREE.SphereGeometry(0.072, 10, 8), P.dragonScale, 0.14, y0 + 0.06, 0.15);
    g.add(torso, belly, tail, footL, footR);

    // Crystal greatsword gripped upright in front
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0, y0 + 0.27, 0.23);
    weapon.add(
      makeMesh(THREE, new THREE.BoxGeometry(0.065, 0.38, 0.028), P.purpleGlow, 0, -0.01, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.20, 0.036, 0.045), P.darkIron, 0, 0.18, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.024, 0.024, 0.11, 8), P.darkIron, 0, 0.24, 0)
    );
    g.add(weapon);

    // Articulated Leathery Wings
    const wingGeo = new THREE.BoxGeometry(0.32, 0.26, 0.035);
    const makeWing = (side, name) => {
      const wg = new THREE.Group();
      wg.name = name;
      wg.position.set(side * 0.16, y0 + 0.42, -0.10);
      wg.add(
        makeMesh(THREE, wingGeo, P.dragonWing, side * 0.16, 0.06, -0.06, -0.15, side * -0.45, side * 0.25),
        makeMesh(THREE, new THREE.ConeGeometry(0.04, 0.14, 6), P.dragonScale, side * 0.28, 0.21, -0.08, 0, 0, side * -0.4)
      );
      return wg;
    };
    g.add(makeWing(-1, "wingL"), makeWing(1, "wingR"));

    // Dragon Head + Horns + Obsidian Crown
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.72, 0.03);
    head.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.185, 16, 14), P.dragonScale, 0, 0, 0),
      makeMesh(THREE, new THREE.CapsuleGeometry(0.082, 0.12, 6, 10), P.dragonScale, 0, -0.035, 0.14, Math.PI * 0.45, 0, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.042, 0.19, 8), P.violetTrim, -0.12, 0.19, -0.04, -0.35, 0, 0.35),
      makeMesh(THREE, new THREE.ConeGeometry(0.042, 0.19, 8), P.violetTrim, 0.12, 0.19, -0.04, -0.35, 0, -0.35)
    );
    addEyePair(THREE, P, head, P.eyeViolet, 0.072, 0.035, 0.145, 0.032);

    const crown = new THREE.Group();
    crown.name = "crownGroup";
    crown.position.set(0, 0.19, 0.01);
    crown.add(makeMesh(THREE, new THREE.CylinderGeometry(0.145, 0.115, 0.10, 8), P.darkIron, 0, 0.04, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(makeMesh(THREE, new THREE.ConeGeometry(0.03, 0.09, 5), P.purpleGlow, Math.sin(a) * 0.125, 0.11, Math.cos(a) * 0.125));
    }
    head.add(crown);
    g.add(head);
    return g;
  }

  function buildBatCatSorceress(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, false);

    const gownPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.24, 0.24),
      new THREE.Vector2(0.145, 0.45),
      new THREE.Vector2(0.125, 0.56),
      new THREE.Vector2(0.0, 0.56)
    ];
    g.add(
      makeMesh(THREE, new THREE.LatheGeometry(gownPts, 24), P.batGown, 0, y0, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.14, 0.024, 8, 20), P.violetTrim, 0, y0 + 0.44, 0, Math.PI / 2, 0, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.025, 0.038, 0.34, 8), P.batCatFur, 0, y0 + 0.22, -0.26, -0.6, 0, 0)
    );

    // Bat Wings behind shoulders
    [-1, 1].forEach((side) => {
      const wg = new THREE.Group();
      wg.name = side < 0 ? "wingL" : "wingR";
      wg.position.set(side * 0.12, y0 + 0.48, -0.09);
      wg.add(makeMesh(THREE, new THREE.BoxGeometry(0.24, 0.18, 0.028), P.dragonWing, side * 0.12, 0.02, -0.04, 0, side * -0.45, side * 0.22));
      g.add(wg);
    });

    // Feline head + pointed cat ears + mini crown
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.68, 0.02);
    head.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.175, 16, 14), P.batCatFur, 0, 0, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.068, 0.14, 6), P.batCatFur, -0.11, 0.17, 0.01, 0, 0, 0.24),
      makeMesh(THREE, new THREE.ConeGeometry(0.068, 0.14, 6), P.batCatFur, 0.11, 0.17, 0.01, 0, 0, -0.24),
      makeMesh(THREE, new THREE.CylinderGeometry(0.06, 0.07, 0.05, 8), P.gold, 0, 0.18, 0.02)
    );
    addEyePair(THREE, P, head, P.eyeGold, 0.068, 0.015, 0.145, 0.03);
    g.add(head);

    // Crescent Moon Wand
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0.24, y0 + 0.42, 0.12);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8), P.darkIron, 0, 0.14, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.075, 0.02, 8, 16, Math.PI * 1.35), P.silver, 0, 0.52, 0, 0, 0, Math.PI * 0.4),
      makeMesh(THREE, new THREE.SphereGeometry(0.042, 10, 8), P.purpleGlow, 0, 0.52, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildHoodedOwl(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.34, false);

    // Dark cloak body + glowing spellbook
    const cloakPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.24, 0.32),
      new THREE.Vector2(0.18, 0.52),
      new THREE.Vector2(0.0, 0.52)
    ];
    g.add(
      makeMesh(THREE, new THREE.LatheGeometry(cloakPts, 18), P.hoodOwlCloth, 0, y0, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.14, 0.18, 0.05), P.dragonScale, -0.10, y0 + 0.30, 0.18, 0.15, 0.25, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.10, 0.14, 0.055), P.purpleGlow, -0.10, y0 + 0.30, 0.19, 0.15, 0.25, 0)
    );

    // Swivelable Owl Head + Pointed Bishop Mitre Hood
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.56, 0.01);
    head.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.175, 16, 12), P.hoodOwlCloth, 0, 0, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.12, 12, 10), P.dragonScale, 0, -0.01, 0.075),
      makeMesh(THREE, new THREE.ConeGeometry(0.032, 0.075, 6), P.darkIron, 0, -0.02, 0.185, Math.PI / 2, 0, 0)
    );
    addEyePair(THREE, P, head, P.eyeGold, 0.062, 0.025, 0.145, 0.028);

    const mitrePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.135, 0.13),
      new THREE.Vector2(0.075, 0.28),
      new THREE.Vector2(0.0, 0.31)
    ];
    const hat = new THREE.Group();
    hat.name = "hatGroup";
    hat.position.set(0, 0.11, -0.01);
    hat.add(
      makeMesh(THREE, new THREE.LatheGeometry(mitrePts, 16), P.hoodOwlCloth, 0, 0, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.024, 0.10, 0.02), P.silver, 0, 0.15, 0.115),
      makeMesh(THREE, new THREE.BoxGeometry(0.072, 0.024, 0.02), P.silver, 0, 0.17, 0.115)
    );
    head.add(hat);
    g.add(head);

    // Amethyst Crystal Staff
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(0.24, y0 + 0.35, 0.11);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.018, 0.018, 0.64, 8), P.darkIron, 0, 0.06, 0),
      makeMesh(THREE, new THREE.OctahedronGeometry(0.068, 0), P.purpleGlow, 0, 0.42, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildGargoyleSteed(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, false);

    // Armored stone gargoyle stance
    const torso = makeMesh(THREE, new THREE.CapsuleGeometry(0.145, 0.22, 8, 12), P.gargoyleStone, 0, y0 + 0.28, 0);
    const chestPlate = makeMesh(THREE, new THREE.BoxGeometry(0.24, 0.20, 0.18), P.darkIron, 0, y0 + 0.33, 0.06);
    const legL = makeMesh(THREE, new THREE.CapsuleGeometry(0.052, 0.16, 6, 8), P.gargoyleStone, -0.11, y0 + 0.11, 0.02);
    const legR = makeMesh(THREE, new THREE.CapsuleGeometry(0.052, 0.16, 6, 8), P.gargoyleStone, 0.11, y0 + 0.11, 0.02);
    const tail = makeMesh(THREE, new THREE.ConeGeometry(0.06, 0.28, 8), P.gargoyleStone, 0, y0 + 0.15, -0.22, -0.7, 0, 0);
    g.add(torso, chestPlate, legL, legR, tail);

    // Stone Gargoyle Wings
    [-1, 1].forEach((side) => {
      const wg = new THREE.Group();
      wg.name = side < 0 ? "wingL" : "wingR";
      wg.position.set(side * 0.14, y0 + 0.42, -0.09);
      wg.add(makeMesh(THREE, new THREE.BoxGeometry(0.26, 0.22, 0.04), P.gargoyleStone, side * 0.13, 0.05, -0.05, -0.15, side * -0.45, side * 0.28));
      g.add(wg);
    });

    // Head + stone horns
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.60, 0.04);
    head.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.16, 14, 12), P.gargoyleStone, 0, 0, 0),
      makeMesh(THREE, new THREE.CapsuleGeometry(0.068, 0.10, 6, 8), P.gargoyleStone, 0, -0.03, 0.12, Math.PI * 0.45, 0, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.035, 0.13, 6), P.darkIron, -0.10, 0.14, -0.02, -0.2, 0, 0.35),
      makeMesh(THREE, new THREE.ConeGeometry(0.035, 0.13, 6), P.darkIron, 0.10, 0.14, -0.02, -0.2, 0, -0.35)
    );
    addEyePair(THREE, P, head, P.eyeViolet, 0.065, 0.03, 0.132, 0.028);
    g.add(head);

    // Dark Halberd / Spear
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(-0.22, y0 + 0.36, 0.13);
    weapon.rotation.x = 0.15;
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), P.darkIron, 0, 0.10, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.045, 0.16, 6), P.silver, 0, 0.48, 0)
    );
    g.add(weapon);
    return g;
  }

  function buildObsidianFortress(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.36, false);

    // Octagonal dark stone tower
    const tower = makeMesh(THREE, new THREE.CylinderGeometry(0.24, 0.28, 0.56, 8), P.obsidianWall, 0, y0 + 0.28, 0);
    const crownRim = makeMesh(THREE, new THREE.CylinderGeometry(0.28, 0.24, 0.10, 8), P.obsidianWall, 0, y0 + 0.58, 0);
    g.add(tower, crownRim);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(makeMesh(THREE, new THREE.BoxGeometry(0.11, 0.09, 0.08), P.obsidianWall, Math.sin(a) * 0.23, y0 + 0.66, Math.cos(a) * 0.23, 0, a, 0));
    }

    // Iron portcullis gate (animated upward during castling!) + amethyst gate crystal
    const door = new THREE.Group();
    door.name = "doorGroup";
    door.position.set(0, y0 + 0.14, 0.245);
    door.add(makeMesh(THREE, new THREE.BoxGeometry(0.15, 0.24, 0.03), P.darkIron, 0, 0, 0));
    g.add(door);

    const crystal = makeMesh(THREE, new THREE.OctahedronGeometry(0.075, 0), P.purpleGlow, 0, y0 + 0.40, 0.245);
    crystal.name = "crystalMesh";
    crystal.scale.set(0.85, 1.35, 0.65);
    g.add(crystal);

    // Perched roof mini-gargoyle sentinel
    const gargTop = new THREE.Group();
    gargTop.name = "gargoyleTop";
    gargTop.position.set(0, y0 + 0.67, 0.02);
    gargTop.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.09, 10, 10), P.gargoyleStone, 0, 0.04, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.24, 0.09, 0.03), P.dragonWing, 0, 0.08, -0.05),
      makeMesh(THREE, new THREE.SphereGeometry(0.068, 10, 8), P.gargoyleStone, 0, 0.14, 0.04)
    );
    addEyePair(THREE, P, gargTop, P.eyeViolet, 0.03, 0.145, 0.095, 0.014);
    g.add(gargTop);
    return g;
  }

  function buildShadowKitten(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.31, false);

    g.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.175, 16, 12), P.kittenFur, 0, y0 + 0.19, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.022, 0.032, 0.24, 8), P.kittenFur, 0, y0 + 0.18, -0.20, -0.7, 0, 0)
    );

    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, y0 + 0.42, 0.02);
    head.add(makeMesh(THREE, new THREE.SphereGeometry(0.16, 16, 12), P.kittenFur, 0, 0, 0));
    addEyePair(THREE, P, head, P.eyeViolet, 0.058, -0.005, 0.135, 0.03);

    // Oversized Viking Helmet + Twin Curved Silver Horns
    const hat = new THREE.Group();
    hat.name = "hatGroup";
    hat.position.set(0, 0.06, 0);
    hat.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), P.darkIron, 0, 0, 0),
      makeMesh(THREE, new THREE.TorusGeometry(0.168, 0.018, 6, 16), P.silver, 0, 0.01, 0, Math.PI / 2, 0, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.038, 0.15, 8), P.silver, -0.17, 0.10, 0, 0, 0, 0.55),
      makeMesh(THREE, new THREE.ConeGeometry(0.038, 0.15, 8), P.silver, 0.17, 0.10, 0, 0, 0, -0.55)
    );
    head.add(hat);
    g.add(head);

    // Kite shield + tall steel spear
    const shield = new THREE.Group();
    shield.name = "shieldGroup";
    shield.position.set(0.18, y0 + 0.22, 0.13);
    shield.rotation.y = 0.42;
    shield.add(
      makeMesh(THREE, new THREE.BoxGeometry(0.18, 0.23, 0.03), P.darkIron, 0, 0, 0),
      makeMesh(THREE, new THREE.OctahedronGeometry(0.045, 0), P.purpleGlow, 0, 0.02, 0.02)
    );
    const weapon = new THREE.Group();
    weapon.name = "weaponGroup";
    weapon.position.set(-0.18, y0 + 0.28, 0.11);
    weapon.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8), P.darkIron, 0, 0.04, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.046, 0.14, 6), P.silver, 0, 0.36, 0)
    );
    g.add(shield, weapon);
    return g;
  }

  function createRasenganOrb(THREE, P, { scale = 1, shuriken = false, isChidori = false } = {}) {
    const wrap = new THREE.Group();
    wrap.name = isChidori ? "chidoriGroup" : "rasenganGroup";
    wrap.visible = false;
    wrap.scale.setScalar(scale);

    const coreMat = isChidori ? P.chidoriCore : P.rasenganCore;
    const shellMat = isChidori ? P.chidoriShell : P.rasenganShell;
    const ringMat = isChidori ? P.purpleGlow : P.rasenganRing;

    wrap.add(
      makeMesh(THREE, new THREE.SphereGeometry(0.11, 14, 12), coreMat, 0, 0, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.175, 16, 14), shellMat, 0, 0, 0)
    );

    const ring1 = makeMesh(THREE, new THREE.TorusGeometry(0.20, 0.016, 8, 24), ringMat, 0, 0, 0, 0.6, 0.2, 0);
    ring1.name = "rasenganRing1";
    const ring2 = makeMesh(THREE, new THREE.TorusGeometry(0.22, 0.014, 8, 24), ringMat, 0, 0, 0, -0.7, 0.9, 0.4);
    ring2.name = "rasenganRing2";
    wrap.add(ring1, ring2);

    if (shuriken) {
      const blades = new THREE.Group();
      blades.name = "shurikenBlades";
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const b = makeMesh(THREE, new THREE.ConeGeometry(0.08, 0.26, 4), ringMat, Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22);
        b.rotation.z = -Math.PI / 2;
        b.rotation.y = -ang;
        blades.add(b);
      }
      wrap.add(blades);
    }
    return wrap;
  }

  function addShinobiHair(THREE, head, mat, style) {
    if (style === "naruto" || style === "minato") {
      const spikes = style === "minato" ? 10 : 8;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const len = style === "minato" ? 0.16 : 0.13;
        const s = makeMesh(
          THREE,
          new THREE.ConeGeometry(0.048, len, 6),
          mat,
          Math.sin(a) * 0.11,
          0.11 + (i % 2) * 0.03,
          Math.cos(a) * 0.10,
          Math.cos(a) * 0.85,
          0,
          -Math.sin(a) * 0.85
        );
        head.add(s);
      }
      // Top crown spikes
      head.add(
        makeMesh(THREE, new THREE.ConeGeometry(0.052, 0.14, 6), mat, 0, 0.18, -0.02, -0.3, 0, 0),
        makeMesh(THREE, new THREE.ConeGeometry(0.042, 0.12, 6), mat, -0.06, 0.15, 0.07, 0.55, 0, 0.35),
        makeMesh(THREE, new THREE.ConeGeometry(0.042, 0.12, 6), mat, 0.06, 0.15, 0.07, 0.55, 0, -0.35)
      );
      return;
    }
    if (style === "kakashi") {
      head.add(makeMesh(THREE, new THREE.SphereGeometry(0.145, 12, 10), mat, 0, 0.04, -0.02));
      for (let i = 0; i < 6; i++) {
        head.add(
          makeMesh(THREE, new THREE.ConeGeometry(0.055, 0.19, 6), mat, -0.04 + i * 0.025, 0.17, -0.02 + (i % 2) * 0.03, -0.35, 0, -0.52)
        );
      }
      return;
    }
    if (style === "uchiha" || style === "pain") {
      head.add(makeMesh(THREE, new THREE.SphereGeometry(0.145, 12, 10), mat, 0, 0.03, -0.025));
      for (let i = 0; i < 7; i++) {
        const a = -1.2 + i * 0.4;
        head.add(
          makeMesh(THREE, new THREE.ConeGeometry(0.046, 0.15, 6), mat, Math.sin(a) * 0.12, 0.11, -0.08 + Math.cos(a) * 0.04, -0.9, 0, -Math.sin(a) * 0.6)
        );
      }
    }
  }

  function buildShinobiPiece(THREE, P, cfg) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, cfg.baseRadius || 0.33, cfg.isWhite);

    const torso = new THREE.Group();
    torso.name = "torsoGroup";
    torso.position.set(0, y0, 0);

    // Legs + shinobi sandals
    torso.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.05, 0.045, 0.16, 10), cfg.pantsMat, -0.07, 0.08, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.05, 0.045, 0.16, 10), cfg.pantsMat, 0.07, 0.08, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.08, 0.04, 0.12), P.narutoBlack, -0.07, 0.02, 0.02),
      makeMesh(THREE, new THREE.BoxGeometry(0.08, 0.04, 0.12), P.narutoBlack, 0.07, 0.02, 0.02)
    );

    // Main tunic / jacket or cloak
    const bodyHeight = cfg.isCloak ? 0.38 : 0.30;
    const bodyY = cfg.isCloak ? 0.31 : 0.29;
    torso.add(
      makeMesh(
        THREE,
        new THREE.CylinderGeometry(0.115, cfg.isCloak ? 0.20 : 0.135, bodyHeight, 14),
        cfg.coatMat,
        0,
        bodyY,
        0
      )
    );

    // Iconic visual accents: Akatsuki red clouds, Hokage flames, Kurama chakra collar
    if (cfg.akatsukiClouds) {
      torso.add(
        makeMesh(THREE, new THREE.TorusGeometry(0.13, 0.026, 8, 16), cfg.coatMat, 0, 0.49, -0.01, Math.PI / 2, 0, 0),
        makeMesh(THREE, new THREE.SphereGeometry(0.044, 8, 8), P.akatsukiCloud, -0.08, 0.32, 0.145),
        makeMesh(THREE, new THREE.SphereGeometry(0.042, 8, 8), P.akatsukiCloud, 0.09, 0.22, 0.155),
        makeMesh(THREE, new THREE.SphereGeometry(0.046, 8, 8), P.akatsukiCloud, 0.02, 0.34, -0.155)
      );
    } else if (cfg.hokageCloak) {
      // Red flame hem & gold Hokage sash
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        torso.add(
          makeMesh(THREE, new THREE.ConeGeometry(0.045, 0.13, 5), P.hokageRed, Math.sin(a) * 0.175, 0.17, Math.cos(a) * 0.175)
        );
      }
      torso.add(makeMesh(THREE, new THREE.TorusGeometry(0.125, 0.022, 8, 16), P.hokageRed, 0, 0.48, 0, Math.PI / 2, 0, 0));
    } else if (cfg.kuramaAura) {
      // Kurama glowing chakra tails & collar magatama
      torso.add(makeMesh(THREE, new THREE.TorusGeometry(0.125, 0.022, 8, 16), P.kuramaGold, 0, 0.46, 0, Math.PI / 2, 0, 0));
      for (let t = -1; t <= 1; t++) {
        torso.add(
          makeMesh(THREE, new THREE.ConeGeometry(0.048, 0.34, 6), P.kuramaGold, t * 0.09, 0.30, -0.18, -0.85, t * 0.35, 0)
        );
      }
    } else if (cfg.jouninVest) {
      torso.add(makeMesh(THREE, new THREE.CylinderGeometry(0.125, 0.14, 0.24, 12), P.konohaGreen, 0, 0.31, 0));
    } else {
      // Naruto black shoulder trim + swirl badge
      torso.add(
        makeMesh(THREE, new THREE.CylinderGeometry(0.122, 0.125, 0.08, 12), P.narutoBlack, 0, 0.40, 0),
        makeMesh(THREE, new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), P.hokageRed, 0, 0.31, -0.135, Math.PI / 2, 0, 0)
      );
    }

    // Articulated Head Group
    const head = new THREE.Group();
    head.name = "headGroup";
    head.position.set(0, 0.56, 0.01);
    head.add(makeMesh(THREE, new THREE.SphereGeometry(0.14, 16, 12), P.skinPeach, 0, 0, 0));

    if (cfg.tobiMask) {
      head.add(
        makeMesh(THREE, new THREE.SphereGeometry(0.146, 16, 12), P.tobiMask, 0, 0, 0.008),
        makeMesh(THREE, new THREE.TorusGeometry(0.075, 0.012, 6, 18), P.akatsukiCoat, 0.02, 0.01, 0.132),
        makeMesh(THREE, new THREE.SphereGeometry(0.022, 8, 8), P.sharinganGlow, 0.042, 0.015, 0.142)
      );
    } else {
      const eyeMat = cfg.eyeMat || P.eyeSky;
      if (cfg.kakashiMask) {
        head.add(
          makeMesh(THREE, new THREE.CylinderGeometry(0.142, 0.132, 0.11, 14), P.kakashiMask, 0, -0.045, 0.006),
          makeMesh(THREE, new THREE.SphereGeometry(0.02, 8, 8), P.sharinganGlow, -0.045, 0.018, 0.132),
          makeMesh(THREE, new THREE.SphereGeometry(0.018, 8, 8), P.eyeDark, 0.045, 0.018, 0.132)
        );
      } else {
        addEyePair(THREE, P, head, eyeMat, 0.048, 0.01, 0.128, 0.022);
      }
      // Hitai-ate Ninja Headband (Konoha silver plate)
      head.add(
        makeMesh(THREE, new THREE.TorusGeometry(0.142, 0.018, 8, 22), cfg.bandClothMat || P.narutoBlack, 0, 0.065, 0, Math.PI / 2, 0, 0),
        makeMesh(THREE, new THREE.BoxGeometry(0.12, 0.046, 0.025), P.silver, 0, 0.068, 0.138)
      );
    }

    if (cfg.hokageHat) {
      const crown = new THREE.Group();
      crown.name = "crownGroup";
      crown.position.set(0, 0.14, 0);
      crown.add(
        makeMesh(THREE, new THREE.ConeGeometry(0.24, 0.14, 16), P.hokageRed, 0, 0.04, 0),
        makeMesh(THREE, new THREE.CylinderGeometry(0.12, 0.13, 0.07, 14), P.hokageWhite, 0, -0.01, 0),
        makeMesh(THREE, new THREE.BoxGeometry(0.06, 0.05, 0.02), P.gold, 0, 0.02, 0.13)
      );
      head.add(crown);
    }

    if (cfg.kasaHat) {
      const hat = new THREE.Group();
      hat.name = "hatGroup";
      hat.position.set(0, 0.13, 0);
      hat.add(makeMesh(THREE, new THREE.ConeGeometry(0.23, 0.12, 16), P.creamFur, 0, 0.03, 0));
      head.add(hat);
    }

    addShinobiHair(THREE, head, cfg.hairMat, cfg.hairStyle);
    torso.add(head);

    // Articulated Arms (pivoted at shoulder for Naruto Run & Rasengan Thrust!)
    const armL = new THREE.Group();
    armL.name = "armL";
    armL.position.set(0.145, 0.40, 0);
    armL.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.036, 0.032, 0.21, 8), cfg.sleeveMat, 0.01, -0.09, 0.02, -0.25, 0, -0.18),
      makeMesh(THREE, new THREE.SphereGeometry(0.034, 8, 8), P.skinPeach, 0.025, -0.19, 0.05)
    );

    const armR = new THREE.Group();
    armR.name = "armR";
    armR.position.set(-0.145, 0.40, 0);
    armR.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.036, 0.032, 0.21, 8), cfg.sleeveMat, -0.01, -0.09, 0.02, -0.25, 0, 0.18),
      makeMesh(THREE, new THREE.SphereGeometry(0.034, 8, 8), P.skinPeach, -0.025, -0.19, 0.05)
    );

    // Attach Rasengan (Konoha/Naruto) or Chidori (Akatsuki) in right hand!
    const jutsuOrb = createRasenganOrb(THREE, P, {
      scale: cfg.rasenganScale || 1.0,
      shuriken: Boolean(cfg.rasenshuriken),
      isChidori: !cfg.isWhite
    });
    jutsuOrb.position.set(-0.02, -0.18, 0.16);
    armR.add(jutsuOrb);

    if (cfg.hasKunai) {
      const wpn = new THREE.Group();
      wpn.name = "weaponGroup";
      wpn.position.set(0.025, -0.18, 0.11);
      wpn.add(
        makeMesh(THREE, new THREE.ConeGeometry(0.024, 0.15, 4), P.kunaiMetal, 0, 0, 0.04, Math.PI / 2, 0, 0),
        makeMesh(THREE, new THREE.TorusGeometry(0.02, 0.006, 6, 12), P.gold, 0, 0, -0.05)
      );
      armL.add(wpn);
    }

    if (cfg.hasSword) {
      const wpn = new THREE.Group();
      wpn.name = "weaponGroup";
      wpn.position.set(0.02, -0.17, 0.08);
      wpn.add(
        makeMesh(THREE, new THREE.BoxGeometry(0.018, 0.022, 0.42), P.silver, 0, 0.02, 0.16),
        makeMesh(THREE, new THREE.CylinderGeometry(0.025, 0.025, 0.015, 8), P.gold, 0, 0.02, -0.03)
      );
      armL.add(wpn);
    }

    torso.add(armL, armR);
    g.add(torso);
    return g;
  }

  function buildKonohaTower(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, true);
    g.add(
      makeMesh(THREE, new THREE.BoxGeometry(0.38, 0.44, 0.38), P.hokageWhite, 0, y0 + 0.22, 0),
      makeMesh(THREE, new THREE.BoxGeometry(0.44, 0.08, 0.44), P.hokageRed, 0, y0 + 0.46, 0),
      makeMesh(THREE, new THREE.ConeGeometry(0.34, 0.22, 4), P.konohaGreen, 0, y0 + 0.60, 0, 0, Math.PI / 4, 0),
      makeMesh(THREE, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), P.narutoOrange, 0, y0 + 0.32, 0.20, Math.PI / 2, 0, 0)
    );
    const door = new THREE.Group();
    door.name = "doorGroup";
    door.position.set(-0.075, y0 + 0.11, 0.195);
    door.add(makeMesh(THREE, new THREE.BoxGeometry(0.15, 0.22, 0.025), P.woodDark, 0.075, 0, 0));
    g.add(door);

    // Hidden Rasengan orb on roof sentinel arm so even Rook capture fires Rasengan!
    const armR = new THREE.Group();
    armR.name = "armR";
    armR.position.set(0, y0 + 0.46, 0.18);
    const orb = createRasenganOrb(THREE, P, { scale: 1.15 });
    orb.position.set(0, 0.04, 0.16);
    armR.add(orb);
    g.add(armR);
    return g;
  }

  function buildAkatsukiTower(THREE, P) {
    const g = new THREE.Group();
    const y0 = addTurnedBase(THREE, P, g, 0.35, false);
    g.add(
      makeMesh(THREE, new THREE.CylinderGeometry(0.22, 0.26, 0.50, 8), P.akatsukiCoat, 0, y0 + 0.25, 0),
      makeMesh(THREE, new THREE.SphereGeometry(0.065, 10, 10), P.akatsukiCloud, 0, y0 + 0.28, 0.23),
      makeMesh(THREE, new THREE.ConeGeometry(0.26, 0.20, 6), P.darkIron, 0, y0 + 0.60, 0)
    );
    const crystal = makeMesh(THREE, new THREE.OctahedronGeometry(0.075, 0), P.sharinganGlow, 0, y0 + 0.72, 0);
    crystal.name = "crystalMesh";
    g.add(crystal);

    const door = new THREE.Group();
    door.name = "doorGroup";
    door.position.set(0, y0 + 0.12, 0.25);
    door.add(makeMesh(THREE, new THREE.BoxGeometry(0.15, 0.22, 0.025), P.darkIron, 0, 0, 0));
    g.add(door);

    const armR = new THREE.Group();
    armR.name = "armR";
    armR.position.set(0, y0 + 0.42, 0.20);
    const orb = createRasenganOrb(THREE, P, { scale: 1.1, isChidori: true });
    orb.position.set(0, 0.04, 0.16);
    armR.add(orb);
    g.add(armR);
    return g;
  }

  const NARUTO_BUILDERS = {
    wK: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: true,
        baseRadius: 0.36,
        isCloak: true,
        hokageCloak: true,
        hokageHat: true,
        coatMat: P.hokageWhite,
        sleeveMat: P.hokageWhite,
        pantsMat: P.narutoBlack,
        hairMat: P.narutoYellow,
        hairStyle: "naruto",
        eyeMat: P.eyeSky,
        rasenganScale: 1.35
      }),
    wQ: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: true,
        baseRadius: 0.34,
        kuramaAura: true,
        coatMat: P.narutoOrange,
        sleeveMat: P.narutoOrange,
        pantsMat: P.narutoBlack,
        hairMat: P.narutoYellow,
        hairStyle: "naruto",
        eyeMat: P.kuramaGold,
        rasenganScale: 1.2,
        rasenshuriken: true
      }),
    wB: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: true,
        baseRadius: 0.32,
        jouninVest: true,
        kakashiMask: true,
        coatMat: P.narutoBlack,
        sleeveMat: P.narutoBlack,
        pantsMat: P.narutoBlack,
        hairMat: P.kakashiHair,
        hairStyle: "kakashi",
        rasenganScale: 1.05
      }),
    wN: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: true,
        baseRadius: 0.33,
        isCloak: true,
        hokageCloak: true,
        hasKunai: true,
        coatMat: P.hokageWhite,
        sleeveMat: P.hokageWhite,
        pantsMat: P.narutoBlack,
        hairMat: P.narutoYellow,
        hairStyle: "minato",
        eyeMat: P.eyeSky,
        rasenganScale: 1.15
      }),
    wR: buildKonohaTower,
    wP: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: true,
        baseRadius: 0.30,
        coatMat: P.narutoOrange,
        sleeveMat: P.narutoOrange,
        pantsMat: P.narutoOrange,
        hairMat: P.narutoYellow,
        hairStyle: "naruto",
        eyeMat: P.eyeSky,
        rasenganScale: 0.92
      }),
    bK: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: false,
        baseRadius: 0.36,
        isCloak: true,
        akatsukiClouds: true,
        coatMat: P.akatsukiCoat,
        sleeveMat: P.akatsukiCoat,
        pantsMat: P.akatsukiCoat,
        hairMat: P.painHair,
        hairStyle: "pain",
        eyeMat: P.rinneganGlow,
        bandClothMat: P.akatsukiCoat,
        rasenganScale: 1.3
      }),
    bQ: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: false,
        baseRadius: 0.34,
        isCloak: true,
        akatsukiClouds: true,
        hasSword: true,
        coatMat: P.akatsukiCoat,
        sleeveMat: P.akatsukiCoat,
        pantsMat: P.akatsukiCoat,
        hairMat: P.uchihaHair,
        hairStyle: "uchiha",
        eyeMat: P.sharinganGlow,
        bandClothMat: P.akatsukiCoat,
        rasenganScale: 1.2
      }),
    bB: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: false,
        baseRadius: 0.32,
        isCloak: true,
        akatsukiClouds: true,
        tobiMask: true,
        coatMat: P.akatsukiCoat,
        sleeveMat: P.akatsukiCoat,
        pantsMat: P.akatsukiCoat,
        hairMat: P.uchihaHair,
        hairStyle: "uchiha",
        rasenganScale: 1.0
      }),
    bN: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: false,
        baseRadius: 0.33,
        isCloak: true,
        akatsukiClouds: true,
        hasSword: true,
        coatMat: P.akatsukiCoat,
        sleeveMat: P.akatsukiCoat,
        pantsMat: P.akatsukiCoat,
        hairMat: P.uchihaHair,
        hairStyle: "uchiha",
        eyeMat: P.sharinganGlow,
        rasenganScale: 1.1
      }),
    bR: buildAkatsukiTower,
    bP: (THREE, P) =>
      buildShinobiPiece(THREE, P, {
        isWhite: false,
        baseRadius: 0.30,
        isCloak: true,
        akatsukiClouds: true,
        kasaHat: true,
        coatMat: P.akatsukiCoat,
        sleeveMat: P.akatsukiCoat,
        pantsMat: P.akatsukiCoat,
        hairMat: P.uchihaHair,
        hairStyle: "uchiha",
        eyeMat: P.eyeDark,
        rasenganScale: 0.92
      })
  };

  const BUILDERS = {
    wK: buildLionCub,
    wQ: buildBunnySorceress,
    wB: buildOwlWizard,
    wN: buildPegasus,
    wR: buildTreehouseGolem,
    wP: buildHedgehogWarrior,
    bK: buildShadowDragon,
    bQ: buildBatCatSorceress,
    bB: buildHoodedOwl,
    bN: buildGargoyleSteed,
    bR: buildObsidianFortress,
    bP: buildShadowKitten
  };

  let cachedPalette = null;
  let cachedPaletteThree = null;
  const templateCache = new Map();

  function buildTemplate(THREE, key, theme = "sculpted") {
    const cacheKey = `${theme}:${key}`;
    if (templateCache.has(cacheKey)) return templateCache.get(cacheKey);
    if (!cachedPalette || cachedPaletteThree !== THREE) {
      cachedPalette = createPalette(THREE);
      cachedPaletteThree = THREE;
      templateCache.clear();
    }
    const table = theme === "naruto" ? NARUTO_BUILDERS : BUILDERS;
    const builder = table[key];
    if (!builder) return null;
    const meshGroup = builder(THREE, cachedPalette);
    templateCache.set(cacheKey, meshGroup);
    return meshGroup;
  }

  window.ChessPieces3D = {
    createPiece: (THREE, key, theme = "sculpted") => {
      const tpl = buildTemplate(THREE, key, theme);
      return tpl ? tpl.clone(true) : new THREE.Group();
    }
  };
})();
