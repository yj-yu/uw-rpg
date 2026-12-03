"""Stage the exact CC0 GLBs used in the public Seattle preview and WebGL CI."""
import hashlib
import json
import pathlib
import re
import struct
import sys
import urllib.request

BASE = "https://raw.githubusercontent.com/yj-yu/gwanak-rpg/1bbb8da791a2687b64f6bec4e692ebb23f2e967a/models/cc0/"

def validate(data, expected, blob_sha):
    if len(data) < 12 or data[:4] != b"glTF":
        raise ValueError("Not a binary glTF asset")
    version, length = struct.unpack_from("<II", data, 4)
    if version != 2 or length != len(data) or len(data) != expected:
        raise ValueError("GLB header or pinned manifest size mismatch")
    # GitHub blob IDs hash the canonical Git object, not the raw file alone.
    actual = hashlib.sha1(f"blob {len(data)}\0".encode("ascii") + data).hexdigest()
    if actual != blob_sha:
        raise ValueError("GLB does not match the pinned upstream Git blob")

def stage(root):
    manifest = json.loads((root / "library.json").read_text())
    receipts = []
    staged = []
    seen = set()
    for item in manifest["items"].values():
        rel = item["file"]
        if item["license"] != "CC0-1.0" or not re.fullmatch(r"lib/[a-zA-Z0-9_-]+\.glb", rel) or rel in seen:
            raise ValueError("Unapproved or duplicate asset manifest entry")
        seen.add(rel)
        expected = item["bytes"]
        if not isinstance(expected, int) or not 12 <= expected <= 20_000_000:
            raise ValueError("Unexpected pinned asset size")
        blob_sha = item.get("gitBlobSha", "")
        if not isinstance(blob_sha, str) or not re.fullmatch(r"[0-9a-f]{40}", blob_sha):
            raise ValueError("Missing or invalid pinned Git blob ID")
        with urllib.request.urlopen(BASE + rel, timeout=30) as response:
            data = response.read(expected + 1)
        validate(data, expected, blob_sha)
        staged.append((root / rel, data))
        receipts.append({"file": rel, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                         "gitBlobSha": blob_sha, "source": BASE + rel, "license": item["license"], "author": item["author"]})
    # A failed download or integrity check must not replace any staged assets.
    for target, data in staged:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    (root / "staged-provenance.json").write_text(json.dumps(receipts, indent=2) + "\n")
    for receipt in receipts:
        print(receipt["file"], receipt["bytes"], receipt["sha256"])

if __name__ == "__main__":
    stage(pathlib.Path(sys.argv[1]))
