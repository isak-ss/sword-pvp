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
  KILL_KEY_REWARD,
  PORTAL_HIT_LOCK_MS
} from "./core.js";

const results = document.getElementById("testResults");
const summary = document.getElementById("testSummary");
let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message || "Testen feilet");
}

function test(name, run) {
  const item = document.createElement("li");
  try {
    run();
    passed += 1;
    item.className = "pass";
    item.textContent = "✓ " + name;
  } catch (error) {
    failed += 1;
    item.className = "fail";
    item.textContent = "✗ " + name + " — " + error.message;
  }
  results.append(item);
}

test("Nye spillere starter med 100 HP, 0 nøkler og vanlig sverd", () => {
  const fighter = createFighter("Test", 10, 20, "#fff");
  assert(fighter.hp === 100, "Starthelsen skal være 100");
  assert(fighter.keys === 0, "Startnøkler skal være 0");
  assert(fighter.sword.name === "Vanlig sverd", "Feil startsverd");
});

test("Et treff trekker HP og lagrer tidspunktet for siste treff", () => {
  const target = createFighter("Target", 0, 0, "#fff");
  const knockedOut = applyDamage(target, 20, 500);
  assert(knockedOut === false, "Spilleren skal ikke bli slått ut av ett 20-skade treff");
  assert(target.hp === 80, "HP skal være 80");
  assert(target.lastHitAt === 500, "Trefftidspunktet ble ikke lagret");
});

test("Et kill gir nøyaktig 5 nøkler", () => {
  const killer = createFighter("Killer", 0, 0, "#fff");
  const target = createFighter("Target", 0, 0, "#fff");
  target.hp = 15;
  assert(applyDamage(target, 15, 900) === true, "Målet skal bli slått ut");
  rewardKill(killer);
  assert(killer.keys === KILL_KEY_REWARD, "Kill-belønningen skal være 5 nøkler");
  assert(killer.kills === 1, "Kill-telleren skal øke med 1");
});

test("Flere kills gir 5 nye nøkler hver gang", () => {
  const killer = createFighter("Killer", 0, 0, "#fff");
  rewardKill(killer);
  rewardKill(killer);
  rewardKill(killer);
  assert(killer.keys === 15, "Tre kills skal gi 15 nøkler");
});

test("Portalen er låst i 3 sekunder etter et treff", () => {
  const fighter = createFighter("Player", 0, 0, "#fff", true);
  applyDamage(fighter, 1, 1000);
  assert(canEnterPortal(fighter, 3999) === false, "Portalen skal fortsatt være låst før 3 sekunder");
  assert(canEnterPortal(fighter, 1000 + PORTAL_HIT_LOCK_MS) === true, "Portalen skal åpne etter nøyaktig 3 sekunder");
});

test("Respawn gir full HP, men beholder nøkler, kills og sverd", () => {
  const fighter = createFighter("Player", 0, 0, "#fff", true);
  fighter.keys = 25;
  fighter.kills = 5;
  fighter.sword = { name: "Is-sverd", damage: 24 };
  fighter.hp = 0;
  fighter.alive = false;
  respawnFighter(fighter, 250, 300);
  assert(fighter.alive === true && fighter.hp === 100, "Respawn skal gi 100 HP og levende status");
  assert(fighter.keys === 25 && fighter.kills === 5, "Fremgangen skal beholdes");
  assert(fighter.sword.name === "Is-sverd", "Sverdet skal beholdes");
  assert(fighter.x === 250 && fighter.y === 300, "Spilleren skal få ny posisjon");
});

test("Lobbyoversikten viser nøklene og sverdet til motstanderne", () => {
  const player = createFighter("DU", 0, 0, "#fff", true);
  const bot = createFighter("NOVA", 10, 10, "#f97316");
  bot.keys = 10;
  bot.sword = { name: "Flamme-sverd", damage: 20 };
  const rows = makeLobbySummary([player, bot]);
  assert(rows.length === 2, "Lobbyen skal vise begge spillerne");
  assert(rows[1].keys === 10, "Motstanderens nøkler mangler");
  assert(rows[1].swordName === "Flamme-sverd", "Motstanderens sverd mangler");
  assert(rows[1].swordDamage === 20, "Sverdskaden mangler");
});

test("En spiller som allerede er slått ut, kan ikke ta mer skade", () => {
  const fighter = createFighter("Player", 0, 0, "#fff");
  fighter.hp = 0;
  fighter.alive = false;
  assert(applyDamage(fighter, 20, 1200) === false, "En utslått spiller skal ikke bli truffet igjen");
  assert(fighter.hp === 0, "HP skal fortsatt være 0");
});


test("Sverdslaget har 650 ms angrepspause", () => {
  const fighter = createFighter("Player", 0, 0, "#fff");
  fighter.attackAt = 1650;
  assert(canAttack(fighter, 1649) === false, "Det skal ikke være mulig å slå før pausen er ferdig");
  assert(canAttack(fighter, 1650) === true, "Det skal være mulig å slå når pausen er ferdig");
});

test("Dash har 5 sekunders pause", () => {
  const fighter = createFighter("Player", 0, 0, "#fff");
  fighter.dashAt = 6000;
  assert(canDash(fighter, 5999) === false, "Dash skal være låst før fem sekunder");
  assert(canDash(fighter, 6000) === true, "Dash skal være klar etter fem sekunder");
});

test("Boter får respawne etter 1,6 sekunder", () => {
  assert(botRespawnTime(2000) === 3600, "Botens respawntid skal være 1,6 sekunder etter knockout");
});

test("Bevegelse normaliseres og dødsone stopper små bevegelser", () => {
  const diagonal = normalizeMovement(1, 1);
  assert(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 0.0001, "Diagonal bevegelse skal ikke bli raskere");
  assert(normalizeMovement(0.01, 0.01) === null, "Små joystickbevegelser skal ignoreres");
});

test("Helse fylles opp når det er trygt, men ikke når spilleren er i fare", () => {
  const fighter = createFighter("Player", 0, 0, "#fff");
  fighter.hp = 50;
  regenerateHealth(fighter, true, 1);
  assert(fighter.hp === 50, "Helsen skal ikke fylles opp i kamp");
  regenerateHealth(fighter, false, 1);
  assert(fighter.hp === 58, "Helsen skal øke med 8 per sekund når det er trygt");
  fighter.hp = 98;
  regenerateHealth(fighter, false, 1);
  assert(fighter.hp === 100, "Helsen skal ikke gå over 100");
});

summary.textContent = passed + " tester bestått · " + failed + " tester feilet";
summary.className = "summary " + (failed === 0 ? "pass" : "fail");
