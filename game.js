const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const flashStatusEl = document.getElementById("flashStatus");
const lightFill = document.getElementById("lightFill");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");

const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("isikKacakcisiBest") || 0),
  light: 100,
  time: 0,
  combo: 1,
  comboTimer: 0,
  flashCooldown: 0,
  flashWave: 0,
  shake: 0,
  spawnTimer: 0,
  sparkTimer: 0,
  keys: new Set(),
  hazards: [],
  sparks: [],
  particles: [],
  floaters: [],
  announcedUnlocks: new Set(),
  pointerActive: false,
  pointerX: 0,
};

const player = {
  x: canvas.width / 2,
  y: canvas.height - 86,
  radius: 20,
  speed: 430,
  invincible: 0,
};

bestScoreEl.textContent = state.best;

function resetGame() {
  state.running = true;
  state.score = 0;
  state.light = 100;
  state.time = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.flashCooldown = 0;
  state.flashWave = 0;
  state.shake = 0;
  state.spawnTimer = 0;
  state.sparkTimer = 0;
  state.hazards = [];
  state.sparks = [];
  state.particles = [];
  state.floaters = [];
  state.announcedUnlocks = new Set();
  player.x = canvas.width / 2;
  player.invincible = 0;
  overlay.classList.add("hidden");
  updateHud();
}

function updateHud() {
  scoreEl.textContent = Math.floor(state.score);
  lightFill.style.width = `${Math.max(0, state.light)}%`;
  const flashReady = state.flashCooldown <= 0 && state.light >= 28;
  flashStatusEl.textContent = flashReady ? "Hazir" : `${Math.ceil(Math.max(0, state.flashCooldown))}sn`;
  flashStatusEl.classList.toggle("ready", flashReady);
  flashStatusEl.classList.toggle("cooling", !flashReady);
  bestScoreEl.textContent = state.best;
}

function getDrainRate() {
  const score = state.score;
  if (score < 2000) return 2.2;
  if (score < 5000) return 2.9;
  if (score < 8000) return 3.8;
  if (score < 10000) return 5.1;
  if (score < 13000) return 6.4;
  return 7.6;
}

function getDifficulty() {
  const timePressure = 1 + state.time / 70;
  const scorePressure = 1 + Math.min(1.6, state.score / 9000);
  return Math.min(2.7, Math.max(timePressure, scorePressure));
}

function chooseHazardType() {
  const score = state.score;
  const roll = Math.random();

  if (score >= 10000 && roll > 0.72) return "owl";
  if (score >= 8000 && roll > 0.56) return "cat";
  if (score >= 5000 && roll > 0.42) return "wolf";
  if (score >= 2000 && roll > 0.5) return "bat";
  if (roll > 0.84) return "bat";
  return "crow";
}

function getHazardStats(type, difficulty) {
  const stats = {
    crow: { radius: 30, speed: 175, drift: 82, damage: 22 },
    bat: { radius: 20, speed: 230, drift: 120, damage: 17 },
    wolf: { radius: 42, speed: 145, drift: 58, damage: 30 },
    cat: { radius: 23, speed: 260, drift: 170, damage: 20 },
    owl: { radius: 34, speed: 190, drift: 42, damage: 26 },
  }[type];

  return {
    radius: stats.radius * (0.9 + Math.random() * 0.18),
    speed: stats.speed * difficulty * (0.9 + Math.random() * 0.22),
    drift: (Math.random() - 0.5) * stats.drift,
    damage: stats.damage,
  };
}

function spawnHazard() {
  const difficulty = getDifficulty();
  const type = chooseHazardType();
  const stats = getHazardStats(type, difficulty);
  state.hazards.push({
    type,
    x: 35 + Math.random() * (canvas.width - 70),
    y: -50,
    radius: stats.radius,
    speed: stats.speed,
    drift: stats.drift,
    damage: stats.damage,
    spin: Math.random() * Math.PI,
    phase: Math.random() * Math.PI * 2,
  });
}

function spawnSpark() {
  state.sparks.push({
    x: 35 + Math.random() * (canvas.width - 70),
    y: -35,
    radius: 13,
    speed: 115 + Math.random() * 70,
    pulse: Math.random() * Math.PI * 2,
  });
}

