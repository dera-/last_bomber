"use strict";
var createUI = require("./ui");
module.exports = function (shared, onStart) {
  var game = shared.game, imageIds = ["gameFont", "heroAnimation", "ghost", "sealBomb", "purify", "portraitIntro", "dialogueWindow"];
  var scene = new g.Scene({ game: game, assetIds: imageIds });
  scene.onPointDownCapture.add(shared.recordInteraction);
  scene.onLoad.add(function () {
    var ui = createUI(scene, imageIds), view = ui.view, label = ui.label, set = ui.set, rect = ui.rect, number = ui.number, line = ui.line, ring = ui.ring, sprite = ui.sprite, drawHero = ui.drawHero, artwork = ui.artwork, windowImage = ui.windowImage;
    var clock = 0, duration = shared.duration;
    rect(0, 0, 1280, 720, "#101b22");
    var overlay = new g.E({ scene: scene }); view.append(overlay);
    rect(24, 12, 1232, 696, "#0f1b21", overlay);
    label("爆破霊媒師", 60, 28, 48, "#f1db9d", overlay);
    artwork(overlay, "portraitIntro", 60, 105, 190, 190);
    windowImage(overlay, 274, 105, 946, 190);
    label("私は爆弾で除霊する霊媒師。", 300, 128, 32, "#edf3e8", overlay);
    label("悪霊を避けながら、爆発が連鎖するように", 300, 178, 32, "#edf3e8", overlay);
    label("爆弾を仕掛ける。詳細は下の説明を見て。", 300, 228, 32, "#edf3e8", overlay);
    [60, 465, 870].forEach(function (x) { rect(x, 316, 350, 252, "#203239", overlay); });
    label("ドラッグで移動", 90, 330, 32, "#78dce8", overlay);
    label("爆弾をつなぐ", 510, 330, 32, "#c8fa6c", overlay);
    label(duration + "秒後に一斉爆破", 890, 330, 32, "#ffc790", overlay);
    var demo = new g.E({ scene: scene }); overlay.append(demo);
    function demoBomb(r, x, y) { ring(r, x, y, 23, "#c8fa6c", 3); sprite(r, "sealBomb", x - 20, y - 30, 40, 50); }
    function demoEnemy(r, x, y) { sprite(r, "ghost", x - 24, y - 32, 48, 56); }
    demo.renderSelf = function (r) {
      var motion = Math.sin(clock * 2) * 12;
      demoEnemy(r, 112 + motion, 417);
      line(r, { x: 150, y: 417 }, { x: 210, y: 417 }, "#e57b68", 4);
      line(r, { x: 198, y: 407 }, { x: 210, y: 417 }, "#e57b68", 4);
      drawHero(r, 260 + motion, 432, Math.floor(clock * 10) % 4, 1);
      ring(r, 355, 417, 20 + Math.sin(clock * 4) * 4, "#78dce8", 3);
      line(r, { x: 540, y: 417 }, { x: 740, y: 417 }, "#c8fa6c", 5);
      [540, 640, 740].forEach(function (x) { demoBomb(r, x, 417); });
      [940, 1045, 1150].forEach(function (x, i) {
        demoBomb(r, x, 417); sprite(r, "purify", x - 48, 369, 96, 96, 1 - ((clock * 0.75 + 3 - i * 0.2) % 1) * 0.6);
      });
      return true;
    };
    label("指をずらして移動", 90, 479, 32, "#edf3e8", overlay);
    label("指を離すと停止", 90, 522, 32, "#edf3e8", overlay);
    label("3秒ごとに自動設置", 494, 479, 32, "#edf3e8", overlay);
    label("近い爆弾は線で接続", 490, 522, 32, "#78dce8", overlay);
    label("悪霊を爆弾へ誘導", 900, 479, 32, "#edf3e8", overlay);
    label("長い連鎖で高得点！", 892, 522, 32, "#ffc790", overlay);
    var introCount = label(Math.ceil(shared.introDuration) + "秒後にスタート", 100, 627, 32, "#ffc790", overlay);
    var startButton = new g.E({ scene: scene, x: 750, y: 606, width: 420, height: 72, touchable: true }); overlay.append(startButton);
    rect(0, 0, 420, 72, "#496548", startButton);
    label("ゲーム開始", 110, 14, 36, "#ffffff", startButton);
    ui.audioButtons(shared, 865, 28);
    var started = false;
    function startGame() { if (started) return; started = true; onStart(); }
    startButton.onPointDown.add(function () { shared.recordInteraction(); startGame(); });
    scene.onUpdate.add(function () {
      clock += 1 / game.fps;
      set(introCount, Math.max(1, Math.ceil(shared.introDuration - clock)) + "秒後にスタート");
      demo.modified();
      if (clock >= shared.introDuration) startGame();
    });
  });
  return scene;
};
