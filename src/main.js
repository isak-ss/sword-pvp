import {
  createFighter,
  applyDamage,
  rewardKill,
  canEnterPortal,
  respawnFighter,
  makeLobbySummary,
  canAttack,
  canDash,
  botRespawnTime,
  normalizeMovement,
  regenerateHealth,
  ATTACK_COOLDOWN_MS
} from "./core.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const attackButton = document.getElementById("attack");
const dashButton = document.getElementById("dash");
const statusLine = document.getElementById("status");
const gameScreen = document.getElementById("gameScreen");
const lobbyScreen = document.getElementById("lobbyScreen");
const lobbyPlayers = document.getElementById("lobbyPlayers");
const pad = document.getElementById("pad");
const knob = document.getElementById("knob");

const botNames = ["NOVA", "BLAZE", "FROST"];
const botColors = ["#f97316", "#ef4444", "#38bdf8"];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

let player;
let bots;
let pressed = Object.create(null);
let joystick = { x: 0, y: 0 };
let joystickActive = false;
let running = true;
let gameMode = "arena";
let lastFrame = 0;

function resetGame() {
  player = createFighter("DU", W / 2, H / 2, "#a78bfa", true);
  bots = botNames.map((name, index) =>
    createFighter(name, 130 + index * 300, 100 + index * 70, botColors[index])
  );
  pressed = Object.create(null);
  joystick = { x: 0, y: 0 };
  running = true;
  gameMode = "arena";
  gameScreen.hidden = false;
  lobbyScreen.hidden = true;
  attackButton.textContent = "⚔ SLÅ";
  statusLine.textContent = "Slå botene! Hvert kill gir 5 nøkler. Gå gjennom portalen for å komme til lobbyen.";
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestOpponent(fighter) {
  const opponents = [player, ...bots].filter((other) => other !== fighter && other.alive);
  opponents.sort((a, b) => distance(fighter, a) - distance(fighter, b));
  return opponents[0] || null;
}

function handleKnockout(killer, target, now) {
  rewardKill(killer);

  if (target === player) {
    running = false;
    // Samme SLÅ-knapp brukes både til angrep og respawn.
    attackButton.textContent = "⚔ SLÅ";
    statusLine.textContent = "Du ble slått ut av " + killer.name + "! Trykk SLÅ for å spawne på nytt.";
  } else {
    target.respawnAt = botRespawnTime(now);
  }

  if (killer === player) {
    statusLine.textContent = "Du slo ut " + target.name + " og fikk 5 nøkler! Du har " + player.keys + " nøkler.";
  }
}

function attack(fighter, now) {
  if (!canAttack(fighter, now)) return;
  fighter.attackAt = now + ATTACK_COOLDOWN_MS;
  fighter.swingAt = now;

  const target = nearestOpponent(fighter);
  if (!target) return;

  const distanceToTarget = distance(fighter, target);
  if (distanceToTarget > 0) {
    fighter.dx = (target.x - fighter.x) / distanceToTarget;
    fighter.dy = (target.y - fighter.y) / distanceToTarget;
  }

  if (distanceToTarget <= 76) {
    const wasKnockedOut = applyDamage(target, fighter.sword.damage, now);
    if (wasKnockedOut) handleKnockout(fighter, target, now);
  }
}

function move(fighter, dx, dy, speed, seconds) {
  const direction = normalizeMovement(dx, dy);
  if (!direction) return;
  dx = direction.x;
  dy = direction.y;
  fighter.dx = dx;
  fighter.dy = dy;
  fighter.x = clamp(fighter.x + dx * speed * seconds, 25, W - 25);
  fighter.y = clamp(fighter.y + dy * speed * seconds, 25, H - 25);
}

function chooseSafeSpawn() {
  const candidates = [
    { x: 90, y: 90 },
    { x: W - 90, y: 90 },
    { x: 90, y: H - 110 },
    { x: W - 90, y: H - 110 },
    { x: W / 2, y: 140 },
    { x: W / 2, y: H / 2 }
  ];
  const livingBots = bots.filter((bot) => bot.alive);
  if (livingBots.length === 0) return candidates[0];

  return candidates
    .map((point) => ({
      ...point,
      nearestEnemy: Math.min(...livingBots.map((bot) => distance(point, bot)))
    }))
    .sort((a, b) => b.nearestEnemy - a.nearestEnemy)[0];
}

function respawnPlayer() {
  const spawn = chooseSafeSpawn();
  respawnFighter(player, spawn.x, spawn.y);
  pressed = Object.create(null);
  joystick = { x: 0, y: 0 };
  knob.style.transform = "translate(0,0)";
  attackButton.textContent = "⚔ SLÅ";
  running = true;
  statusLine.textContent = "Du er tilbake! Nøklene og killene dine er beholdt.";
}

function enterLobby() {
  if (gameMode !== "arena" || !player.alive) return;
  gameMode = "lobby";
  running = false;

  const summary = makeLobbySummary([player, ...bots]);
  lobbyPlayers.replaceChildren();

  for (const item of summary) {
    const card = document.createElement("div");
    card.className = "lobby-player";

    const dot = document.createElement("span");
    dot.className = "lobby-dot";
    dot.style.background = item.color;

    const info = document.createElement("div");
    info.className = "lobby-info";

    const name = document.createElement("div");
    name.className = "lobby-name";
    name.textContent = item.name;

    const meta = document.createElement("div");
    meta.className = "lobby-meta";
    meta.textContent =
      "Nøkler: " + item.keys +
      " · Sverd: " + item.swordName +
      " (" + item.swordDamage + " skade)" +
      " · " + item.hp + " HP" +
      " · Kills: " + item.kills;

    info.append(name, meta);

    const state = document.createElement("span");
    state.className = "lobby-state" + (item.alive ? "" : " out");
    state.textContent = item.alive ? "I ARENAEN" : "SLÅTT UT";

    card.append(dot, info, state);
    lobbyPlayers.append(card);
  }

  gameScreen.hidden = true;
  lobbyScreen.hidden = false;
}

function leaveLobby() {
  if (gameMode !== "lobby") return;
  gameMode = "arena";
  respawnFighter(player, W / 2, H - 165);
  running = true;
  lobbyScreen.hidden = true;
  gameScreen.hidden = false;
  statusLine.textContent = "Tilbake i arenaen! Gå gjennom den blå portalen for å komme til lobbyen.";
}

function update(now, dt) {
  if (!player.alive) return;

  const horizontal =
    (pressed.a || pressed.arrowleft ? -1 : 0) +
    (pressed.d || pressed.arrowright ? 1 : 0) +
    joystick.x;
  const vertical =
    (pressed.w || pressed.arrowup ? -1 : 0) +
    (pressed.s || pressed.arrowdown ? 1 : 0) +
    joystick.y;

  const oldX = player.x;
  const oldY = player.y;
  move(player, horizontal, vertical, 220, dt);

  const portalDistance = Math.hypot(player.x - W / 2, player.y - (H - 70));
  if (portalDistance < 52) {
    if (canEnterPortal(player, now)) {
      enterLobby();
      return;
    }
    player.x = oldX;
    player.y = oldY;
    const remaining = Math.max(0, 3000 - (now - player.lastHitAt));
    statusLine.textContent = "Portalen er låst! Vent " + (remaining / 1000).toFixed(1) + " sekunder etter siste treff.";
  } else if (statusLine.textContent.startsWith("Portalen er låst!")) {
    statusLine.textContent = "Gå gjennom den blå portalen nederst for å komme til lobbyen.";
  }

  if (pressed.space) attack(player, now);

  for (const bot of bots) {
    if (!bot.alive) {
      if (now >= bot.respawnAt) {
        const spawnX = 60 + Math.random() * (W - 120);
        const spawnY = 60 + Math.random() * (H - 120);
        respawnFighter(bot, spawnX, spawnY);
      }
      continue;
    }

    const target = nearestOpponent(bot);
    if (!target) continue;

    let dx = target.x - bot.x;
    let dy = target.y - bot.y;
    const d = Math.hypot(dx, dy) || 1;

    if (bot.hp <= 30) {
      dx = -dx;
      dy = -dy;
    } else if (d < 64) {
      attack(bot, now);
      dx = 0;
      dy = 0;
    }

    move(bot, dx, dy, 135, dt);
  }

  const inDanger = bots.some((bot) => bot.alive && distance(bot, player) < 160);
  regenerateHealth(player, inDanger, dt);
}

function drawFighter(fighter, now) {
  if (!fighter.alive) return;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);

  ctx.fillStyle = "#0008";
  ctx.beginPath();
  ctx.ellipse(0, 19, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fighter.color;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.stroke();

  const baseAngle = Math.atan2(fighter.dy, fighter.dx);
  const swingAge = now - fighter.swingAt;
  const swinging = swingAge >= 0 && swingAge < 280;
  const progress = swinging ? swingAge / 280 : 1;
  const swingOffset = swinging ? -1.25 + 1.8 * (progress * progress * (3 - 2 * progress)) : 0;

  if (swinging) {
    ctx.save();
    ctx.globalAlpha = (1 - progress) * 0.8;
    ctx.strokeStyle = "#9ee7ff";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 48, baseAngle - 1.25, baseAngle + 0.55);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(baseAngle + swingOffset);
  ctx.strokeStyle = "#dbeafe";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(10, 3);
  ctx.lineTo(27, 3);
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(25, -3, 8, 12);
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(31, -4);
  ctx.lineTo(68, 0);
  ctx.lineTo(31, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(35, 0);
  ctx.lineTo(64, 0);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#111827";
  ctx.fillRect(-22, -31, 44, 6);
  ctx.fillStyle = fighter.hp > 50 ? "#22c55e" : fighter.hp > 25 ? "#eab308" : "#ef4444";
  ctx.fillRect(-22, -31, 44 * fighter.hp / 100, 6);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(fighter.name, 0, -38);
  ctx.restore();
}

function render() {
  const now = performance.now();
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "#ffffff0c";

  for (let x = 0; x < W; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  bots.forEach((bot) => drawFighter(bot, now));
  drawFighter(player, now);

  if (!player.alive) {
    ctx.fillStyle = "rgba(5,10,20,.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 36px system-ui";
    ctx.fillText("DU BLE SLÅTT UT", W / 2, H / 2 - 8);
    ctx.font = "bold 20px system-ui";
    ctx.fillText("Trykk SPACE eller SLÅ for å spawne", W / 2, H / 2 + 30);
  }

  document.getElementById("hp").textContent = "DU: " + Math.ceil(player.hp) + " HP";
  document.getElementById("bots").textContent = "BOTS: " + bots.filter((bot) => bot.alive).length;
  document.getElementById("score").textContent = "KILLS: " + player.kills + " · NØKLER: " + player.keys;
}

function dashPlayer() {
  if (gameMode !== "arena") return;
  const now = performance.now();
  if (!canDash(player, now)) return;
  player.dashAt = now + 5000;

  let dx = joystick.x;
  let dy = joystick.y;
  if (Math.hypot(dx, dy) < 0.1) {
    dx = (pressed.a || pressed.arrowleft ? -1 : 0) + (pressed.d || pressed.arrowright ? 1 : 0);
    dy = (pressed.w || pressed.arrowup ? -1 : 0) + (pressed.s || pressed.arrowdown ? 1 : 0);
  }
  if (Math.hypot(dx, dy) < 0.1) {
    dx = player.dx;
    dy = player.dy;
  }
  move(player, dx, dy, 600, 0.25);
}

function attackButtonPressed() {
  if (!player || gameMode !== "arena") return;

  // Ett vanlig click-event fungerer for mus, touch og tastatur.
  // Ikke kall preventDefault her: det kan stoppe nettleserens click på touch.
  if (!player.alive || !running) {
    respawnPlayer();
    return;
  }

  attack(player, performance.now());
}

function joystickMove(event) {
  const rect = pad.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;
  const length = Math.hypot(dx, dy);
  const max = Math.max(1, (rect.width - 48) / 2);
  if (length > max) {
    dx = dx / length * max;
    dy = dy / length * max;
  }
  joystick = { x: dx / max, y: dy / max };
  knob.style.transform = "translate(" + dx + "px," + dy + "px)";
}

function stopJoystick() {
  joystickActive = false;
  joystick = { x: 0, y: 0 };
  knob.style.transform = "translate(0,0)";
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.04) || 0;
  lastFrame = now;
  if (running && gameMode === "arena") update(now, dt);
  render();
  requestAnimationFrame(frame);
}

function isSpaceKey(event) {
  return event.code === "Space" ||
    event.key === " " ||
    event.key === "Spacebar" ||
    event.keyCode === 32;
}

// Capture på document gjør at Space registreres selv om en knapp eller
// et annet element i spillet har tastaturfokus.
document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const isSpace = isSpaceKey(event);

  if (isSpace) {
    event.preventDefault();
    event.stopPropagation();

    if (gameMode !== "arena" || !player) return;

    // Respawn skal skje på første Space-trykk, også hvis keydown
    // kommer som repeat etter at spilleren allerede er slått ut.
    if (!player.alive) {
      respawnPlayer();
      return;
    }

    if (event.repeat || !running) return;
    pressed.space = true;
    attack(player, performance.now());
    return;
  }

  if (event.repeat && key.startsWith("arrow")) return;
  pressed[key] = true;
  if (key === "shift") dashPlayer();
}, true);

document.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (isSpaceKey(event)) {
    pressed.space = false;
    return;
  }
  pressed[key] = false;
}, true);

// Mus og touch bruker pointerdown, slik at respawn ikke er avhengig av
// at nettleseren lager et click-event etterpå. Tastatur bruker click.
function handleAttackPointer(event) {
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  attackButtonPressed();
}
attackButton.addEventListener("pointerdown", handleAttackPointer);
attackButton.addEventListener("click", (event) => {
  // detail === 0 betyr vanligvis tastatur/tilgjengelighetsaktivering.
  if (event.detail === 0) attackButtonPressed();
});
dashButton.addEventListener("click", (event) => {
  event.preventDefault();
  dashPlayer();
});

pad.addEventListener("pointerdown", (event) => {
  joystickActive = true;
  pad.setPointerCapture(event.pointerId);
  joystickMove(event);
});
pad.addEventListener("pointermove", (event) => {
  if (joystickActive) joystickMove(event);
});
pad.addEventListener("pointerup", stopJoystick);
pad.addEventListener("pointercancel", stopJoystick);
pad.addEventListener("lostpointercapture", stopJoystick);

document.getElementById("returnArena").addEventListener("click", leaveLobby);

resetGame();
requestAnimationFrame(frame);
