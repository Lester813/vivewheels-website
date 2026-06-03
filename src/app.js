const cars = [
  { id: "coupe", name: "Apex Coupe", note: "2-door performance", roof: 1.43, cabinA: -1.02, cabinB: 1.1, length: 4.95, wheelbase: 3.35, price: 0 },
  { id: "sedan", name: "Apex GT", note: "4-door grand tourer", roof: 1.5, cabinA: -1.34, cabinB: 1.36, length: 5.18, wheelbase: 3.48, price: 120 },
  { id: "roadster", name: "Apex Roadster", note: "open-top sport", roof: 1.18, cabinA: -.72, cabinB: .78, length: 4.62, wheelbase: 3.12, price: 80 },
];

const paints = [
  { name: "Nardo Silver", value: "#aeb2b4" },
  { name: "Obsidian", value: "#17191c" },
  { name: "Alpine White", value: "#efefec" },
  { name: "Midnight Blue", value: "#1c2d4c" },
  { name: "Rosso", value: "#b5231e" },
];

const wheels = [
  { id: "flow", name: "Flow F10", note: "10 spoke forged", spokes: 10, split: false, directional: false, price: 3240 },
  { id: "vertex", name: "Vertex V5", note: "5 split spoke", spokes: 5, split: true, directional: false, price: 2980 },
  { id: "aero", name: "Aero T12", note: "12 directional", spokes: 12, split: false, directional: true, price: 3480 },
];

const finishes = {
  "Polished Titanium": { rim: "#d8d9d6", highlight: "#f6f6f3", shadow: "#777b7b" },
  "Satin Graphite": { rim: "#494c4d", highlight: "#8a8e8f", shadow: "#1b1d1e" },
  "Brushed Silver": { rim: "#b8bdbe", highlight: "#f2f2ee", shadow: "#666b6d" },
  "Motorsport Bronze": { rim: "#8b6840", highlight: "#c19a65", shadow: "#463423" },
};

const state = {
  stage: "build",
  car: cars[0],
  paint: paints[0],
  wheel: wheels[0],
  finish: "Polished Titanium",
  size: 21,
  yaw: .34,
  targetYaw: .34,
  dragging: false,
  lastX: 0,
  userRotated: false,
};

const $ = (id) => document.getElementById(id);
const app = $("app");
const canvas = $("car-canvas");
const ctx = canvas.getContext("2d");

