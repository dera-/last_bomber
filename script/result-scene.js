"use strict";
var core = require("./core"), createUI = require("./ui");
module.exports = function (shared, summary) {
  var game = shared.game, imageIds = ["gameFont", "portrait", "dialogueWindow", "ruins"];
  var scene = new g.Scene({ game: game, assetIds: imageIds.concat(["resultMe"]) });
  scene.onLoad.add(function () {
    var me = shared.audio.se ? scene.asset.getAudioById("resultMe").play() : null; if (me) me.changeVolume(0.3);
    scene.onStateChange.add(function (state) { if (state === "before-destroyed" && me) me.stop(); });
    var ui = createUI(scene, imageIds), view = ui.view;
    ui.rect(0, 0, 1280, 720, "#101b22");
    ui.artwork(view, "ruins", 24, 140, 1232, 504);
    ui.rect(40, 140, 1200, 504, "#0d191f");
    ui.label("爆破霊媒師", 60, 40, 48, "#f1db9d");
    ui.artwork(view, "portrait", 72, 192, 208, 208);
    ui.label("評価", 990, 178, 32, "#c8fa6c");
    ui.label(core.resultGrade(summary.score, summary.interacted), 990, 216, 64, "#ffe17b");
    ui.label("最終スコア", 320, 178, 32, "#c8fa6c");
    ui.label(ui.number(summary.score) + " pt", 320, 216, 64, "#edf3e8");
    ui.label("除霊 " + summary.kills + "体  /  最大連鎖 " + summary.chainSize + "  /  被弾 " + summary.hits, 320, 298, 32, "#ffc790");
    ui.label("途中 " + ui.number(summary.midScore) + " pt  爆破 " + ui.number(summary.blastScore) + " pt", 320, 342, 32, "#b7c7bf");
    ui.label(summary.bonus > 0 ? "全爆弾接続ボーナス  +" + ui.number(summary.bonus) + " pt" : "", 320, 384, 32, "#c8fa6c");
    ui.windowImage(view, 60, 460, 1160, 164);
    var comment = summary.interacted ? core.resultComment(summary.score) : ["今回は未操作のため、スコアは0点よ。", "次はドラッグで、一緒に除霊しましょう。"];
    ui.label(comment[0], 90, 485, 32, "#edf3e8");
    ui.label(comment[1], 90, 537, 32, "#edf3e8");
  });
  return scene;
};
