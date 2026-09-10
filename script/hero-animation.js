"use strict";
function Animation() { this.time = 0; this.action = "idle"; this.facing = 1; }
Animation.prototype.update = function (dt, dx, dy, placed, hit) {
  this.time += dt;
  if (Math.abs(dx) > 0.1) this.facing = dx < 0 ? -1 : 1;
  if (hit) { this.action = "damage"; this.time = 0; }
  else if (placed && this.action !== "damage") { this.action = "place"; this.time = 0; }
  var duration = this.action === "damage" ? 0.6 : 0.48;
  if ((this.action === "damage" || this.action === "place") && this.time < duration) return;
  var next = Math.abs(dx) + Math.abs(dy) > 0.01 ? "run" : "idle";
  if (next !== this.action) { this.action = next; this.time = 0; }
};
Animation.prototype.frame = function () {
  if (this.action === "damage") return 8 + Math.min(3, Math.floor(this.time / 0.15));
  if (this.action === "place") return 4 + Math.min(3, Math.floor(this.time / 0.12));
  if (this.action === "run") return Math.floor(this.time * 10) % 4;
  return 7;
};
module.exports = Animation;
