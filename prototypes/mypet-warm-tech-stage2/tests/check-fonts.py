#!/usr/bin/env python3
"""Vietnamese glyph coverage for the Stage 2 / Port A font stacks.

macOS-only audit using the installed system font files. It does not install
fonts or change the runtime.
"""
import json
import pathlib
import unicodedata

from fontTools.ttLib import TTFont, TTCollection

HERE = pathlib.Path(__file__).resolve().parent
PROTO = HERE.parent
ROOT = PROTO.parents[1]

chars = set("aăâbcdđeêghiklmnoôơpqrstuưvxyAĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY")
for base in ["a", "ă", "â", "e", "ê", "i", "o", "ô", "ơ", "u", "ư", "y"]:
    for tone in ["\u0300", "\u0301", "\u0309", "\u0303", "\u0323"]:
        chars.add(unicodedata.normalize("NFC", base + tone))
        chars.add(unicodedata.normalize("NFC", base.upper() + tone))
chars = sorted(chars)

FACES = [
    ("Avenir Next", "/System/Library/Fonts/Avenir Next.ttc", ["Avenir Next Regular", "Avenir Next Medium", "Avenir Next Demi Bold", "Avenir Next Bold"]),
    ("Georgia", "/System/Library/Fonts/Supplemental/Georgia.ttf", ["Georgia"]),
    ("Georgia Bold", "/System/Library/Fonts/Supplemental/Georgia Bold.ttf", ["Georgia Bold"]),
    ("Times New Roman", "/System/Library/Fonts/Supplemental/Times New Roman.ttf", ["Times New Roman"]),
    ("Times New Roman Bold", "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf", ["Times New Roman Bold"]),
    ("Arial", "/System/Library/Fonts/Supplemental/Arial.ttf", ["Arial"]),
    ("Arial Bold", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", ["Arial Bold"])
]

results = []
missing_any = 0
for label, path, wanted in FACES:
    p = pathlib.Path(path)
    if not p.exists():
        results.append({"font": label, "path": path, "status": "MISSING_FILE"})
        missing_any += 1
        continue
    faces = [TTFont(p)] if p.suffix.lower() == ".ttf" else list(TTCollection(p).fonts)
    found = False
    for face in faces:
        name = face["name"].getDebugName(4) or face["name"].getDebugName(1) or ""
        if name not in wanted:
            continue
        found = True
        cmap = face.getBestCmap() or {}
        missing = [c for c in chars if ord(c) not in cmap]
        results.append({"font": label, "face": name, "path": path, "chars": len(chars), "missing": len(missing), "missing_sample": "".join(missing[:10]), "status": "FULL" if not missing else "MISSING"})
        if missing:
            missing_any += 1
    if not found:
        results.append({"font": label, "path": path, "status": "FACE_NOT_FOUND"})
        missing_any += 1

html = (PROTO / "index.html").read_text()
candidate = (ROOT / "work/hooks-stage-20261026/real-flows-range-ui-fixed-portA.json").read_text()
checks = [
    {"name": "prototype uses Georgia display", "ok": '--font-display:Georgia,"Times New Roman",serif' in html},
    {"name": "prototype uses Avenir Next UI stack", "ok": '"Avenir Next","SF Pro Text","Segoe UI"' in html},
    {"name": "prototype avoids Iowan/Palatino", "ok": "Iowan" not in html and "Palatino" not in html},
    {"name": "Port A uses mp font tokens", "ok": "--mp-font-ui" in candidate and "--mp-font-display" in candidate},
    {"name": "Port A avoids Iowan/Palatino", "ok": "Iowan" not in candidate and "Palatino" not in candidate},
    {"name": "Port A avoids heavy weights", "ok": "font-weight:750" not in candidate and "font-weight:720" not in candidate}
]

status = "PASS" if missing_any == 0 and all(c["ok"] for c in checks) else "FAIL"
out = {"status": status, "chars": len(chars), "faces": results, "checks": checks, "note": "macOS system fonts; CSS fallback is per glyph, so primary faces were audited for full Vietnamese coverage."}
(PROTO / "visual-qa/font-check.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(out, ensure_ascii=False, indent=2))
if status != "PASS":
    raise SystemExit(1)