function addParticles(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 210,
      vy: (Math.random() - 0.5) * 210,
      life: 0.45 + Math.random() * 0.35,
      color,
    });
  }
}

function addFloater(x, y, text, color) {
  state.floaters.push({
    x,
    y,
    text,
    color,
    life: 0.9,
    vy: -48,
  });
}

function useFlash() {
  if (!state.running || state.flashCooldown > 0 || state.light < 28) return;

  state.light -= 20;
  state.flashCooldown = 8;
  state.flashWave = 0.45;
  state.shake = 0.25;
  addParticles(player.x, player.y, "#ffd166", 34);

  const safeRadius = 170;
  state.hazards = state.hazards.filter((hazard) => {
    const hit = distance(player, hazard) < safeRadius;
    if (hit) {
      state.score += 22 * state.combo;
      addParticles(hazard.x, hazard.y, "#ffd166", 12);
    }
    return !hit;
  });
}

function announceUnlock(score, key, text) {
  if (state.score < score || state.announcedUnlocks.has(key)) return;

  state.announcedUnlocks.add(key);
  addFloater(canvas.width / 2, canvas.height * 0.28, text, "#ffffff");
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function endGame() {
  state.running = false;
  state.best = Math.max(state.best, Math.floor(state.score));
  localStorage.setItem("isikKacakcisiBest", String(state.best));
  updateHud();
  overlayText.textContent = `Sehir yine karardi. Skorun: ${Math.floor(state.score)}. Bir kosu daha isigi tasiyalim.`;
  startButton.textContent = "Tekrar Dene";
  overlay.classList.remove("hidden");
}

function update(dt) {
  if (!state.running) return;

  state.time += dt;
  state.score += dt * 10 + Math.max(0, state.light - 50) * dt * 0.04;
  state.light -= dt * getDrainRate();
  state.comboTimer = Math.max(0, state.comboTimer - dt);
  state.flashCooldown = Math.max(0, state.flashCooldown - dt);
  state.flashWave = Math.max(0, state.flashWave - dt);
  state.shake = Math.max(0, state.shake - dt);
  if (state.comboTimer <= 0) state.combo = 1;
  player.invincible = Math.max(0, player.invincible - dt);
  announceUnlock(5000, "wolf", "Kurt golgesi uyandi");
  announceUnlock(8000, "cat", "Sinsi golgeler indi");
  announceUnlock(10000, "owl", "Karanlik seni izliyor");

  let move = 0;
  if (state.keys.has("ArrowLeft") || state.keys.has("a")) move -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("d")) move += 1;
  player.x += move * player.speed * dt;
  if (state.pointerActive) {
    player.x += (state.pointerX - player.x) * Math.min(1, dt * 9);
  }
  player.x = Math.max(player.radius + 8, Math.min(canvas.width - player.radius - 8, player.x));

  state.spawnTimer -= dt;
  state.sparkTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnHazard();
    state.spawnTimer = Math.max(0.22, 0.85 - state.time * 0.005 - state.score * 0.000035);
  }
  if (state.sparkTimer <= 0) {
    spawnSpark();
    state.sparkTimer = 1.15 + Math.random() * 0.9;
  }

  for (const hazard of state.hazards) {
    hazard.y += hazard.speed * dt;
    hazard.phase += dt;
    if (hazard.type === "cat") {
      hazard.x += Math.sin(hazard.phase * 5.4) * hazard.drift * dt;
    } else if (hazard.type === "owl") {
      hazard.x += Math.sign(player.x - hazard.x) * Math.min(Math.abs(player.x - hazard.x), 90) * dt * 0.55;
      hazard.x += hazard.drift * dt;
    } else {
      hazard.x += hazard.drift * dt;
    }
    hazard.x = Math.max(hazard.radius, Math.min(canvas.width - hazard.radius, hazard.x));
    hazard.spin += dt * (hazard.type === "wolf" ? 1.1 : 2.4);
  }
  for (const spark of state.sparks) {
    spark.y += spark.speed * dt;
    spark.pulse += dt * 6;
  }
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  for (const floater of state.floaters) {
    floater.y += floater.vy * dt;
    floater.life -= dt;
  }

  state.hazards = state.hazards.filter((hazard) => hazard.y < canvas.height + 80);
  state.sparks = state.sparks.filter((spark) => spark.y < canvas.height + 60);
  state.particles = state.particles.filter((particle) => particle.life > 0);
  state.floaters = state.floaters.filter((floater) => floater.life > 0);

  for (let i = state.hazards.length - 1; i >= 0; i -= 1) {
    const hazard = state.hazards[i];
    if (distance(player, hazard) < player.radius + hazard.radius * 0.75 && player.invincible <= 0) {
      state.hazards.splice(i, 1);
      state.light -= hazard.damage || 24;
      state.combo = 1;
      state.comboTimer = 0;
      state.shake = 0.18;
      player.invincible = 0.75;
      addParticles(player.x, player.y, "#ff5f8f", 18);
    }
  }

  for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
    const spark = state.sparks[i];
    if (distance(player, spark) < player.radius + spark.radius + 5) {
      const gained = 45 * state.combo;
      state.sparks.splice(i, 1);
      state.light = Math.min(100, state.light + 14);
      state.score += gained;
      state.combo = Math.min(9, state.combo + 1);
      state.comboTimer = 3.2;
      addParticles(spark.x, spark.y, "#56e7ff", 16);
    }
  }

  if (state.light <= 0) endGame();
  updateHud();
}

