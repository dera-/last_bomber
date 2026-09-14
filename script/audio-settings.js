"use strict";
module.exports = function (audio, storage) {
  var writes = Promise.resolve();
  return {
    load: function () {
      return Promise.resolve().then(function () { return storage.read("audioSettings"); }).then(function (saved) {
        if (!saved || typeof saved !== "object") return;
        ["bgm", "se"].forEach(function (key) { if (typeof saved[key] === "boolean") audio[key] = saved[key]; });
      }).catch(function () {});
    },
    save: function () {
      var snapshot = { bgm: audio.bgm, se: audio.se };
      writes = writes.then(function () { return storage.write("audioSettings", snapshot); }).catch(function () {});
      return writes;
    }
  };
};
