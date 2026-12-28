import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = name => readFileSync("extension/" + name, "utf8");
const manifest = JSON.parse(read("manifest.json"));

test("ship only the declared top-level HTTP(S) reader and local settings permission", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, JSON.parse(readFileSync("package.json")).version);
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts.length, 1);
  const [script] = manifest.content_scripts;
  assert.deepEqual(script.matches, ["http://*/*", "https://*/*"]);
  assert.ok(!script.all_frames);
  for (const name of [...script.js, manifest.action.default_popup]) assert.ok(read(name));
});

test("both locales cover all popup messages and have a short description", () => {
  const en = JSON.parse(read("_locales/en/messages.json"));
  const zh = JSON.parse(read("_locales/zh_CN/messages.json"));
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const locale of [en, zh]) {
    assert.ok(locale.description.message.length <= 132);
    for (const [, key] of read("popup.html").matchAll(/data-i18n="(\w+)"/g)) assert.ok(locale[key].message);
    for (const entry of Object.values(locale)) assert.ok(entry.message.trim());
  }
});

test("each icon is a PNG matching its declared pixel dimensions", () => {
  for (const [size, path] of Object.entries(manifest.icons)) {
    const bytes = readFileSync("extension/" + path);
    assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    assert.equal(bytes.readUInt32BE(16), Number(size));
    assert.equal(bytes.readUInt32BE(20), Number(size));
  }
});
