import test from "node:test";
import assert from "node:assert/strict";
import "../extension/contrast.js";

const {normalize, palette, luminance} = globalThis.BoldletContrast;
const ratio = (a, b) => (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
const rgb = v => "rgb(" + [v,v,v].join(", ") + ")";

test("default to 80 without resetting saved values such as zero and 50", () => {
  for (const value of [-1,101,null,"87",NaN,Infinity,undefined]) assert.equal(normalize(value),80);
  assert.deepEqual([0,1,41.7,50,99,100].map(normalize),[0,1,42,50,99,100]);
});

test("raise separation in both directions without sacrificing body contrast on solid paper", () => {
  for (const [fg,bg] of [[0,255],[32,250],[50,229],[86,235],[255,0],[235,22],[219,38],[189,58]]) {
    const colors = palette(rgb(fg),rgb(bg));
    const paper = luminance([bg,bg,bg]);
    let previous = 1;
    assert.deepEqual(colors(0),[[fg,fg,fg],[fg,fg,fg]]);
    for (let i=1; i<=100; i++) {
      const [regular,mark] = colors(i).map(luminance);
      const diff = ratio(regular,mark);
      assert.ok(diff >= previous - 1e-8, [fg,bg,i,diff,previous]);
      assert.ok(ratio(paper,regular) >= 4.5);
      assert.ok(ratio(paper,mark) >= ratio(paper,regular));
      previous = diff;
    }
    assert.ok(previous > 1.5);
  }
});

test("keep low contrast body text intact and reject uncertain surfaces and colored text", () => {
  for (const color of ["rgba(10, 10, 10, 0.6)", "rgb(17, 72, 161)", "transparent", ""]) {
    assert.equal(palette(color,rgb(255)), null);
  }
  assert.equal(palette(rgb(0),null),null);
  const weak = palette(rgb(123),rgb(232));
  assert.deepEqual(weak(100)[0],[123,123,123]);
  assert.ok(weak(100)[1][0] < 123);
});
