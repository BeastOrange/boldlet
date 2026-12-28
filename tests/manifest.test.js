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
  assert.deepEqual(manifest.web_accessible_resources, [{
    matches:script.matches, resources:["vendor/sounds.json"], use_dynamic_url:true,
  }]);
  for (const name of [...script.js, manifest.action.default_popup, manifest.background.service_worker]) assert.ok(read(name));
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

test("register a local, remappable apply command instead of opening the popup", () => {
  const binding = manifest.commands["apply-preferences"];
  assert.deepEqual(binding.suggested_key,{default:"Alt+R", windows:"Alt+R", mac:"Option+R"});
  assert.equal(binding.description, "__MSG_apply__");
  assert.ok(!binding.global);
  for (const locale of ["en","zh_CN"]) assert.ok(JSON.parse(read(`_locales/${locale}/messages.json`)).apply.message);
});

test("each icon is a PNG matching its declared pixel dimensions", () => {
  for (const [size, path] of Object.entries(manifest.icons)) {
    const bytes = readFileSync("extension/" + path);
    assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    assert.equal(bytes.readUInt32BE(16), Number(size));
    assert.equal(bytes.readUInt32BE(20), Number(size));
  }
});

test("all guide variants have enough pixels for their 2x display size", () => {
  const png = (name, width, height) => {
    const bytes = readFileSync("extension/guide/" + name + ".png");
    assert.equal(bytes.subarray(1,4).toString(), "PNG");
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)], [width * 2,height * 2], name);
  };
  for (const variant of ["","-cream","-night"]) {
    png("excerpt"+variant,400,485);
    png("launcher"+variant,752,488);
    png("launcher-small"+variant,390,488);
    for (const locale of ["-en-US","-zh-CN"]) {
      png("action"+variant+locale,352,485);
      png("reader"+variant+locale,822,681);
      if (variant !== "-cream") {
        png("install"+variant+locale,840,442);
        png("install-small"+variant+locale,520,442);
      }
    }
  }
});

test("ship the named MITNC-1.0 template with only the project credit changed", async () => {
  // https://github.com/the-shop/mitnc/blob/8dea197056e82416279401cd7223d6ff8ad0f198/versions/MITNC-1.0/LICENSE
  const { createHash } = await import("node:crypto");
  const license = readFileSync("LICENSE", "utf8");
  assert.equal(read("LICENSE.txt"), license);
  assert.match(license, /^Copyright \(c\) 2026 BeastOrange$/m);
  const original = license.replace("Copyright (c) 2026 BeastOrange", "Copyright (c) 2026 The Shop");
  assert.equal(createHash("sha256").update(original).digest("hex"),
    "2090f6c6012b88de074e5c60de0a0fcd54bccae4b6250be747ebe0e90c9dfb71");
});
