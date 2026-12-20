window.ShidoLibs = {
  Chess: null,
  ethers: null,
  joinRoom: null,
  io: null,
  Three: null,
  ready: false,
  threeReady: false,
  error: null,
  threeError: null
};

async function loadExternalLibs() {
  const [coreRes, threeRes] = await Promise.allSettled([
    Promise.all([
      import("https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm"),
      import("https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm")
    ]),
    Promise.all([
      import("three"),
      import("three/addons/controls/OrbitControls.js"),
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/loaders/DRACOLoader.js"),
      import("three/addons/environments/RoomEnvironment.js")
    ])
  ]);

  if (coreRes.status === "fulfilled") {
    const [{ Chess }, { ethers }] = coreRes.value;
    window.ShidoLibs.Chess = Chess;
    window.ShidoLibs.ethers = ethers;
    window.ShidoLibs.ready = true;
  } else {
    console.error("Failed to load core CDN libraries:", coreRes.reason);
    window.ShidoLibs.error = coreRes.reason?.message || "Failed to load chess.js / ethers.js";
  }

  if (threeRes.status === "fulfilled") {
    const [THREE, { OrbitControls }, { GLTFLoader }, { DRACOLoader }, { RoomEnvironment }] = threeRes.value;
    window.ShidoLibs.Three = {
      THREE,
      OrbitControls,
      GLTFLoader,
      DRACOLoader,
      RoomEnvironment
    };
    window.ShidoLibs.threeReady = true;
  } else {
    console.error("Failed to load Three.js CDN:", threeRes.reason);
    window.ShidoLibs.threeError = threeRes.reason?.message || "Failed to load Three.js";
  }

  window.ShidoLibs.loadTrystero = async () => {
    if (window.ShidoLibs.joinRoom) return window.ShidoLibs.joinRoom;
    const mod = await import("https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm");
    window.ShidoLibs.joinRoom = mod.joinRoom;
    return mod.joinRoom;
  };

  window.ShidoLibs.loadSocketIO = async () => {
    if (window.ShidoLibs.io) return window.ShidoLibs.io;
    const mod = await import("https://cdn.jsdelivr.net/npm/socket.io-client@4.8.1/dist/socket.io.esm.min.js");
    window.ShidoLibs.io = mod.io || mod.default;
    return window.ShidoLibs.io;
  };

  window.dispatchEvent(new Event("shido-libs-ready"));
  if (window.ShidoLibs.threeReady) {
    window.dispatchEvent(new Event("shido-three-ready"));
  }
}

loadExternalLibs();
