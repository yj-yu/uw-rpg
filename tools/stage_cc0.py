"""Stage the exact CC0 GLBs used in the public Seattle preview and WebGL CI."""
import hashlib
import json
import pathlib
import re
import struct
import sys
import urllib.request

BASE = "https://raw.githubusercontent.com/yj-yu/gwanak-rpg/1bbb8da791a2687b64f6bec4e692ebb23f2e967a/models/cc0/"

def validate(data, expected):
    if len(data) < 12 or data[:4] != b"glTF":
        raise ValueError("Not a binary glTF asset")
    version, length = struct.unpack_from("<II", data, 4)
    if version != 2 or length != len(data) or len(data) != expected:
        raise ValueError("GLB header or pinned manifest size mismatch")

def stage(root):
    manifest = json.loads((root / "library.json").read_text())
    receipts = []
    for item in manifest["items"].values():
        rel = item["file"]
        if item["license"] != "CC0-1.0" or not re.fullmatch(r"lib/[a-zA-Z0-9_-]+\.glb", rel):
            raise ValueError("Unapproved asset manifest entry")
        expected = item["bytes"]
        if not isinstance(expected, int) or not 12 <= expected <= 20_000_000:
            raise ValueError("Unexpected pinned asset size")
        target = root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(BASE + rel, timeout=30) as response:
            data = response.read(expected + 1)
        validate(data, expected)
        target.write_bytes(data)
        receipts.append({"file": rel, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                         "source": BASE + rel, "license": item["license"], "author": item["author"]})
        print(rel, len(data), receipts[-1]["sha256"])
    (root / "staged-provenance.json").write_text(json.dumps(receipts, indent=2) + "\n")

if __name__ == "__main__":
    stage(pathlib.Path(sys.argv[1]))
