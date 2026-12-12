// === KONFIGURASI NOMINAL GENERATOR ===
const ratedKva = 500;
const ratedVoltage = 400;

const state = {
  targetRpm: 1500,
  currentRpm: 1500,
  loadPct: 65,
  pf: 0.85,
  coolingPct: 100,
  poles: 4,
  ambientTemp: 32,

  freqHz: 50.0,
  voltageV: 400.0,
  activePowerKw: 276.25,
  apparentPowerKva: 325.0,
  currentAmp: 469.1,

  tempJw: 77.2,
  tempWinding: 70.4,
  pressLo: 4.28,
  pressBoost: 1.52,

  running: true,
  elapsedSec: 0
};

const historyTemp = [];
const historyPress = [];
const historyLoad = [];
const maxPoints = 90;

// === ELEMEN DOM ===
const rpmInput = document.getElementById("rpmInput");
const loadInput = document.getElementById("loadInput");
const pfInput = document.getElementById("pfInput");
const coolingInput = document.getElementById("coolingInput");
const poleInput = document.getElementById("poleInput");
const ambientInput = document.getElementById("ambientInput");
const loadSlider = document.getElementById("loadSlider");
const loadSliderVal = document.getElementById("loadSliderVal");

const toggleSimBtn = document.getElementById("toggleSimBtn");
const faultBtn = document.getElementById("faultBtn");
const resetBtn = document.getElementById("resetBtn");
const liveClock = document.getElementById("liveClock");

const camIsoBtn = document.getElementById("camIsoBtn");
const camEngineBtn = document.getElementById("camEngineBtn");
const camGenBtn = document.getElementById("camGenBtn");
const autoRotateBtn = document.getElementById("autoRotateBtn");

const statusCard = document.getElementById("statusCard");
const statusText = document.getElementById("statusText");
const valFreqVolt = document.getElementById("valFreqVolt");
const valPower = document.getElementById("valPower");
const valTemp = document.getElementById("valTemp");
const valPress = document.getElementById("valPress");
const valLoadPct = document.getElementById("valLoadPct");

const hudFreq = document.getElementById("hudFreq");
const hudVolt = document.getElementById("hudVolt");
const hudPower = document.getElementById("hudPower");
const hudTemp = document.getElementById("hudTemp");
const hudPress = document.getElementById("hudPress");

const trendCanvas = document.getElementById("trendCanvas");
const trendCtx = trendCanvas.getContext("2d");

// === INISIALISASI SCENE 3D (THREE.JS) ===
const threeContainer = document.getElementById("threeContainer");
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x090d16, 0.022);

const camera = new THREE.PerspectiveCamera(
  42,
  threeContainer.clientWidth / threeContainer.clientHeight,
  0.1,
  1000
);
camera.position.set(10.5, 6.8, 11.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(threeContainer.clientWidth, threeContainer.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
threeContainer.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.5, 0);

// Pencahayaan Studio Engine Room
scene.add(new THREE.AmbientLight(0x94a3b8, 0.65));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.0);
keyLight.position.set(10, 16, 12);
keyLight.castShadow = true;
scene.add(keyLight);

const rimLight = new THREE.PointLight(0x38bdf8, 1.2, 30);
rimLight.position.set(-8, 6, -6);
scene.add(rimLight);

const heatGlowLight = new THREE.PointLight(0xef4444, 0, 12);
heatGlowLight.position.set(-2.2, 3.2, 0);
scene.add(heatGlowLight);

// Lantai Engine Room & Grid Neon Halus
const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.7, metalness: 0.3 })
);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

const gridHelper = new THREE.GridHelper(32, 32, 0x0284c7, 0x1e293b);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

// === MEMBANGUN MODEL 3D GENSET DETAIL ===
const gensetGroup = new THREE.Group();
scene.add(gensetGroup);

// 1. Common Base Skid Frame + Anti-Vibration Mounts
const skidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
const baseSkid = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.42, 3.0), skidMat);
baseSkid.position.set(0, 0.32, 0);
baseSkid.castShadow = true;
gensetGroup.add(baseSkid);

const mountMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
[-4.2, -1.4, 1.4, 4.2].forEach((mx) => {
  [-1.2, 1.2].forEach((mz) => {
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.14, 16), mountMat);
    mount.position.set(mx, 0.07, mz);
    gensetGroup.add(mount);
  });
});

// 2. Radiator Pendingin di Ujung Depan (-X) + Kipas Berputar
const radiatorFrame = new THREE.Mesh(
  new THREE.BoxGeometry(0.65, 2.5, 2.3),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
);
radiatorFrame.position.set(-4.65, 1.75, 0);
gensetGroup.add(radiatorFrame);

const radiatorCore = new THREE.Mesh(
  new THREE.BoxGeometry(0.7, 2.0, 1.85),
  new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.8, roughness: 0.25 })
);
radiatorCore.position.set(-4.65, 1.75, 0);
gensetGroup.add(radiatorCore);

const coolingFanGroup = new THREE.Group();
coolingFanGroup.position.set(-5.05, 1.75, 0);
gensetGroup.add(coolingFanGroup);

for (let i = 0; i < 8; i++) {
  const fanBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.82, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25 })
  );
  fanBlade.rotation.x = (i * Math.PI) / 4;
  fanBlade.rotation.y = 0.35;
  coolingFanGroup.add(fanBlade);
}

// 3. Blok Mesin Diesel 6-Silinder (-X hingga Tengah)
const engineMat = new THREE.MeshStandardMaterial({
  color: 0x0369a1,
  metalness: 0.65,
  roughness: 0.35,
  emissive: 0x000000
});
const crankcase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.75, 1.95), engineMat);
crankcase.position.set(-1.95, 1.4, 0);
crankcase.castShadow = true;
gensetGroup.add(crankcase);

// 6 Kepala Silinder & Katup Bergerak
const valveIndicators = [];
const headMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
for (let i = 0; i < 6; i++) {
  const cx = -3.7 + i * 0.7;
  const cylHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 1.4), headMat);
  cylHead.position.set(cx, 2.5, 0);
  gensetGroup.add(cylHead);

  const valvePin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.3, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.4 })
  );
  valvePin.position.set(cx, 2.82, 0);
  gensetGroup.add(valvePin);
  valveIndicators.push({ mesh: valvePin, phase: (i * Math.PI) / 3 });
}

// Exhaust Manifold & Turbocharger (Memerah saat panas)
const exhaustMat = new THREE.MeshStandardMaterial({
  color: 0x475569,
  metalness: 0.75,
  roughness: 0.3,
  emissive: 0x000000
});
const exhaustManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.5, 20), exhaustMat);
exhaustManifold.rotation.z = Math.PI / 2;
exhaustManifold.position.set(-1.9, 2.35, -1.18);
gensetGroup.add(exhaustManifold);

const turbocharger = new THREE.Mesh(
  new THREE.TorusGeometry(0.45, 0.22, 16, 24),
  new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.8, roughness: 0.2 })
);
turbocharger.position.set(0.45, 2.35, -1.18);
gensetGroup.add(turbocharger);

// 4. Alternator / Generator Utama (+X)
const genMat = new THREE.MeshStandardMaterial({
  color: 0x334155,
  metalness: 0.75,
  roughness: 0.25,
  emissive: 0x000000
});
const alternatorStator = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 2.85, 36), genMat);
alternatorStator.rotation.z = Math.PI / 2;
alternatorStator.position.set(2.15, 1.65, 0);
alternatorStator.castShadow = true;
gensetGroup.add(alternatorStator);

// Cincin Aksen Sirkulasi Udara Alternator
[-0.9, 0, 0.9].forEach((offset) => {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.045, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 })
  );
  ring.rotation.y = Math.PI / 2;
  ring.position.set(2.15 + offset, 1.65, 0);
  gensetGroup.add(ring);
});

// Rotor Belakang Berputar
const rotorGroup = new THREE.Group();
rotorGroup.position.set(3.62, 1.65, 0);
gensetGroup.add(rotorGroup);

for (let i = 0; i < 6; i++) {
  const rBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.9, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 })
  );
  rBlade.rotation.x = (i * Math.PI) / 3;
  rotorGroup.add(rBlade);
}

