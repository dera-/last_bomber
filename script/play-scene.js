"use strict";
var core = require("./core"), HeroAnimation = require("./hero-animation"), createUI = require("./ui");
module.exports = function (shared, onFinish) {
  var game = shared.game, imageIds = ["gameFont", "heroAnimation", "ghost", "goldGhost", "sealBomb", "purify", "ruins"];
  var scene = new g.Scene({ game: game, assetIds: imageIds.concat(["gameBgm", "place", "link", "survival", "dodge", "hit", "tick", "blast", "bigBlast", "megaBlast", "gold"]) });
  scene.onPointDownCapture.add(shared.recordInteraction);
  scene.onLoad.add(function () {
    var ui = createUI(scene, imageIds), view = ui.view, label = ui.label, set = ui.set, rect = ui.rect, number = ui.number, line = ui.line, ring = ui.ring, sprite = ui.sprite, drawHero = ui.drawHero;
    var duration = shared.duration, heroAnimation = new HeroAnimation();
    var state = new core.Game(function () { return game.random.generate(); }, duration);
    shared.state = state; state.scoringEnabled = shared.interacted;
    state.onScoreChanged = function (score) { game.vars.gameState.score = score; };
    var bgm = scene.asset.getAudioById("gameBgm").play(); bgm.changeVolume(shared.audio.bgm ? 0.14 : 0);
    scene.onStateChange.add(function (state) { if (state === "before-destroyed") bgm.stop(); });
    var phase = "play", clock = 0, elapsed = 0, flashes = [], sparks = [], preview = state.preview();
    var finalPlan, nextStep = 0, kills = 0, explosionChain = 0, midScore = 0, lastSecond = -1;
    var shake = 0, chainCelebration = 0;
    var sePlayers = [];
    function compactAlive(list) { var count = 0; for (var i = 0; i < list.length; i++) if (list[i].life > 0) list[count++] = list[i]; list.length = count; }
    var enemyOrder = [], enemySource = null, enemyCount = -1;
    function sound(id) { if (!shared.audio.se) return; var player = scene.asset.getAudioById(id).play(); player.changeVolume(0.22); sePlayers.push(player); }
    rect(0, 0, 1280, 720, "#101b22");
    var board = new g.E({ scene: scene, width: 1280, height: 720, touchable: true }); view.append(board);
    board.renderSelf = function (r) {
      sprite(r, "ruins", 24, 140, 1232, 504);
      var group = preview.groups[0] || [];
      preview.edges.forEach(function (edge) {
        if (edge.a.exploded || edge.b.exploded) return;
        var color = edge.size >= 10 ? "#ffe17b" : edge.size >= 6 ? "#c4a1ff" : "#78dce8";
        line(r, edge.a, edge.b, "#202534", 7); line(r, edge.a, edge.b, color, 3);
      });
      if (phase === "play") {
        ring(r, state.player.x, state.player.y, core.RADIUS, "#365148", 1);
        // Preview the connection the next automatically placed bomb would make.
        var nearest, nearestDistance = Infinity;
        state.bombs.forEach(function (b) { var d = core.distance(b, state.player); if (d < nearestDistance) { nearest = b; nearestDistance = d; } });
        if (nearest) {
          var canLink = core.distance(nearest, state.player) <= core.RADIUS;
          ring(r, nearest.x, nearest.y, core.RADIUS, canLink ? "#648b4e" : "#8f704a", 2);
          ring(r, state.player.x, state.player.y, 37, canLink ? "#c8fa6c" : "#ffc790", 2);
          if (canLink) {
            for (var dash = 0; dash < 1; dash += 0.12) {
              line(r, { x: nearest.x + (state.player.x - nearest.x) * dash, y: nearest.y + (state.player.y - nearest.y) * dash }, { x: nearest.x + (state.player.x - nearest.x) * Math.min(1, dash + 0.06), y: nearest.y + (state.player.y - nearest.y) * Math.min(1, dash + 0.06) }, "#c8fa6c", 4);
            }
          }
        }
        // A filling ring shows the next placement without looking away from the player.
        for (var progress = 0; progress < Math.floor(state.bombClock / 3 * 32); progress++) {
          var angle = progress / 32 * Math.PI * 2 - Math.PI / 2;
          var end = (progress + 1) / 32 * Math.PI * 2 - Math.PI / 2;
          line(r, { x: state.player.x + Math.cos(angle) * 31, y: state.player.y + Math.sin(angle) * 31 }, { x: state.player.x + Math.cos(end) * 31, y: state.player.y + Math.sin(end) * 31 }, state.bombClock >= 2 ? "#ffd17b" : "#c8fa6c", 5);
        }
      }
      state.bombs.forEach(function (b) {
        if (b.exploded) return;
        var linked = group.indexOf(b) !== -1 && group.length > 1;
        ring(r, b.x, b.y, 17, linked ? "#a9dc6a" : "#71868a", 2);
        sprite(r, "sealBomb", b.x - 16, b.y - 26, 32, 40);
      });
      // Membership changes only on spawn/removal; movement cannot change this draw order.
      if (enemySource !== state.enemies || enemyCount !== state.enemies.length) {
        enemySource = state.enemies; enemyCount = state.enemies.length;
        enemyOrder = state.enemies.filter(function (e) { return !e.gold; }).concat(state.enemies.filter(function (e) { return e.gold; }));
      }
      enemyOrder.forEach(function (e) {
        var targeted = preview.targeted[e.id];
        if (targeted) ring(r, e.x, e.y, 15, "#825f4f", 1);
        if (e.gold) {
          ring(r, e.x, e.y, 23 + Math.sin(elapsed * 5) * 3, targeted ? "#c8fa6c" : "#ffe17b", 3);
          var orbit = elapsed * 2;
          r.fillRect(e.x + Math.cos(orbit) * 30 - 3, e.y + Math.sin(orbit) * 30 - 3, 6, 6, "#fff1b8");
        }
        var bob = Math.sin(elapsed * 4 + e.id) * 2;
        sprite(r, e.gold ? "goldGhost" : "ghost", e.x - (e.gold ? 25 : 21), e.y - 30 + bob, e.gold ? 50 : 42, e.gold ? 56 : 48); 
      });
      if (phase !== "result") {
        var p = state.player;
        if (heroAnimation.action === "damage" || state.invincible === 0 || Math.floor(elapsed * 12) % 2 === 0) {
          drawHero(r, p.x, p.y, heroAnimation.frame(), heroAnimation.facing);
        }
        // Same center and radius as the enemy-center contact test, also visible while blinking.
        r.save(); r.opacity(0.38);
        ring(r, p.x, p.y + core.CONTACT_OFFSET_Y, core.CONTACT_RADIUS, "#d2fff1", 1.5);
        r.fillRect(p.x - 1, p.y + core.CONTACT_OFFSET_Y - 1, 2, 2, "#d2fff1");
        r.restore();
      }
      flashes.forEach(function (f) {
        var size = 32 + (1 - f.life) * (f.radius * 2 - 32);
        sprite(r, "purify", f.x - size / 2, f.y - size / 2, size, size, Math.min(1, f.life * 1.6));
        ring(r, f.x, f.y, 16 + (1 - f.life) * (f.radius - 16), f.tier ? "#ffe17b" : f.life > 0.6 ? "#f7e7a3" : "#87d8d2", 3 + f.life * (f.tier ? 17 : 9));
        if (f.tier) ring(r, f.x, f.y, 12 + (1 - f.life) * 92, "#fff3c9", 2 + f.life * 6);
      });
      sparks.forEach(function (s) { r.fillRect(s.x, s.y, 4 + s.life * 4, 4 + s.life * 4, s.color); });
      return true;
    };
    var goldLabels = [0, 1, 2, 3].map(function () { var l = label("×3", 0, 0, 24, "#ffe17b"); l.hide(); return l; });
    label("スコア", 28, 10, 26, "#b7c7bf"); var scoreLabel = label("0", 28, 40, 48);
    label("最大連鎖", 355, 10, 26, "#b6d692"); var chainLabel = label("0", 355, 40, 48, "#c8fa6c");
    label("除霊対象", 680, 10, 26, "#b7c7bf"); var targetLabel = label("0体", 680, 40, 48, "#ffc790");
    label("一斉起爆まで", 1050, 10, 26, "#b7c7bf"); var timeLabel = label("60.0", 1050, 40, 48);
    rect(28, 92, 1224, 4, "#2c3d40"); var timeBar = rect(28, 92, 1224, 4, "#c8fa6c");
    var linkLabel = label("爆弾 0 / 20  接続 0  ×1.00", 28, 102, 24, "#b7c7bf");
    var eventLabel = label("ドラッグで相対移動", 700, 102, 24, "#c8fa6c"), eventTime = 0;
    label("爆破予想", 28, 674, 28, "#b7c7bf");
    var estimateLabel = label("+0", 175, 669, 36, "#ffc790");
    var bombPanel = rect(715, 659, 540, 58, "#30463c");
    var placementHint = label("次の爆弾", 735, 674, 28, "#edf3e8");
    var bombLabel = label("3.0 秒", 1000, 660, 48, "#c8fa6c");
    var bombBar = rect(715, 713, 0, 5, "#c8fa6c");
    ui.audioButtons(shared, 365, 659, function (kind) {
      if (kind === "bgm") bgm.changeVolume(shared.audio.bgm ? 0.14 : 0);
      else if (!shared.audio.se) { sePlayers.forEach(function (player) { player.stop(); }); sePlayers.length = 0; }
    });
    var rewards = [], scorePulse = 0, placedTime = 0;
    function reward(text, color) { rewards.unshift({ text: text, color: color, life: 2.8 }); rewards = rewards.slice(0, 3); scorePulse = 0.6; }
    var guide = label("悪霊を避けながら動こう！", 430, 146, 32, "#fff3c9");
    var guideAge = 0, firstBombGuide = false, firstLinkGuide = false;
    guide.opacity = 0;
    function showGuide(text) { set(guide, text); guideAge = 0; guide.show(); }
    var countdown = label("", 545, 304, 100, "#f8dfa2");
    var chainBanner = new g.E({ scene: scene }); view.append(chainBanner); chainBanner.hide();
    rect(540, 202, 650, 118, "#17272c", chainBanner); rect(540, 202, 650, 5, "#ffe17b", chainBanner);
    var chainTitle = label("", 570, 217, 42, "#ffe17b", chainBanner);
    var chainDetail = label("", 570, 270, 28, "#fff3c9", chainBanner);
    var drag = null;
    board.onPointDown.add(function (e) {
      if (phase !== "play" || drag) return;
      drag = { id: e.pointerId, x: state.player.x, y: state.player.y };
      state.move(state.player.x, state.player.y);
    });
    board.onPointMove.add(function (e) {
      if (phase === "play" && drag && e.pointerId === drag.id) state.move(drag.x + e.startDelta.x, drag.y + e.startDelta.y);
    });
    board.onPointUp.add(function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null; if (phase === "play") state.move(state.player.x, state.player.y);
    });
    function finish() {
      if (phase === "done") return;
      state.add(finalPlan.bonus, "bonus");
      phase = "done";
      onFinish({ score: state.score, midScore: midScore, blastScore: state.breakdown.blast || 0,
        bonus: state.breakdown.bonus || 0, kills: kills, best: state.best, hits: state.hits,
        goldKills: shared.interacted ? finalPlan.goldKills : 0, chainSize: finalPlan.groups.length ? finalPlan.groups[0].length : 0,
        interacted: shared.interacted });
    }
    scene.onUpdate.add(function () {
      var dt = 1 / game.fps; elapsed += dt; clock += dt;
      shake = Math.max(0, shake - dt * 18); chainCelebration = Math.max(0, chainCelebration - dt);
      board.x = phase === "explode" ? Math.sin(elapsed * 69) * shake : 0;
      board.y = phase === "explode" ? Math.cos(elapsed * 57) * shake * 0.6 : 0;
      if (chainCelebration === 0) chainBanner.hide();
      flashes.forEach(function (f) { f.life -= dt * 1.6; }); compactAlive(flashes);
      sparks.forEach(function (s) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 1.5; }); compactAlive(sparks);
      if (phase === "play") {
        var before = { chain: state.breakdown.chain, survival: state.breakdown.survival, dodge: state.breakdown.dodge }, previousBombClock = state.bombClock, previousX = state.player.x, previousY = state.player.y, previousHits = state.hits;
        state.update(dt); preview = state.preview();
        if (state.time < 10) {
          if (!firstBombGuide && state.bombClock < previousBombClock) { firstBombGuide = true; showGuide("爆弾は3秒ごとに自動設置"); }
          else if (!firstLinkGuide && preview.current >= 2) { firstLinkGuide = true; showGuide("爆弾をつないで大連鎖！"); }
          guideAge += dt;
          if (guideAge >= 2) guide.hide();
          else { guide.opacity = Math.min(1, guideAge / 0.2, (2 - guideAge) / 0.3); guide.modified(); }
        } else guide.hide();
        heroAnimation.update(dt, state.player.x - previousX, state.player.y - previousY, state.bombClock < previousBombClock, state.hits > previousHits);
        if (state.bombClock < previousBombClock) { placedTime = 0.45; sound("place"); }
        var names = { chain: "連鎖更新！", survival: "自動獲得ボーナス", dodge: "回避成功！" };
        ["chain", "survival", "dodge"].forEach(function (category) {
          var gained = state.breakdown[category] - before[category];
          if (gained > 0) { reward(names[category] + "  +" + number(gained), category === "chain" ? "#c8fa6c" : "#78dce8"); sound(category === "chain" ? "link" : category === "survival" ? "survival" : "dodge"); }
        });
        state.events.forEach(function (event) {
          if (event.text.indexOf("HIT") === 0) { set(eventLabel, "被弾！ " + event.text.slice(4) + "点", "#ff887c"); eventTime = 1.7; sound("hit"); }
          if (event.text === "GOLD") { set(eventLabel, "金色はスコア3倍！", "#ffe17b"); eventTime = 4; sound("gold"); }
        }); state.events.length = 0;
        eventTime -= dt;
        if (eventTime <= 0 && rewards.length) set(eventLabel, rewards[0].text, rewards[0].color);
        else if (eventTime <= 0) set(eventLabel, !shared.interacted ? "ドラッグして参加！" : state.time > duration - 10 ? "一斉起爆間近！ 悪霊を誘導！" : "", "#ffc790");
        var remaining = Math.max(0, duration - state.time);
        set(timeLabel, remaining > 0 && remaining <= 3 ? String(Math.ceil(remaining)) : remaining.toFixed(1), remaining <= 10 ? "#ffab83" : "#edf3e8");
        timeBar.width = 1224 * remaining / duration; timeBar.modified();
        set(chainLabel, String(preview.current));
        set(targetLabel, preview.target + "体"); set(estimateLabel, "+" + number(preview.total));
        set(linkLabel, "爆弾 " + state.bombs.length + " / " + Math.floor(duration / 3) + "  接続 " + preview.current + "  ×" + core.multiplier(preview.current).toFixed(2));
        placedTime = Math.max(0, placedTime - dt);
        var imminent = state.bombClock >= 2;
        var linkedPlacement = state.bombs.some(function (b) { return core.distance(b, state.player) <= core.RADIUS; });
        set(placementHint, state.bombs.length === 0 ? "自動設置" : linkedPlacement ? "連鎖接続" : "爆弾へ移動", linkedPlacement ? "#c8fa6c" : "#ffc790");
        set(bombLabel, placedTime > 0 ? "設置！" : Math.max(0, 3 - state.bombClock).toFixed(1) + " 秒", imminent || placedTime > 0 ? "#ffd17b" : "#c8fa6c");
        bombPanel.cssColor = imminent && Math.floor(elapsed * 5) % 2 ? "#5c4930" : "#30463c"; bombPanel.modified();
        bombBar.width = 540 * state.bombClock / 3; bombBar.modified();
        if (state.finished) { guide.hide(); bgm.stop(); phase = "countdown"; clock = 0; finalPlan = core.plan(state.bombs, state.enemies); midScore = state.score; set(bombLabel, "終了"); set(placementHint, "爆弾設置"); set(eventLabel, "操作終了！ まもなく爆破", "#ffc790"); }
      } else if (phase === "countdown") {
        heroAnimation.update(dt, 0, 0, false, false);
        var second = Math.max(1, 3 - Math.floor(clock / 0.4));
        if (second !== lastSecond) { lastSecond = second; set(countdown, String(second)); sound("tick"); }
        if (clock >= 1.2) { phase = "explode"; clock = 0; set(countdown, "FIRE!"); countdown.x = 478; countdown.modified(); }
      } else if (phase === "explode") {
        var interval = Math.min(0.18, 3.5 / Math.max(1, finalPlan.steps.length));
        while (nextStep < finalPlan.steps.length && clock >= 0.3 + nextStep * interval) {
          var step = finalPlan.steps[nextStep++]; step.bomb.exploded = true; explosionChain = step.chain;
          var tier = core.chainTier(step.size);
          sound(tier && (step.chain === 1 || step.chain === step.size) ? tier >= 2 ? "megaBlast" : "bigBlast" : "blast");
          flashes.push({ x: step.bomb.x, y: step.bomb.y, life: 1, tier: tier, radius: step.radius });
          if (tier) {
            shake = 3 + tier; chainCelebration = 1.1; chainBanner.show();
            set(chainTitle, (tier === 3 ? "超大連鎖！ " : "大連鎖！ ") + step.chain + " / " + step.size);
            set(chainDetail, "除霊得点 ×" + core.multiplier(step.size).toFixed(2));
            for (var ray = 0; ray < 8 + tier * 4; ray++) {
              var a = ray / (8 + tier * 4) * Math.PI * 2;
              sparks.push({ x: step.bomb.x, y: step.bomb.y, vx: Math.cos(a) * (110 + tier * 25), vy: Math.sin(a) * (110 + tier * 25), life: 1, color: ray % 2 ? "#ffe17b" : "#fff3c9" });
            }
          }
          state.enemies = state.enemies.filter(function (e) {
            if (step.kills.indexOf(e.id) === -1) return true;
            for (var i = 0; i < (e.gold ? 14 : 7); i++) { var angle = i / (e.gold ? 14 : 7) * Math.PI * 2; sparks.push({ x: e.x, y: e.y, vx: Math.cos(angle) * 130, vy: Math.sin(angle) * 130, life: 1, color: e.gold ? "#ffe17b" : i % 2 ? "#ffbc77" : "#e57b68" }); }
            return false;
          });
          if (shared.interacted) kills += step.kills.length;
          state.add(step.score, "blast");
          if (step.goldKills) reward("金色除霊！ +" + number(Math.round(step.goldKills * 1500 * core.multiplier(step.size))), "#ffe17b");
          set(eventLabel, explosionChain + "連鎖！  " + kills + "体除霊！", "#ffc790");
        }
        if (clock > 0.65) set(countdown, "");
        if (clock >= Math.max(3, 0.3 + finalPlan.steps.length * interval + 0.8)) { finish(); return; }
      }
      rewards.forEach(function (entry) { entry.life -= dt; }); compactAlive(rewards);
      var goldEnemies = state.enemies.filter(function (e) { return e.gold; });
      goldLabels.forEach(function (l, i) {
        if (phase !== "play" || !goldEnemies[i]) { l.hide(); return; }
        l.x = Math.min(1200, goldEnemies[i].x + 25); l.y = Math.max(145, goldEnemies[i].y - 25); l.modified(); l.show();
      });
      scorePulse = Math.max(0, scorePulse - dt);
      var scoreSize = scorePulse > 0 ? 54 : 48;
      if (scoreLabel.fontSize !== scoreSize) { scoreLabel.fontSize = scoreSize; scoreLabel.invalidate(); }
      set(scoreLabel, number(state.score), scorePulse > 0 ? "#c8fa6c" : "#edf3e8"); board.modified();
    });
  });
  return scene;
};
