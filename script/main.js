"use strict";
var createIntro = require("./intro-scene"), createPlay = require("./play-scene"), createResult = require("./result-scene");
module.exports = function (param) {
  var game = g.game, session = (param && param.sessionParameter) || {};
  var limit = Number(session.totalTimeLimit) || 95;
  var introDuration = Math.min(15, Math.max(0, limit - 10));
  var shared = { audio: { bgm: true, se: true }, game: game, interacted: false, state: null, introDuration: introDuration,
    duration: Math.max(1, Math.min(60, limit - introDuration - 10)) };
  game.vars.gameState = { score: 0 };
  shared.recordInteraction = function () {
    shared.interacted = true;
    if (shared.state) shared.state.scoringEnabled = true;
  };
  var settings;
  shared.saveAudio = function () { if (settings) settings.save(); };
  var started = false, finished = false;
  game.pushScene(createIntro(shared, function () {
    if (started) return; started = true;
    game.replaceScene(createPlay(shared, function (summary) {
      if (finished) return; finished = true;
      shared.state = null;
      game.replaceScene(createResult(shared, summary));
    }));
  }), { prepare: function (done) {
    settings = require("./audio-settings")(shared.audio, require("@akashic-extension/instance-storage").instanceStorage);
    settings.load().then(done, done);
  } });
};