// 5. Terminal Box & 3-Phase Busbar Cables (R-S-T) menuju Control Panel
const terminalBox = new THREE.Mesh(
  new THREE.BoxGeometry(1.1, 0.75, 1.1),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
);
terminalBox.position.set(2.15, 2.95, 0);
gensetGroup.add(terminalBox);

// Lampu Beacon Status 3D di atas Terminal Box
const beaconMat = new THREE.MeshStandardMaterial({
  color: 0x10b981,
  emissive: 0x10b981,
  emissiveIntensity: 0.9
});
const beaconLightMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 16), beaconMat);
beaconLightMesh.position.set(2.15, 3.48, 0);
gensetGroup.add(beaconLightMesh);

// 3 Kabel Fasa (Merah, Kuning, Biru) melengkung ke Busbar Cabinet
const phaseColors = [0xef4444, 0xfacc15, 0x3b82f6];
phaseColors.forEach((col, idx) => {
  const zOff = (idx - 1) * 0.22;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.6, 3.0, zOff),
    new THREE.Vector3(3.4, 3.45, zOff),
    new THREE.Vector3(4.3, 2.75, zOff)
  ]);
  const cableGeo = new THREE.TubeGeometry(curve, 20, 0.055, 8, false);
  const cableMat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.25
  });
  gensetGroup.add(new THREE.Mesh(cableGeo, cableMat));
});

// Switchboard / Busbar Cabinet di Ujung Kanan (+X)
const cabinetMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.85, 2.6, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
);
cabinetMesh.position.set(4.55, 1.82, 0);
gensetGroup.add(cabinetMesh);

// === RENDER RUMUS KATEX ===
function renderFormulas() {
  if (!window.katex) return;

  katex.render(
    "f = \\frac{N \\times p}{120}\\text{ (Hz)},\\quad V_{LL} \\approx 400\\text{ V}",
    document.getElementById("formulaFreqVolt"),
    { throwOnError: false }
  );
  katex.render(
    "S = \\text{Beban}\\% \\cdot S_{\\text{rated}},\\; P = S\\cos\\varphi,\\; I = \\frac{S\\cdot 1000}{\\sqrt{3}\\,V_{LL}}",
    document.getElementById("formulaPower"),
    { throwOnError: false }
  );
  katex.render(
    "T_{jw} = T_{\\text{amb}} + \\frac{\\Delta T_{\\text{beban}}}{\\eta_{\\text{cool}}},\\quad T_w \\propto I^2 R",
    document.getElementById("formulaTemp"),
    { throwOnError: false }
  );
  katex.render(
    "P_{lo} \\propto \\left(\\frac{N}{1500}\\right) - \\Delta P_{\\text{suhu}}",
    document.getElementById("formulaPress"),
    { throwOnError: false }
  );
  katex.render(
    "\\text{Beban\\%} = \\frac{S_{\\text{aktual}}}{500\\text{ kVA}} \\times 100\\%",
    document.getElementById("formulaLoad"),
    { throwOnError: false }
  );
}

