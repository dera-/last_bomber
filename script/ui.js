"use strict";
module.exports = function (scene, imageIds) {
    var view = new g.E({ scene: scene, width: 1280, height: 720 }); scene.append(view);
    var font = new g.BitmapFont({ src: scene.asset.getImageById("gameFont"), glyphInfo: require("./font-glyphs") });
    function label(text, x, y, size, color, parent) {
      var l = new g.Label({ scene: scene, text: text, font: font, fontSize: Math.max(32, size), textColor: color || "#edf3e8", x: x, y: y });
      (parent || view).append(l); return l;
    }
    function set(l, text, color) {
      if (l.text === text && (!color || color === l.textColor)) return;
      l.text = text; if (color) l.textColor = color; l.invalidate();
    }
    function rect(x, y, w, h, color, parent) { var e = new g.FilledRect({ scene: scene, x: x, y: y, width: w, height: h, cssColor: color }); (parent || view).append(e); return e; }
    function number(n) { return Math.round(n).toLocaleString("en-US"); }
    function line(r, a, b, color, width) {
      var dx = b.x - a.x, dy = b.y - a.y, length = Math.sqrt(dx * dx + dy * dy);
      if (!length) return;
      r.save(); r.transform([dx / length, dy / length, -dy / length, dx / length, a.x, a.y]);
      r.fillRect(0, -width / 2, length, width, color); r.restore();
    }
    // Unit-circle geometry is shared by every ring; avoid per-frame trig and point objects.
    var ringSegments = [];
    for (var n = 0; n < 32; n++) {
      var a = n / 32 * Math.PI * 2, b = (n + 1) / 32 * Math.PI * 2;
      var x = Math.cos(a), y = Math.sin(a), dx = Math.cos(b) - x, dy = Math.sin(b) - y;
      var length = Math.sqrt(dx * dx + dy * dy);
      ringSegments.push({ x: x, y: y, dx: dx / length, dy: dy / length, length: length });
    }
    function drawRing(r, x, y, radius, color, width) {
      for (var n = 0; n < 32; n++) {
        var segment = ringSegments[n];
        r.save(); r.transform([segment.dx, segment.dy, -segment.dy, segment.dx, x + segment.x * radius, y + segment.y * radius]);
        r.fillRect(0, -width / 2, segment.length * radius, width, color); r.restore();
      }
    }
    // Pre-render frequently repeated small rings once per scene (no growing cache).
    var ringCache = {};
    if (g.game.resourceFactory) {
      [[17,"#a9dc6a",2],[17,"#71868a",2],[15,"#825f4f",1],[16,"#d2fff1",1.5]].forEach(function (spec) {
        var radius = spec[0], color = spec[1], width = spec[2], pad = Math.ceil(radius + width / 2 + 2);
        var surface = g.game.resourceFactory.createSurface(pad * 2, pad * 2), renderer = surface.renderer();
        renderer.begin(); drawRing(renderer, pad, pad, radius, color, width); renderer.end();
        ringCache[radius + "/" + color + "/" + width] = { surface: surface, pad: pad };
      });
      scene.onStateChange.add(function (state) {
        if (state === "before-destroyed") Object.keys(ringCache).forEach(function (key) { ringCache[key].surface.destroy(); });
      });
    }
    function ring(r, x, y, radius, color, width) {
      var cached = ringCache[radius + "/" + color + "/" + width];
      if (cached) r.drawImage(cached.surface, 0, 0, cached.pad * 2, cached.pad * 2, x - cached.pad, y - cached.pad);
      else drawRing(r, x, y, radius, color, width);
    }
    var images = {};
    imageIds.forEach(function (id) { images[id] = scene.asset.getImageById(id); });
    function sprite(r, id, x, y, w, h, opacity) {
      var image = images[id];
      r.save(); if (opacity !== undefined) r.opacity(opacity);
      r.transform([w / image.width, 0, 0, h / image.height, x, y]);
      r.drawImage(image.asSurface(), 0, 0, image.width, image.height, 0, 0); r.restore();
    }
    function drawHero(r, x, y, frame, facing) {
      var sheet = images.heroAnimation;
      // Each 48x64 frame lands on whole screen pixels at native resolution.
      r.save();
      r.transform([facing / 2, 0, 0, 0.5, Math.round(x), Math.round(y)]);
      r.drawImage(sheet.asSurface(), (frame % 4) * 96, Math.floor(frame / 4) * 128, 96, 128, -48, -96);
      r.restore();
    }
    function artwork(parent, id, x, y, w, h) {
      var e = new g.E({ scene: scene, x: x, y: y, width: w, height: h });
      e.renderSelf = function (r) { sprite(r, id, 0, 0, w, h); return true; };
      parent.append(e); return e;
    }
    // Nine-slice the generated window: keep its decorative corners undistorted.
    function windowImage(parent, x, y, w, h) {
      var e = new g.E({ scene: scene, x: x, y: y, width: w, height: h });
      e.renderSelf = function (r) {
        var im = images.dialogueWindow, edge = Math.floor(Math.min(im.width, im.height) * 0.15), corner = 24;
        var sx = [0, edge, im.width - edge], sy = [0, edge, im.height - edge];
        var sw = [edge, im.width - edge * 2, edge], sh = [edge, im.height - edge * 2, edge];
        var dx = [0, corner, w - corner], dy = [0, corner, h - corner];
        var dw = [corner, w - corner * 2, corner], dh = [corner, h - corner * 2, corner];
        for (var row = 0; row < 3; row++) for (var col = 0; col < 3; col++) {
          r.save(); r.transform([dw[col] / sw[col], 0, 0, dh[row] / sh[row], dx[col], dy[row]]);
          r.drawImage(im.asSurface(), sx[col], sy[row], sw[col], sh[row], 0, 0); r.restore();
        }
        return true;
      };
      parent.append(e); return e;
    }
    function audioButtons(shared, x, y, onChange) {
      ["bgm", "se"].forEach(function (kind, index) {
        var button = new g.E({ scene: scene, x: x + index * 175, y: y, width: 165, height: 58, touchable: true });
        view.append(button);
        var background = rect(0, 0, 165, 58, "#30463c", button);
        var text = label("", 9, 10, 32, "#edf3e8", button);
        function refresh() { set(text, kind.toUpperCase() + (shared.audio[kind] ? " ON" : " OFF")); background.cssColor = shared.audio[kind] ? "#30463c" : "#3c3843"; background.modified(); }
        button.onPointDown.add(function () { shared.audio[kind] = !shared.audio[kind]; refresh(); if (onChange) onChange(kind); if (shared.saveAudio) shared.saveAudio(); });
        refresh();
      });
    }
    return { audioButtons: audioButtons, view: view, label: label, set: set, rect: rect, number: number, line: line, ring: ring, sprite: sprite, drawHero: drawHero, artwork: artwork, windowImage: windowImage };
};