function shade(hex, amount) {
  const value = hex.replace("#", "");
  const num = parseInt(value, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function setStage(stage) {
  // The experience is a three-act flow: entry, configuration, then order review.
  state.stage = stage;
  app.className = `app stage-${stage}`;
  if (stage === "build") {
    state.targetYaw = .34;
    state.userRotated = false;
  } else if (stage === "config") {
    state.targetYaw = .28;
  } else {
    state.targetYaw = -.28;
  }
  updateUI();
}

function updateUI() {
  const price = state.wheel.price + (state.size - 19) * 180 + state.car.price;
  $("car-name").textContent = state.car.name;
  $("paint-name").textContent = state.paint.name;
  $("wheel-name").textContent = state.wheel.name;
  $("size-value").textContent = `${state.size} inch`;
  $("finish-value").textContent = state.finish;
  $("summary").textContent = `${state.wheel.name} · ${state.size}" · ${state.finish}`;
  $("price").textContent = `$${price.toLocaleString()}`;
  $("order-car").textContent = state.car.name;
  $("order-wheel").textContent = `${state.wheel.name} · ${state.size}"`;
  $("order-finish").textContent = state.finish;
  $("checkout-price").textContent = `$${price.toLocaleString()}`;
  $("view-angle").textContent = `${Math.round(state.yaw * 57.2958)}°`;
  renderWheelThumbs();
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function project(point, metrics) {
  // Lightweight perspective projection keeps the prototype dependency-free while
  // allowing the entire vehicle and its wheels to rotate as one model.
  const { yaw, centerX, centerY, unit } = metrics;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = point.x * cosY - point.z * sinY;
  const z1 = point.x * sinY + point.z * cosY;
  const elevation = -.13;
  const cosE = Math.cos(elevation);
  const sinE = Math.sin(elevation);
  const y2 = point.y * cosE - z1 * sinE;
  const z2 = point.y * sinE + z1 * cosE;
  const focal = 7.4;
  const scale = focal / (focal + z2);
  return { x: centerX + x1 * unit * scale, y: centerY - y2 * unit * scale, z: z2, scale };
}

function face(points, fill, stroke = null) {
  return { points, fill, stroke, depth: points.reduce((sum, p) => sum + p.z, 0) / points.length };
}

function drawFace(item) {
  ctx.beginPath();
  item.points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  ctx.fillStyle = item.fill;
  ctx.fill();
  if (item.stroke) {
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function modelMetrics() {
  const rect = canvas.getBoundingClientRect();
  const isConfig = state.stage === "config";
  const isCheckout = state.stage === "checkout";
  return {
    yaw: state.yaw,
    centerX: rect.width * (isConfig ? .69 : isCheckout ? .69 : .69),
    centerY: rect.height * (isConfig ? .72 : isCheckout ? .73 : .71),
    unit: Math.min(rect.width / 9.3, rect.height / 3.7),
  };
}

function drawWheel(center, radius, metrics, farSide, thumbCtx = null, thumbSize = 0) {
  // Wheels are generated geometry, not images layered over a photographed car.
  // Changing design, diameter, or finish redraws the same wheel model used by the car.
  const target = thumbCtx || ctx;
  const wheel = state.wheel;
  const finish = finishes[state.finish];
  let cx, cy, r, squash;
  if (thumbCtx) {
    cx = thumbSize / 2;
    cy = thumbSize / 2;
    r = thumbSize * .38;
    squash = 1;
  } else {
    const p = project(center, metrics);
    cx = p.x;
    cy = p.y;
    r = radius * metrics.unit * p.scale;
    squash = Math.max(.24, Math.abs(Math.cos(metrics.yaw)));
  }

  target.save();
  target.translate(cx, cy);
  target.scale(squash, 1);
  target.globalAlpha = farSide ? .55 : 1;

  target.beginPath();
  target.arc(0, 0, r, 0, Math.PI * 2);
  target.fillStyle = "#111315";
  target.fill();

  target.beginPath();
  target.arc(0, 0, r * .78, 0, Math.PI * 2);
  target.fillStyle = finish.shadow;
  target.fill();

  target.beginPath();
  target.arc(0, 0, r * .68, 0, Math.PI * 2);
  target.fillStyle = "#202326";
  target.fill();

  target.strokeStyle = finish.rim;
  target.lineWidth = Math.max(1.5, r * .075);
  target.lineCap = "round";
  for (let i = 0; i < wheel.spokes; i += 1) {
    const base = (Math.PI * 2 * i) / wheel.spokes;
    const direction = wheel.directional ? .16 : 0;
    const angles = wheel.split ? [base - .06, base + .06] : [base];
    angles.forEach((angle) => {
      target.beginPath();
      target.moveTo(Math.cos(angle) * r * .16, Math.sin(angle) * r * .16);
      target.lineTo(Math.cos(angle + direction) * r * .68, Math.sin(angle + direction) * r * .68);
      target.stroke();
    });
  }

  target.beginPath();
  target.arc(0, 0, r * .16, 0, Math.PI * 2);
  target.fillStyle = finish.highlight;
  target.fill();
  target.strokeStyle = finish.shadow;
  target.lineWidth = Math.max(1, r * .025);
  target.stroke();

  target.beginPath();
  target.arc(0, 0, r * .74, 0, Math.PI * 2);
  target.strokeStyle = finish.highlight;
  target.lineWidth = Math.max(1, r * .025);
  target.stroke();

  target.restore();
}

function drawCar() {
  // The body, windows, lights, details, and wheel positions share one projected
  // coordinate system so a wheel replacement stays attached during rotation.
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  const metrics = modelMetrics();
  const car = state.car;
  const paint = state.paint.value;
  const halfLength = car.length / 2;
  const wb = car.wheelbase / 2;
  const wheelRadius = .46 + (state.size - 19) * .018;
  const sideZ = .78;

  const nearZ = Math.cos(metrics.yaw) >= 0 ? -sideZ : sideZ;
  const wheelCenters = [
    { x: -wb, y: wheelRadius, z: nearZ },
    { x: wb, y: wheelRadius, z: nearZ },
  ];

  const shadowCenter = project({ x: 0, y: .02, z: 0 }, metrics);
  ctx.save();
  ctx.translate(shadowCenter.x, shadowCenter.y);
  ctx.scale(Math.max(.5, Math.abs(Math.cos(metrics.yaw)) + .25), .32);
  ctx.beginPath();
  ctx.ellipse(0, 0, metrics.unit * 2.45, metrics.unit * .55, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,.18)";
  ctx.fill();
  ctx.restore();

  const bodyY = .42;
  const beltY = .94;
  const nose = halfLength;
  const tail = -halfLength;
  const bodyProfile = [
    [tail, bodyY + .08], [tail + .12, .72], [tail + .62, .87], [-1.0, beltY],
    [1.28, beltY], [nose - .35, .8], [nose, .6], [nose - .12, bodyY], [tail + .2, bodyY],
  ];
  const vertices = {};
  [-sideZ, sideZ].forEach((z) => bodyProfile.forEach(([x, y], i) => {
    vertices[`${z}_${i}`] = project({ x, y, z }, metrics);
  }));

  const faces = [];
  const sideNear = Math.cos(metrics.yaw) >= 0 ? -sideZ : sideZ;
  const sideFar = -sideNear;
  const sideFillNear = ctx.createLinearGradient(0, metrics.centerY - metrics.unit, 0, metrics.centerY + metrics.unit * .6);
  sideFillNear.addColorStop(0, shade(paint, 34));
  sideFillNear.addColorStop(.42, shade(paint, 2));
  sideFillNear.addColorStop(1, shade(paint, -32));
  const sideFillFar = ctx.createLinearGradient(0, metrics.centerY - metrics.unit, 0, metrics.centerY + metrics.unit * .6);
  sideFillFar.addColorStop(0, shade(paint, 8));
  sideFillFar.addColorStop(1, shade(paint, -42));
  faces.push(face(bodyProfile.map((_, i) => vertices[`${sideFar}_${i}`]), sideFillFar, "rgba(0,0,0,.15)"));
  faces.push(face(bodyProfile.map((_, i) => vertices[`${sideNear}_${i}`]), sideFillNear, "rgba(0,0,0,.18)"));

  for (let i = 0; i < bodyProfile.length; i += 1) {
    const next = (i + 1) % bodyProfile.length;
    faces.push(face([
      vertices[`${-sideZ}_${i}`], vertices[`${sideZ}_${i}`],
      vertices[`${sideZ}_${next}`], vertices[`${-sideZ}_${next}`],
    ], i < 4 ? shade(paint, 18) : shade(paint, -16), "rgba(0,0,0,.08)"));
  }

  const roofZ = .61;
  const cabin = car.id === "roadster"
    ? [[car.cabinA, 1.0], [car.cabinA + .38, car.roof], [car.cabinB - .2, car.roof - .08], [car.cabinB, 1.0]]
    : [[car.cabinA, 1.0], [car.cabinA + .5, car.roof], [car.cabinB - .48, car.roof], [car.cabinB, 1.0]];
  const cabinVertices = {};
  [-roofZ, roofZ].forEach((z) => cabin.forEach(([x, y], i) => {
    cabinVertices[`${z}_${i}`] = project({ x, y, z }, metrics);
  }));
  faces.push(face(cabin.map((_, i) => cabinVertices[`${sideFar === -sideZ ? -roofZ : roofZ}_${i}`]), "rgba(26,31,35,.68)", "rgba(255,255,255,.22)"));
  faces.push(face(cabin.map((_, i) => cabinVertices[`${sideNear === -sideZ ? -roofZ : roofZ}_${i}`]), "rgba(18,24,29,.86)", "rgba(255,255,255,.34)"));
  faces.push(face([
    cabinVertices[`${-roofZ}_1`], cabinVertices[`${roofZ}_1`],
    cabinVertices[`${roofZ}_2`], cabinVertices[`${-roofZ}_2`],
  ], car.id === "roadster" ? shade(paint, -8) : shade(paint, 20), "rgba(0,0,0,.12)"));
  faces.push(face([
    cabinVertices[`${-roofZ}_0`], cabinVertices[`${roofZ}_0`],
    cabinVertices[`${roofZ}_1`], cabinVertices[`${-roofZ}_1`],
  ], "rgba(28,35,40,.72)", "rgba(255,255,255,.25)"));
  faces.push(face([
    cabinVertices[`${-roofZ}_2`], cabinVertices[`${roofZ}_2`],
    cabinVertices[`${roofZ}_3`], cabinVertices[`${-roofZ}_3`],
  ], "rgba(23,29,34,.76)", "rgba(255,255,255,.2)"));

  faces.sort((a, b) => b.depth - a.depth).forEach(drawFace);

  const windowLineA = project({ x: car.cabinA + .12, y: 1.02, z: nearZ }, metrics);
  const windowLineB = project({ x: car.cabinB - .12, y: 1.02, z: nearZ }, metrics);
  ctx.beginPath();
  ctx.moveTo(windowLineA.x, windowLineA.y);
  ctx.lineTo(windowLineB.x, windowLineB.y);
  ctx.strokeStyle = "rgba(255,255,255,.52)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const beltA = project({ x: tail + .42, y: .86, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  const beltB = project({ x: nose - .44, y: .84, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  ctx.beginPath();
  ctx.moveTo(beltA.x, beltA.y);
  ctx.lineTo(beltB.x, beltB.y);
  ctx.strokeStyle = "rgba(255,255,255,.42)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const headlight = project({ x: nose - .18, y: .73, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  ctx.beginPath();
  ctx.ellipse(headlight.x, headlight.y, metrics.unit * .18, metrics.unit * .035, -.12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(245,248,242,.95)";
  ctx.fill();

  const taillight = project({ x: tail + .16, y: .75, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  ctx.beginPath();
  ctx.ellipse(taillight.x, taillight.y, metrics.unit * .15, metrics.unit * .028, .12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(190,28,24,.9)";
  ctx.fill();

  wheelCenters.forEach((center) => drawWheel(center, wheelRadius, metrics, false));

  wheelCenters.forEach((center) => {
    const p = project(center, metrics);
    const radius = wheelRadius * metrics.unit * p.scale;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(Math.max(.24, Math.abs(Math.cos(metrics.yaw))), 1);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.04, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = shade(paint, -5);
    ctx.lineWidth = radius * .14;
    ctx.stroke();
    ctx.restore();
  });

  const doorA = project({ x: -.72, y: .48, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  const doorB = project({ x: -.62, y: .93, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  ctx.beginPath();
  ctx.moveTo(doorA.x, doorA.y);
  ctx.lineTo(doorB.x, doorB.y);
  ctx.strokeStyle = "rgba(20,20,20,.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const sillA = project({ x: tail + .55, y: .49, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  const sillB = project({ x: nose - .55, y: .49, z: nearZ - Math.sign(nearZ) * .01 }, metrics);
  ctx.beginPath();
  ctx.moveTo(sillA.x, sillA.y);
  ctx.lineTo(sillB.x, sillB.y);
  ctx.strokeStyle = "rgba(20,20,20,.25)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const grille = project({ x: nose - .03, y: .55, z: nearZ - Math.sign(nearZ) * .02 }, metrics);
  ctx.save();
  ctx.translate(grille.x, grille.y);
  ctx.scale(Math.max(.22, Math.abs(Math.sin(metrics.yaw)) + .18), 1);
  ctx.beginPath();
  ctx.ellipse(0, 0, metrics.unit * .17, metrics.unit * .11, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(14,16,18,.82)";
  ctx.fill();
  ctx.restore();

  const mirror = project({ x: car.cabinB - .18, y: 1.0, z: nearZ - Math.sign(nearZ) * .12 }, metrics);
  ctx.beginPath();
  ctx.ellipse(mirror.x, mirror.y, metrics.unit * .08, metrics.unit * .035, -.2, 0, Math.PI * 2);
  ctx.fillStyle = shade(paint, -22);
  ctx.fill();

  const handle = project({ x: .18, y: .81, z: nearZ - Math.sign(nearZ) * .02 }, metrics);
  ctx.beginPath();
  ctx.moveTo(handle.x - metrics.unit * .045, handle.y);
  ctx.lineTo(handle.x + metrics.unit * .045, handle.y);
  ctx.strokeStyle = "rgba(20,20,20,.38)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function renderWheelThumbs() {
  document.querySelectorAll(".wheel-thumb").forEach((thumb) => {
    const local = wheels.find((item) => item.id === thumb.dataset.wheel);
    const previous = state.wheel;
    state.wheel = local;
    const localCtx = thumb.getContext("2d");
    const size = thumb.width;
    localCtx.clearRect(0, 0, size, size);
    drawWheel(null, 0, null, false, localCtx, size);
    state.wheel = previous;
  });
}

function populateControls() {
  cars.forEach((car, index) => {
    const button = document.createElement("button");
    if (!index) button.classList.add("selected");
    button.innerHTML = `<span>${car.name}</span><small>${car.note}</small>`;
    button.onclick = () => {
      document.querySelectorAll(".car-list button").forEach((item) => item.classList.remove("selected"));
      button.classList.add("selected");
      state.car = car;
      updateUI();
    };
    $("car-list").appendChild(button);
  });

  paints.forEach((paint, index) => {
    const button = document.createElement("button");
    button.style.setProperty("--swatch", paint.value);
    button.setAttribute("aria-label", paint.name);
    if (!index) button.classList.add("selected");
    button.onclick = () => {
      document.querySelectorAll(".swatches button").forEach((item) => item.classList.remove("selected"));
      button.classList.add("selected");
      state.paint = paint;
      updateUI();
    };
    $("paint-list").appendChild(button);
  });

  wheels.forEach((wheel, index) => {
    const button = document.createElement("button");
    if (!index) button.classList.add("selected");
    button.innerHTML = `<canvas class="wheel-thumb" width="160" height="160" data-wheel="${wheel.id}" aria-hidden="true"></canvas><span>${wheel.name}</span><small>${wheel.note}</small>`;
    button.onclick = () => {
      document.querySelectorAll(".wheel-list button").forEach((item) => item.classList.remove("selected"));
      button.classList.add("selected");
      state.wheel = wheel;
      updateUI();
    };
    $("wheel-list").appendChild(button);
  });
}

$("build-button").onclick = () => setStage("config");
$("review-button").onclick = () => setStage("checkout");
$("back-to-build").onclick = () => setStage("config");
$("brand").onclick = () => setStage("build");
$("size-down").onclick = () => { state.size = Math.max(19, state.size - 1); updateUI(); };
$("size-up").onclick = () => { state.size = Math.min(22, state.size + 1); updateUI(); };
$("finish").onchange = (event) => { state.finish = event.target.value; updateUI(); };
$("scenes-button").onclick = () => { $("scene-menu").hidden = !$("scene-menu").hidden; $("scenes-button").classList.toggle("active", !$("scene-menu").hidden); };
$("garage-button").onclick = () => { $("toast").hidden = false; $("garage-button").classList.add("active"); };
$("close-toast").onclick = () => { $("toast").hidden = true; $("garage-button").classList.remove("active"); };
$("checkout-action").onclick = () => {
  $("toast-title").textContent = "Checkout ready";
  $("toast-copy").textContent = "This prototype stops before payment.";
  $("toast").hidden = false;
};

canvas.addEventListener("pointerdown", (event) => {
  state.dragging = true;
  state.lastX = event.clientX;
  state.userRotated = true;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!state.dragging) return;
  const delta = event.clientX - state.lastX;
  state.lastX = event.clientX;
  state.targetYaw = Math.max(-1.05, Math.min(1.05, state.targetYaw + delta * .008));
});
canvas.addEventListener("pointerup", () => { state.dragging = false; });
canvas.addEventListener("pointercancel", () => { state.dragging = false; });

window.addEventListener("resize", resizeCanvas);

function animate(time) {
  if (state.stage === "build" && !state.userRotated) state.targetYaw = .3 + Math.sin(time * .00035) * .12;
  state.yaw += (state.targetYaw - state.yaw) * .08;
  $("view-angle").textContent = `${Math.round(state.yaw * 57.2958)}°`;
  drawCar();
  requestAnimationFrame(animate);
}

populateControls();
resizeCanvas();
updateUI();
requestAnimationFrame(animate);
