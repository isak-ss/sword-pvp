export const MAX_HP = 100;
export const KILL_KEY_REWARD = 5;
export const PORTAL_HIT_LOCK_MS = 3000;
export const ATTACK_COOLDOWN_MS = 650;
export const BOT_RESPAWN_MS = 1600;

export const DEFAULT_SWORD = Object.freeze({
  name: "Vanlig sverd",
  damage: 15
});

export function createFighter(name, x, y, color, isPlayer = false) {
  return {
    name, x, y, color, isPlayer,
    hp: MAX_HP,
    alive: true,
    keys: 0,
    kills: 0,
    sword: { ...DEFAULT_SWORD },
    attackAt: 0,
    dashAt: 0,
    lastHitAt: Number.NEGATIVE_INFINITY,
    swingAt: Number.NEGATIVE_INFINITY,
    respawnAt: 0,
    dx: 1,
    dy: 0
  };
}

export function applyDamage(target, damage, now) {
  if (!target || !target.alive || damage <= 0) return false;
  target.hp = Math.max(0, target.hp - damage);
  target.lastHitAt = now;
  if (target.hp === 0) {
    target.alive = false;
    return true;
  }
  return false;
}

export function rewardKill(killer) {
  if (!killer) return;
  killer.keys = (killer.keys || 0) + KILL_KEY_REWARD;
  killer.kills = (killer.kills || 0) + 1;
}

export function canEnterPortal(fighter, now) {
  if (!fighter) return false;
  return now - fighter.lastHitAt >= PORTAL_HIT_LOCK_MS;
}

export function respawnFighter(fighter, x, y) {
  if (!fighter) return null;
  fighter.x = x;
  fighter.y = y;
  fighter.hp = MAX_HP;
  fighter.alive = true;
  fighter.attackAt = 0;
  fighter.dashAt = 0;
  fighter.lastHitAt = Number.NEGATIVE_INFINITY;
  fighter.swingAt = Number.NEGATIVE_INFINITY;
  fighter.respawnAt = 0;
  fighter.dx = 1;
  fighter.dy = 0;
  return fighter;
}

export function makeLobbySummary(fighters) {
  return fighters.map((fighter) => ({
    name: fighter.name,
    color: fighter.color,
    hp: fighter.alive ? Math.ceil(fighter.hp) : 0,
    alive: fighter.alive,
    keys: fighter.keys || 0,
    kills: fighter.kills || 0,
    swordName: fighter.sword?.name || DEFAULT_SWORD.name,
    swordDamage: fighter.sword?.damage || DEFAULT_SWORD.damage
  }));
}

export function canAttack(fighter, now) {
  return Boolean(fighter && fighter.alive && now >= fighter.attackAt);
}

export function canDash(fighter, now) {
  return Boolean(fighter && fighter.alive && now >= fighter.dashAt);
}

export function botRespawnTime(now) {
  return now + BOT_RESPAWN_MS;
}

export function normalizeMovement(dx, dy, deadZone = 0.08) {
  const length = Math.hypot(dx, dy);
  if (length <= deadZone) return null;
  return { x: dx / length, y: dy / length };
}

export function regenerateHealth(fighter, inDanger, seconds, rate = 8) {
  if (!fighter || !fighter.alive || inDanger || seconds <= 0 || fighter.hp >= MAX_HP) return 0;
  const before = fighter.hp;
  fighter.hp = Math.min(MAX_HP, fighter.hp + rate * seconds);
  return fighter.hp - before;
}
