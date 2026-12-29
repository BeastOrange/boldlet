"""Build a reproducible, runtime-only ZIP with manifest.json at the root."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


root = Path(__file__).resolve().parent.parent
source = root / "extension"
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
version = manifest["version"]
if (source / "LICENSE.txt").read_bytes() != (root / "LICENSE").read_bytes():
    raise ValueError("Run npm run vendor to sync the project license")
files = {
    "manifest.json", "LICENSE.txt",
    manifest["action"]["default_popup"],
    "compare.html", "compare.js", "compare.css", "trials.js",
    "card.html", "card-page.js", "card.js", "card-png.js", "card-layout.js", "card.css",
    "popup.css",
    "popup.js",
    manifest["background"]["service_worker"], "commands.js", "passages.json", "guide.html", "guide.css", "guide.js",
    *(f"guide/{step}-{locale}.png" for step in (
        "action", "action-cream", "action-night",
        "reader", "reader-cream", "reader-night",
    ) for locale in ("en-US", "zh-CN")),
    *(f"guide/{step}{paper}.png" for step in ("launcher", "launcher-small", "excerpt") for paper in ("", "-cream", "-night")),
    "ui.css", "display.js", "recall.js", "type.js", "type.css", "reader.html", "view.css", "view.js",
    "vendor/font-select.js", "vendor/colors.css", "vendor/newsreader.woff2", "vendor/NOTICE.txt", "vendor/sounds.json",
    *manifest["icons"].values(),
    *(name for script in manifest["content_scripts"] for name in script["js"]),
    "_locales/en/messages.json",
    "_locales/zh_CN/messages.json",
}

output = root / "dist" / f"boldlet-{version}.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w") as archive:
    for name in sorted(files):
        path = (source / name).resolve()
        if not path.is_relative_to(source) or path.relative_to(source).as_posix() != name:
            raise ValueError(f"Unexpected package path {name}")
        entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)

with ZipFile(output) as archive:
    if archive.testzip() or set(archive.namelist()) != files:
        raise ValueError("ZIP verification failed")
print(f"{output} ({len(files)} files, {output.stat().st_size} bytes)")
