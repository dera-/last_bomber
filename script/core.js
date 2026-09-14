"use strict";

var RADIUS = 140;
var CONTACT_RADIUS = 16, CONTACT_OFFSET_Y = -16;
function blastRadius(count) { return count >= 10 ? 140 : count >= 6 ? 120 : count >= 2 ? 95 : 70; }
var GOLD_TIMES = [12, 27, 42, 52];
var BEHAVIORS = ["chase", "chase", "chase", "ambush", "ambush", "ambush", "ambush", "wander", "wander", "flee"];
function resultGrade(score, interacted) {
  if (!interacted || score <= 0) return "G";
  var thresholds = [250000, 220000, 180000, 140000, 100000, 60000, 30000, 1];
  var grades = ["SS", "S", "A", "B", "C", "D", "E", "F"];
  for (var i = 0; i < thresholds.length; i++) if (score >= thresholds[i]) return grades[i];
  return "G";
}
function resultComment(score) {
  if (score >= 220000) return ["ここまで鮮やかに祓えるなんて、私も驚いたわ。", "あなたとなら、どんな除霊の依頼も怖くないわね。"];
  if (score >= 180000) return ["見事な大連鎖。悪霊たちも観念したわね。", "これが、爆破霊媒師の仕事よ。"];
  if (score >= 140000) return ["連鎖がきれいにつながったわ。", "この廃墟も、ずいぶん静かになったわね。"];
  if (score >= 100000) return ["いい調子。除霊のコツがつかめてきたわね。", "次は、もっと大きな連鎖を狙いましょう。"];
  if (score >= 60000) return ["お疲れさま。ちゃんと除霊できたわ。", "爆弾を近くにつなぐと、もっと強くなるわよ。"];
  return ["まずは無事に戻れたことが大事よ。", "次は悪霊を避けて、爆弾の連鎖を伸ばしましょう。"];
}
function chooseRoamTarget(e, peers, random) {
  var best, bestCost = Infinity;
  // Reserve sparsely occupied interior regions, rather than repeatedly turning at spawn edges.
  for (var row = 0; row < 3; row++) for (var col = 0; col < 6; col++) {
    var candidate = { x: 120 + col * 208, y: 220 + row * 175 };
    var cost = random() * 0.35 + (distance(e, candidate) < 100 ? 2 : 0);
    peers.forEach(function (other) {
      if (other === e) return;
      cost += Math.max(0, 1 - distance(other, candidate) / 190) * 2;
      var reserved = other.home || other.roamTarget;
      if (reserved) cost += Math.max(0, 1 - distance(reserved, candidate) / 130) * 3;
    });
    if (cost < bestCost) { bestCost = cost; best = candidate; }
  }
  return { x: best.x + (random() - 0.5) * 40, y: best.y + (random() - 0.5) * 28 };
}
function moveEnemy(e, player, bombs, speed, dt, random, peers) {
  var dx, dy, behavior = e.behavior || "chase";
  peers = peers || [];
  if (behavior === "ambush") {
    // Choose one interior post and keep it fixed for this enemy's lifetime.
    if (!e.home) e.home = chooseRoamTarget(e, peers, random);
    var target = distance(e.home, player) <= 140 ? player : e.home;
    var remaining = distance(e, target);
    if (remaining > 0) {
      var travel = Math.min(remaining, speed * dt);
      e.x += (target.x - e.x) / remaining * travel;
      e.y += (target.y - e.y) / remaining * travel;
    }
    return;
  }
  var pursuing = behavior === "chase";
  if (pursuing) { dx = player.x - e.x; dy = player.y - e.y; }
  else {
    e.roamClock = (e.roamClock || 0) - dt;
    if (!e.roamTarget || e.roamClock <= 0 || distance(e, e.roamTarget) < 30) {
      e.roamTarget = chooseRoamTarget(e, peers, random); e.roamClock = 10 + random() * 4;
    }
    var targetDistance = Math.max(1, distance(e, e.roamTarget));
    dx = (e.roamTarget.x - e.x) / targetDistance; dy = (e.roamTarget.y - e.y) / targetDistance;
    // Local separation keeps nearby spirits from travelling as one overlapping clump.
    peers.forEach(function (other) {
      if (other === e) return;
      var d = distance(e, other);
      if (d < 76) {
        var angle = (e.id || 1) * 2.39996;
        dx += (d > 0.01 ? (e.x - other.x) / d : Math.cos(angle)) * (1 - d / 76) * 1.1;
        dy += (d > 0.01 ? (e.y - other.y) / d : Math.sin(angle)) * (1 - d / 76) * 1.1;
      }
    });
    // Only nearby, unexploded bombs repel these spirits; otherwise they disperse.
    if (behavior === "flee") {
      var nearest, nearestDistance = 140;
      bombs.forEach(function (bomb) {
        var d = distance(e, bomb);
        if (!bomb.exploded && d < nearestDistance) { nearest = bomb; nearestDistance = d; }
      });
      if (nearest) {
        var escapeAngle = (e.id || 1) * 2.39996;
        dx += (nearestDistance > 0.01 ? (e.x - nearest.x) / nearestDistance : Math.cos(escapeAngle)) * 3;
        dy += (nearestDistance > 0.01 ? (e.y - nearest.y) / nearestDistance : Math.sin(escapeAngle)) * 3;
        // Slide along walls instead of continually pushing into the boundary.
        if ((e.x <= 45 && dx < 0) || (e.x >= 1235 && dx > 0)) { dy += dy >= 0 ? Math.abs(dx) : -Math.abs(dx); dx = 0; }
        if ((e.y <= 177 && dy < 0) || (e.y >= 607 && dy > 0)) { dx += dx >= 0 ? Math.abs(dy) : -Math.abs(dy); dy = 0; }
      }
    }
    dx += Math.max(0, (100 - e.x) / 70) - Math.max(0, (e.x - 1180) / 70);
    dy += Math.max(0, (210 - e.y) / 48) - Math.max(0, (e.y - 574) / 48);

  }
  var length = Math.sqrt(dx * dx + dy * dy);
  if (length > 0.001) {
    var amount = pursuing ? Math.min(length, speed * dt) : speed * dt;
    e.x = Math.max(30, Math.min(1250, e.x + dx / length * amount));
    e.y = Math.max(162, Math.min(622, e.y + dy / length * amount));
  }
}
function enemyValue(enemy) { return enemy.gold ? 1500 : 500; }
function chainTier(count) { return count >= 20 ? 3 : count >= 15 ? 2 : count >= 10 ? 1 : 0; }
function distanceSquared(a, b) { var x = a.x - b.x, y = a.y - b.y; return x * x + y * y; }
function distance(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
function multiplier(n) { return 1 + Math.max(0, n - 1) * 0.25; }
// Breadth-first traversal also supplies a physically connected detonation order.
function groups(bombs) {
  var seen = {}, result = [];
  bombs.forEach(function (_, start) {
    if (seen[start]) return;
    var queue = [start], group = []; seen[start] = true;
    for (var q = 0; q < queue.length; q++) {
      var i = queue[q]; group.push(bombs[i]);
      bombs.forEach(function (b, j) {
        if (!seen[j] && distanceSquared(bombs[i], b) <= RADIUS * RADIUS) { seen[j] = true; queue.push(j); }
      });
    }
    result.push(group);
  });
  return result.sort(function (a, b) { return b.length - a.length; });
}
function plan(bombs, enemies) {
  var components = groups(bombs), claimed = {}, steps = [], points = 0, goldKills = 0;
  components.forEach(function (group) {
    group.forEach(function (bomb, index) {
      var kills = [], base = 0, gold = 0;
      enemies.forEach(function (enemy) {
        if (!claimed[enemy.id] && distanceSquared(bomb, enemy) <= blastRadius(group.length) * blastRadius(group.length)) { claimed[enemy.id] = true; kills.push(enemy.id); base += enemyValue(enemy); if (enemy.gold) gold++; }
      });
      var score = Math.round(base * multiplier(group.length));
      goldKills += gold;
      points += score; steps.push({ bomb: bomb, kills: kills, goldKills: gold, score: score, chain: index + 1, size: group.length, radius: blastRadius(group.length) });
    });
  });
  var full = bombs.length >= 15 && components.length === 1;
  var bonus = full ? 100 * bombs.length * (bombs.length - 1) : 0;
  return { groups: components, steps: steps, points: points, goldKills: goldKills, full: full, bonus: bonus, total: points + bonus, kills: Object.keys(claimed).length };
}
function Game(random, duration) {
  this.random = random; this.duration = duration || 60; this.time = 0;
  this.player = { x: 640, y: 405 }; this.destination = { x: 640, y: 405 };
  this.bombs = []; this.enemies = []; this.events = []; this.score = 0;
  this.scoringEnabled = true; this.onScoreChanged = null;
  this.best = 0; this.hits = 0; this.dodges = 0; this.invincible = 0; this.dodgeCooldown = 0;
  this.spawnClock = 2; this.bombClock = 0; this.survivalStep = 0; this.id = 0;
  this.goldSpawned = 0;
  this.behaviorBag = [];
  this.breakdown = { chain: 0, survival: 0, dodge: 0 }; this.finished = false;
}
Game.prototype.assignBehavior = function (enemy) {
  if (!this.behaviorBag.length) {
    this.behaviorBag = BEHAVIORS.slice();
    for (var i = this.behaviorBag.length - 1; i > 0; i--) {
      var j = Math.floor(this.random() * (i + 1)), value = this.behaviorBag[i];
      this.behaviorBag[i] = this.behaviorBag[j]; this.behaviorBag[j] = value;
    }
  }
  enemy.behavior = this.behaviorBag.pop();
  return enemy;
};
Game.prototype.move = function (x, y) { this.destination = { x: Math.max(42, Math.min(1238, x)), y: Math.max(162, Math.min(622, y)) }; };
Game.prototype.emit = function (text, color) { this.events.push({ text: text, color: color || "#c8fa6c" }); };
Game.prototype.add = function (value, category) {
  if (!this.scoringEnabled || !value) return 0;
  value = Math.max(-this.score, value);
  if (!value) return 0;
  this.score += value;
  if (category) this.breakdown[category] = (this.breakdown[category] || 0) + value;
  if (this.onScoreChanged) this.onScoreChanged(this.score, value, category);
  return value;
};
Game.prototype.update = function (dt) {
  if (this.finished) return;
  dt = Math.min(dt, this.duration - this.time); this.time += dt;
  this.invincible = Math.max(0, this.invincible - dt); this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
  var p = this.player, d = distance(p, this.destination), speed = this.invincible > 2.15 ? 150 : 220;
  if (d > 1) { var amount = Math.min(d, speed * dt); p.x += (this.destination.x - p.x) / d * amount; p.y += (this.destination.y - p.y) / d * amount; }
  this.bombClock += dt;
  if (this.bombClock + 1e-7 >= 3) {
    this.bombClock = Math.max(0, this.bombClock - 3); this.bombs.push({ x: p.x, y: p.y, id: ++this.id });
    var count = groups(this.bombs)[0].length;
    if (count > this.best) {
      for (var n = Math.max(2, this.best + 1); n <= count; n++) this.add(20 * n + 10, "chain");
      this.best = count; if (count >= 2) this.emit("LINK!  CHAIN " + count);
    }
  }
  this.spawnClock -= dt;
  if (this.spawnClock <= 0) {
    this.spawnClock += 48 / 62;
    if (this.time <= this.duration - 10 && this.enemies.filter(function (e) { return !e.gold; }).length < 62) {
      var side = Math.floor(this.random() * 4), along = this.random();
      this.enemies.push(this.assignBehavior({ id: ++this.id, x: side < 2 ? (side ? 1258 : 22) : 30 + along * 1220, y: side < 2 ? 160 + along * 465 : (side === 2 ? 148 : 634), near: false, touched: false }));
    }
  }
  var self = this;
  // Fixed time and entry point for each golden enemy, independent of movement/RNG.
  var goldEntries = [{ x: 60, y: 190 }, { x: 1220, y: 590 }, { x: 1220, y: 190 }, { x: 60, y: 590 }];
  while (this.goldSpawned < GOLD_TIMES.length && this.time + 1e-7 >= GOLD_TIMES[this.goldSpawned]) {
    var entry = goldEntries[this.goldSpawned++];
    this.enemies.push(this.assignBehavior({ id: ++this.id, x: entry.x, y: entry.y, near: false, touched: false, gold: true }));
    this.emit("GOLD", "#ffe17b");
  }
  this.enemies.forEach(function (e) {
    var velocity = 32 + 16 * self.time / self.duration;
    moveEnemy(e, { x: p.x, y: p.y + CONTACT_OFFSET_Y }, self.bombs, velocity, dt, self.random, self.enemies);
    var ed = distance(p, e);
    if (ed < 50) e.near = true;
    var contactDistance = distance({ x: p.x, y: p.y + CONTACT_OFFSET_Y }, e);
    if (contactDistance < CONTACT_RADIUS) {
      e.touched = true;
      if (self.invincible === 0) {
        self.hits++; self.invincible = 2.5;
        var lost = -self.add(-500, "damage");
        var dx = (p.x - e.x) / (ed || 1), dy = (p.y - e.y) / (ed || 1);
        p.x = Math.max(42, Math.min(1238, p.x + dx * 48)); p.y = Math.max(162, Math.min(622, p.y + dy * 48));
        var closest = self.bombs.slice().sort(function (a, b) { return distance(p, a) - distance(p, b); })[0];
        if (closest && distance(p, closest) <= 148) self.bombs.splice(self.bombs.indexOf(closest), 1);
        self.emit("HIT -" + lost, "#ff887c");
      }
    }
    if (e.near && ed > 72) {
      if (!e.touched && self.dodgeCooldown === 0) { self.add(30, "dodge"); self.dodges++; self.dodgeCooldown = 2; self.emit("DODGE! +30", "#78dce8"); }
      e.near = false; e.touched = false;
    }
  });
  var milestone = Math.floor((this.time + 1e-7) / 10), bonuses = [300, 450, 600, 750, 880, 1000];
  while (this.survivalStep < Math.min(milestone, 6)) { var bonus = bonuses[this.survivalStep++]; this.add(bonus, "survival"); this.emit("SURVIVE +" + bonus, "#78dce8"); }
  if (this.time >= this.duration - 1e-7) this.finished = true;
};
// Rebuild stationary bomb topology only after placement/removal (or coordinate changes).
Game.prototype.preview = function () {
  var cache = this._topology, bombs = this.bombs, changed = !cache || cache.bombs.length !== bombs.length;
  if (!changed) for (var i = 0; i < bombs.length; i++) {
    if (cache.bombs[i] !== bombs[i] || cache.coords[i * 2] !== bombs[i].x || cache.coords[i * 2 + 1] !== bombs[i].y) { changed = true; break; }
  }
  if (changed) {
    cache = this._topology = { bombs: bombs.slice(), coords: [], groups: groups(bombs), edges: [] };
    bombs.forEach(function (b) { cache.coords.push(b.x, b.y); });
    cache.groups.forEach(function (group) {
      for (var a = 0; a < group.length; a++) for (var b = a + 1; b < group.length; b++) {
        if (distanceSquared(group[a], group[b]) <= RADIUS * RADIUS) cache.edges.push({ a: group[a], b: group[b], size: group.length });
      }
    });
  }
  var points = 0, target = 0, targeted = {}, components = cache.groups;
  this.enemies.forEach(function (enemy) {
    for (var g = 0; g < components.length; g++) {
      var group = components[g], radius = blastRadius(group.length);
      for (var b = 0; b < group.length; b++) {
        if (distanceSquared(group[b], enemy) <= radius * radius) {
          points += Math.round(enemyValue(enemy) * multiplier(group.length));
          if (g === 0) { target++; targeted[enemy.id] = true; }
          return;
        }
      }
    }
  });
  var full = bombs.length >= 15 && components.length === 1;
  return { groups: components, edges: cache.edges, targeted: targeted, target: target,
    current: components.length ? components[0].length : 0,
    total: points + (full ? 100 * bombs.length * (bombs.length - 1) : 0) };
};
module.exports = { Game: Game, groups: groups, plan: plan, multiplier: multiplier, distance: distance, RADIUS: RADIUS, CONTACT_RADIUS: CONTACT_RADIUS, CONTACT_OFFSET_Y: CONTACT_OFFSET_Y, blastRadius: blastRadius, enemyValue: enemyValue, chainTier: chainTier, moveEnemy: moveEnemy, resultComment: resultComment, resultGrade: resultGrade };