// === UPDATE SIMULASI TELEMETRI ===
function stepTelemetry(dt) {
  if (!state.running) return;

  state.elapsedSec += dt;

  state.targetRpm = Math.max(0, Math.min(1800, parseFloat(rpmInput.value) || 0));
  state.loadPct = Math.max(0, Math.min(130, parseFloat(loadInput.value) || 0));
  state.pf = Math.max(0.5, Math.min(1.0, parseFloat(pfInput.value) || 0.85));
  state.coolingPct = Math.max(10, Math.min(100, parseFloat(coolingInput.value) || 100));
  state.poles = Math.max(2, Math.min(16, Math.round(parseFloat(poleInput.value) || 4)));
  state.ambientTemp = Math.max(10, Math.min(60, parseFloat(ambientInput.value) || 32));

  state.currentRpm += (state.targetRpm - state.currentRpm) * 0.14;

  state.freqHz = (state.currentRpm * state.poles) / 120;
  const nomRpm = 6000 / state.poles;
  const speedRatio = Math.min(1.2, state.currentRpm / Math.max(1, nomRpm));
  state.voltageV = state.currentRpm < 50 ? 0 : ratedVoltage * speedRatio;

  const loadRatio = state.loadPct / 100;
  state.apparentPowerKva = state.currentRpm < 50 ? 0 : ratedKva * loadRatio * speedRatio;
  state.activePowerKw = state.apparentPowerKva * state.pf;
  state.currentAmp =
    state.voltageV > 10
      ? (state.apparentPowerKva * 1000) / (Math.sqrt(3) * state.voltageV)
      : 0;

  const coolFactor = state.coolingPct / 100;
  const noise = (Math.random() - 0.5) * 0.35;

  const targetTempJw =
    state.currentRpm < 50
      ? state.ambientTemp + 2
      : state.ambientTemp + (28 * loadRatio + 16 * speedRatio) / Math.max(0.25, coolFactor);
  state.tempJw += (targetTempJw - state.tempJw) * 0.08 + noise * 0.12;

  const targetTempWinding =
    state.currentRpm < 50
      ? state.ambientTemp + 1
      : state.ambientTemp + 14 + (38 * Math.pow(loadRatio, 1.35)) / Math.max(0.4, coolFactor);
  state.tempWinding += (targetTempWinding - state.tempWinding) * 0.09 + noise * 0.1;

  const overheatDrop = state.tempJw > 86 ? (state.tempJw - 86) * 0.045 : 0;
  const targetPressLo =
    state.currentRpm < 50 ? 0.0 : Math.max(0.8, 1.3 + 3.1 * speedRatio - overheatDrop);
  state.pressLo += (targetPressLo - state.pressLo) * 0.15 + noise * 0.025;

  state.pressBoost =
    state.currentRpm < 50 ? 0.0 : Math.max(0, 0.25 + 1.85 * loadRatio * speedRatio + noise * 0.02);

  historyTemp.push(state.tempJw);
  historyPress.push(state.pressLo * 10);
  historyLoad.push(state.loadPct);
  if (historyTemp.length > maxPoints) {
    historyTemp.shift();
    historyPress.shift();
    historyLoad.shift();
  }

  updateUI();
}

// === UPDATE TAMPILAN UI & MATERIAL 3D ===
function updateUI() {
  valFreqVolt.textContent = `${state.freqHz.toFixed(2)} Hz • ${state.voltageV.toFixed(1)} V`;
  valPower.textContent = `P = ${state.activePowerKw.toFixed(1)} kW | S = ${state.apparentPowerKva.toFixed(1)} kVA | I = ${state.currentAmp.toFixed(1)} A`;
  valTemp.textContent = `T_jw = ${state.tempJw.toFixed(1)} °C • T_w = ${state.tempWinding.toFixed(1)} °C`;
  valPress.textContent = `P_lo = ${state.pressLo.toFixed(2)} bar • P_boost = ${state.pressBoost.toFixed(2)} bar`;
  valLoadPct.textContent = `${state.loadPct.toFixed(1)}%`;

  hudFreq.textContent = state.freqHz.toFixed(1);
  hudVolt.textContent = Math.round(state.voltageV);
  hudPower.textContent = Math.round(state.activePowerKw);
  hudTemp.textContent = state.tempJw.toFixed(1);
  hudPress.textContent = state.pressLo.toFixed(2);

  valPower.classList.remove("badge-green", "badge-yellow", "badge-red");
  if (state.loadPct > 105) {
    valPower.classList.add("badge-red");
  } else if (state.loadPct >= 85) {
    valPower.classList.add("badge-yellow");
  } else {
    valPower.classList.add("badge-green");
  }

  statusCard.classList.remove("status-normal", "status-warning", "status-alarm", "status-stop");
  if (state.currentRpm < 50) {
    statusCard.classList.add("status-stop");
    statusText.textContent = "GENSET OFF • STANDBY";
    beaconMat.color.setHex(0x64748b);
    beaconMat.emissive.setHex(0x64748b);
  } else if (
    state.tempJw >= 92 ||
    state.tempWinding >= 105 ||
    state.pressLo < 2.2 ||
    state.loadPct > 105
  ) {
    statusCard.classList.add("status-alarm");
    statusText.textContent = state.loadPct > 105 ? "ALARM • OVERLOAD" : "ALARM • OVERHEAT";
    beaconMat.color.setHex(0xef4444);
    beaconMat.emissive.setHex(0xef4444);
  } else if (
    state.tempJw >= 85 ||
    state.tempWinding >= 90 ||
    state.loadPct >= 85 ||
    Math.abs(state.freqHz - 50) > 1.5
  ) {
    statusCard.classList.add("status-warning");
    statusText.textContent = "WARNING • HIGH LOAD/TEMP";
    beaconMat.color.setHex(0xf59e0b);
    beaconMat.emissive.setHex(0xf59e0b);
  } else {
    statusCard.classList.add("status-normal");
    statusText.textContent = "NORMAL • ONLINE";
    beaconMat.color.setHex(0x10b981);
    beaconMat.emissive.setHex(0x10b981);
  }

  // Warna panas 3D pada blok mesin, exhaust manifold, dan alternator
  const engHeat = Math.max(0, Math.min(1, (state.tempJw - 65) / 35));
  engineMat.emissive.setRGB(engHeat * 0.7, engHeat * 0.08, 0);
  exhaustMat.emissive.setRGB(engHeat * 0.9, engHeat * 0.15, 0);
  heatGlowLight.intensity = engHeat * 2.2;

  const windHeat = Math.max(0, Math.min(1, (state.tempWinding - 65) / 45));
  genMat.emissive.setRGB(windHeat * 0.75, windHeat * 0.12, 0);

  const mins = String(Math.floor(state.elapsedSec / 60)).padStart(2, "0");
  const secs = String(Math.floor(state.elapsedSec % 60)).padStart(2, "0");
  liveClock.textContent = state.running
    ? `● LIVE • 00:${mins}:${secs}`
    : `❚❚ PAUSED • 00:${mins}:${secs}`;
}