function drawCity(lightPower) {
  const horizon = canvas.height * 0.72;
  ctx.fillStyle = "#05070d";
  ctx.fillRect(0, horizon, canvas.width, canvas.height - horizon);

  const buildings = [
    [20, 292, 90, 170], [128, 235, 70, 230], [220, 315, 110, 150],
    [360, 255, 95, 210], [500, 300, 76, 170], [610, 215, 125, 250],
    [770, 280, 78, 190], [865, 245, 82, 220],
  ];
  for (const [x, y, w, h] of buildings) {
    ctx.fillStyle = `rgba(10, 18, 29, ${0.9 - lightPower * 0.2})`;
    ctx.fillRect(x, y, w, h);
    const rows = Math.floor(h / 28);
    const cols = Math.floor(w / 22);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const lit = ((row * 7 + col * 11 + Math.floor(state.time)) % 5) < 2;
        if (lit && lightPower > 0.25) {
          ctx.fillStyle = `rgba(255, 209, 102, ${lightPower * 0.35})`;
          ctx.fillRect(x + 12 + col * 22, y + 14 + row * 28, 8, 10);
        }
      }
    }
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  const blink = player.invincible > 0 && Math.floor(player.invincible * 18) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 80);
  glow.addColorStop(0, "rgba(255, 241, 168, 0.9)");
  glow.addColorStop(0.32, "rgba(86, 231, 255, 0.35)");
  glow.addColorStop(1, "rgba(86, 231, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 80, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#56e7ff";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFlashWave() {
  if (state.flashWave <= 0) return;

  const progress = 1 - state.flashWave / 0.45;
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 8 - progress * 5;
  ctx.shadowBlur = 28;
  ctx.shadowColor = "#ffd166";
  ctx.beginPath();
  ctx.arc(player.x, player.y, 35 + progress * 160, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHazard(hazard) {
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  ctx.rotate(Math.sin(hazard.phase * 1.5) * 0.12);
  ctx.fillStyle = "#030409";
  ctx.strokeStyle = "rgba(255, 95, 143, 0.55)";
  ctx.lineWidth = 2.4;
  ctx.shadowBlur = 15;
  ctx.shadowColor = "rgba(255, 95, 143, 0.42)";

  if (hazard.type === "bat") drawBatShadow(hazard.radius);
  else if (hazard.type === "wolf") drawWolfShadow(hazard.radius);
  else if (hazard.type === "cat") drawCatShadow(hazard.radius);
  else if (hazard.type === "owl") drawOwlShadow(hazard.radius);
  else drawCrowShadow(hazard.radius);

  ctx.restore();
}

function drawCrowShadow(r) {
  ctx.beginPath();
  ctx.moveTo(-r * 1.35, -r * 0.12);
  ctx.quadraticCurveTo(-r * 0.72, -r * 0.92, -r * 0.12, -r * 0.22);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.52, r * 0.48, -r * 0.18);
  ctx.lineTo(r * 1.08, -r * 0.34);
  ctx.lineTo(r * 0.62, r * 0.02);
  ctx.quadraticCurveTo(r * 0.22, r * 0.42, -r * 0.12, r * 0.22);
  ctx.quadraticCurveTo(-r * 0.75, r * 0.74, -r * 1.35, -r * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBatShadow(r) {
  ctx.beginPath();
  ctx.moveTo(-r * 1.45, 0);
  ctx.lineTo(-r * 0.92, -r * 0.48);
  ctx.lineTo(-r * 0.42, -r * 0.2);
  ctx.lineTo(0, -r * 0.55);
  ctx.lineTo(r * 0.42, -r * 0.2);
  ctx.lineTo(r * 0.92, -r * 0.48);
  ctx.lineTo(r * 1.45, 0);
  ctx.lineTo(r * 0.76, r * 0.2);
  ctx.lineTo(r * 0.3, r * 0.04);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.3, r * 0.04);
  ctx.lineTo(-r * 0.76, r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawWolfShadow(r) {
  ctx.save();
  ctx.scale(1.08, 1);

  ctx.beginPath();
  ctx.moveTo(-r * 1.05, r * 0.18);
  ctx.quadraticCurveTo(-r * 0.56, -r * 0.42, r * 0.36, -r * 0.32);
  ctx.quadraticCurveTo(r * 0.74, -r * 0.3, r * 0.92, -r * 0.06);
  ctx.quadraticCurveTo(r * 0.58, r * 0.42, -r * 0.54, r * 0.38);
  ctx.quadraticCurveTo(-r * 0.92, r * 0.36, -r * 1.05, r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head, snout and ears are exaggerated so the silhouette reads as wolf on mobile.
  ctx.beginPath();
  ctx.moveTo(r * 0.62, -r * 0.2);
  ctx.lineTo(r * 1.18, -r * 0.38);
  ctx.lineTo(r * 1.42, -r * 0.16);
  ctx.lineTo(r * 1.12, r * 0.1);
  ctx.lineTo(r * 0.68, r * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.72, -r * 0.33);
  ctx.lineTo(r * 0.76, -r * 0.86);
  ctx.lineTo(r * 1.0, -r * 0.36);
  ctx.moveTo(r * 1.02, -r * 0.34);
  ctx.lineTo(r * 1.18, -r * 0.78);
  ctx.lineTo(r * 1.22, -r * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.82, -r * 0.06);
  ctx.quadraticCurveTo(-r * 1.36, -r * 0.62, -r * 1.68, -r * 0.2);
  ctx.quadraticCurveTo(-r * 1.35, r * 0.12, -r * 1.02, r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillRect(-r * 0.48, r * 0.22, r * 0.18, r * 0.52);
  ctx.fillRect(r * 0.22, r * 0.2, r * 0.18, r * 0.54);
  ctx.strokeRect(-r * 0.48, r * 0.22, r * 0.18, r * 0.52);
  ctx.strokeRect(r * 0.22, r * 0.2, r * 0.18, r * 0.54);

  ctx.restore();
}

function drawCatShadow(r) {
  ctx.beginPath();
  ctx.ellipse(0, r * 0.1, r * 0.78, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(r * 0.66, -r * 0.05, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.48, -r * 0.32);
  ctx.lineTo(r * 0.52, -r * 0.82);
  ctx.lineTo(r * 0.78, -r * 0.28);
  ctx.moveTo(r * 0.82, -r * 0.28);
  ctx.lineTo(r * 1.02, -r * 0.74);
  ctx.lineTo(r * 1.02, -r * 0.2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.72, r * 0.02);
  ctx.quadraticCurveTo(-r * 1.42, -r * 0.62, -r * 1.35, r * 0.2);
  ctx.stroke();
}

function drawOwlShadow(r) {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.82, r * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.58);
  ctx.lineTo(-r * 0.25, -r * 1.02);
  ctx.lineTo(0, -r * 0.62);
  ctx.lineTo(r * 0.25, -r * 1.02);
  ctx.lineTo(r * 0.5, -r * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 8;
  ctx.shadowColor = "rgba(255, 255, 255, 0.85)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
  ctx.beginPath();
  ctx.arc(-r * 0.26, -r * 0.12, r * 0.1, 0, Math.PI * 2);
  ctx.arc(r * 0.26, -r * 0.12, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpark(spark) {
  ctx.save();
  ctx.translate(spark.x, spark.y);
  const r = spark.radius + Math.sin(spark.pulse) * 3;
  ctx.shadowBlur = 22;
  ctx.shadowColor = "#56e7ff";
  ctx.fillStyle = "#56e7ff";
  ctx.beginPath();
  ctx.moveTo(0, -r - 7);
  ctx.lineTo(r * 0.55, -r * 0.2);
  ctx.lineTo(r + 7, 0);
  ctx.lineTo(r * 0.55, r * 0.2);
  ctx.lineTo(0, r + 7);
  ctx.lineTo(-r * 0.55, r * 0.2);
  ctx.lineTo(-r - 7, 0);
  ctx.lineTo(-r * 0.55, -r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 26px Segoe UI, system-ui, sans-serif";
  for (const floater of state.floaters) {
    const alpha = Math.max(0, Math.min(1, floater.life / 0.9));
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 18;
    ctx.shadowColor = floater.color;
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(4, 7, 12, 0.76)";
    ctx.fillStyle = floater.color;
    ctx.strokeText(floater.text, floater.x, floater.y);
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.restore();
}

function draw() {
  ctx.save();
  if (state.shake > 0) {
    const amount = state.shake * 18;
    ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  }

  const lightPower = Math.max(0.08, state.light / 100);
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, `rgba(${8 + lightPower * 18}, ${13 + lightPower * 26}, ${24 + lightPower * 38}, 1)`);
  sky.addColorStop(1, "#05070d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.globalAlpha = 0.18 + lightPower * 0.35;
  for (let i = 0; i < 42; i += 1) {
    const x = (i * 137 + Math.sin(state.time + i) * 8) % canvas.width;
    const y = 80 + ((i * 67) % 360);
    ctx.fillStyle = i % 3 === 0 ? "#ffd166" : "#56e7ff";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  drawCity(lightPower);
  for (const spark of state.sparks) drawSpark(spark);
  for (const hazard of state.hazards) drawHazard(hazard);
  drawParticles();
  drawFloaters();
  drawFlashWave();
  drawPlayer();

  ctx.save();
  const darkness = ctx.createRadialGradient(player.x, player.y, 65, player.x, player.y, 500 * lightPower + 120);
  darkness.addColorStop(0, "rgba(0, 0, 0, 0)");
  darkness.addColorStop(1, `rgba(0, 0, 0, ${0.82 - lightPower * 0.34})`);
  ctx.fillStyle = darkness;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  ctx.restore();
}

let previous = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - previous) / 1000);
  previous = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

startButton.addEventListener("click", resetGame);
window.addEventListener("keydown", (event) => {
  state.keys.add(event.key);
  if (event.key === " " && state.running) {
    event.preventDefault();
    useFlash();
  }
  if ((event.key === "Enter" || event.key === " ") && !state.running) resetGame();
});
window.addEventListener("keyup", (event) => state.keys.delete(event.key));

function pointerToCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  const clientX = event.touches ? event.touches[0].clientX : event.clientX;
  return ((clientX - rect.left) / rect.width) * canvas.width;
}

canvas.addEventListener("pointerdown", (event) => {
  const now = performance.now();
  if (state.lastTap && now - state.lastTap < 300) useFlash();
  state.lastTap = now;
  state.pointerActive = true;
  state.pointerX = pointerToCanvas(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (state.pointerActive) state.pointerX = pointerToCanvas(event);
});
window.addEventListener("pointerup", () => {
  state.pointerActive = false;
});

updateHud();
draw();
requestAnimationFrame(loop);
