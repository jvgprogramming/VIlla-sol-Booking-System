import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("app/admin/theme.css", "utf8");
const pairs = [...css.matchAll(/--([\w-]+):\s*light-dark\(#([\da-f]{6}),\s*#([\da-f]{6})\)/gi)];

function luminance(hex: string) {
  const [r, g, b] = hex.match(/../g)!.map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const [index, mode] of ["light", "dark"].entries()) {
  test(`dashboard ${mode} text, status, focus and chart contrast`, () => {
    const colors = new Map(pairs.map(match => [match[1], luminance(match[index + 2])]));
    function check(foreground: string, background: string, minimum = 4.5) {
      const a = colors.get(foreground);
      const b = colors.get(background);
      assert.ok(a !== undefined && b !== undefined, `Missing ${foreground} or ${background}`);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= minimum, `${foreground} on ${background} has contrast ${ratio.toFixed(2)}`);
    }
    for (const surface of ["canvas", "surface", "inset", "raised", "overlay", "fog"]) {
      for (const label of ["ink", "quiet", "pine", "danger"]) check(label, surface);
      check("focus", surface, 3);
      check("control-line", surface, 3);
    }
    for (const status of ["confirmed", "pending", "completed", "cancelled"]) {
      check(status + "-text", status + "-bg");
    }
    check("danger", "error-surface");
    check("on-danger", "danger-fill");
    check("on-action", "action");
    check("on-action", "action-hover");
    for (const mark of ["plot", "plot-mid"]) {
      check(mark, "surface", 3);
      check(mark, "track", 3);
    }
  });
}