// === GRAFIK REAL-TIME DENGAN EFEK GLOW (CANVAS BAWAH) ===
function drawTrendChart() {
  const rect = trendCanvas.parentElement.getBoundingClientRect();
  trendCanvas.width = rect.width;
  trendCanvas.height = rect.height;

  const w = trendCanvas.width;
  const h = trendCanvas.height;
  const padLeft = 46;
  const padRight = 22;
  const padTop = 44;
  const padBottom = 22;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  trendCtx.clearRect(0, 0, w, h);

  // Grid Gelap
  trendCtx.strokeStyle = "#1e293b";
  trendCtx.fillStyle = "#64748b";
  trendCtx.font = "11px Inter, Segoe UI, sans-serif";
  trendCtx.lineWidth = 1;

  for (let val = 0; val <= 120; val += 30) {
    const y = padTop + plotH - (val / 120) * plotH;
    trendCtx.beginPath();
    trendCtx.moveTo(padLeft, y);
    trendCtx.lineTo(w - padRight, y);
    trendCtx.stroke();
    trendCtx.fillText(`${val}`, 14, y + 4);
  }

  if (historyTemp.length < 2) return;

  const drawGlowLine = (dataArr, color) => {
    trendCtx.save();
    trendCtx.strokeStyle = color;
    trendCtx.shadowColor = color;
    trendCtx.shadowBlur = 8;
    trendCtx.lineWidth = 2.4;
    trendCtx.beginPath();

    dataArr.forEach((v, idx) => {
      const clamped = Math.max(0, Math.min(120, v));
      const x = padLeft + (idx / (maxPoints - 1)) * plotW;
      const y = padTop + plotH - (clamped / 120) * plotH;
      if (idx === 0) trendCtx.moveTo(x, y);
      else trendCtx.lineTo(x, y);
    });
    trendCtx.stroke();
    trendCtx.restore();
  };

  drawGlowLine(historyTemp, "#fb7185");
  drawGlowLine(historyPress, "#38bdf8");
  drawGlowLine(historyLoad, "#34d399");
}

// === LOOP ANIMASI 3D ===
let vibPhase = 0;
function animate() {
  requestAnimationFrame(animate);

  if (state.running && state.currentRpm > 5) {
    const spinSpeed = (state.currentRpm / 1500) * 0.38;
    rotorGroup.rotation.x += spinSpeed;
    coolingFanGroup.rotation.x -= spinSpeed * 1.25;
    vibPhase += spinSpeed * 2.5;

    // Gerakan katup 6 silinder berurutan
    valveIndicators.forEach((v) => {
      v.mesh.position.y = 2.8 + Math.sin(vibPhase + v.phase) * 0.08;
    });

    const vibAmp = Math.min(0.022, (state.loadPct / 100) * 0.012 + (state.currentRpm / 1800) * 0.008);
    gensetGroup.position.y = Math.sin(vibPhase * 1.5) * vibAmp;
  }

  drawTrendChart();
  controls.update();
  renderer.render(scene, camera);
}
animate();

setInterval(() => stepTelemetry(0.25), 250);

// === PRESET KAMERA 3D ===
function setActiveCamBtn(activeBtn) {
  [camIsoBtn, camEngineBtn, camGenBtn].forEach((b) => b.classList.remove("active"));
  activeBtn.classList.add("active");
}

camIsoBtn.addEventListener("click", () => {
  setActiveCamBtn(camIsoBtn);
  camera.position.set(10.5, 6.8, 11.5);
  controls.target.set(0, 1.5, 0);
  controls.update();
});

camEngineBtn.addEventListener("click", () => {
  setActiveCamBtn(camEngineBtn);
  camera.position.set(-5.8, 4.8, 6.8);
  controls.target.set(-2.2, 1.7, 0);
  controls.update();
});

camGenBtn.addEventListener("click", () => {
  setActiveCamBtn(camGenBtn);
  camera.position.set(6.8, 4.8, 6.8);
  controls.target.set(2.4, 1.8, 0);
  controls.update();
});

autoRotateBtn.addEventListener("click", () => {
  controls.autoRotate = !controls.autoRotate;
  controls.autoRotateSpeed = 1.4;
  autoRotateBtn.textContent = controls.autoRotate ? "🔄 Auto-Orbit: ON" : "🔄 Auto-Orbit: OFF";
  autoRotateBtn.classList.toggle("active", controls.autoRotate);
});

// === EVENT LISTENERS KONTROL ===
loadSlider.addEventListener("input", () => {
  loadInput.value = loadSlider.value;
  loadSliderVal.textContent = `${loadSlider.value}%`;
});

loadInput.addEventListener("input", () => {
  loadSlider.value = Math.min(120, Math.max(0, parseFloat(loadInput.value) || 0));
  loadSliderVal.textContent = `${loadInput.value}%`;
});

toggleSimBtn.addEventListener("click", () => {
  state.running = !state.running;
  toggleSimBtn.textContent = state.running ? "⏸ Jeda" : "▶ Lanjut";
  updateUI();
});

faultBtn.addEventListener("click", () => {
  loadInput.value = 115;
  loadSlider.value = 115;
  loadSliderVal.textContent = "115%";
  coolingInput.value = 25;
});

resetBtn.addEventListener("click", () => {
  rpmInput.value = 1500;
  loadInput.value = 65;
  pfInput.value = 0.85;
  coolingInput.value = 100;
  poleInput.value = 4;
  ambientInput.value = 32;
  loadSlider.value = 65;
  loadSliderVal.textContent = "65%";

  state.currentRpm = 1500;
  state.tempJw = 77.2;
  state.tempWinding = 70.4;
  state.pressLo = 4.28;
  state.running = true;
  toggleSimBtn.textContent = "⏸ Jeda";
  historyTemp.length = 0;
  historyPress.length = 0;
  historyLoad.length = 0;
  updateUI();
});

window.addEventListener("resize", () => {
  camera.aspect = threeContainer.clientWidth / threeContainer.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(threeContainer.clientWidth, threeContainer.clientHeight);
  drawTrendChart();
});

window.addEventListener("load", () => {
  for (let i = 0; i < 25; i++) {
    historyTemp.push(77.2);
    historyPress.push(42.8);
    historyLoad.push(65.0);
  }
  renderFormulas();
  updateUI();
});