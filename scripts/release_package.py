#!/usr/bin/env python3
"""Create/validate a versioned distributable, without changing published archives."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import tempfile
import zipfile
from pathlib import Path

MEMBERS = ("kinopult.js", "LICENSE", "NOTICE", "THIRD-PARTY-LICENSES.txt")
VERSION = re.compile(r"\d+\.\d+\.\d+(?:-beta\.\d+)?\Z")


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def validate_archive(path: Path, expected: dict[str, bytes]) -> None:
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        if len(infos) != len(MEMBERS) or {i.filename for i in infos} != set(MEMBERS):
            raise ValueError("Archive must contain exactly the four distributable files")
        for info in infos:
            if info.is_dir() or info.file_size != len(expected[info.filename]):
                raise ValueError(f"Archive size differs: {info.filename}")
            if archive.read(info) != expected[info.filename]:
                raise ValueError(f"Archive content differs: {info.filename}")


def verify_docs(root: Path, version: str, js_sha: str, zip_sha: str) -> None:
    shown = version.replace("-beta.", " beta ")
    for rel in ("README.md", "README.en.md", "docs/index.html"):
        text = (root / rel).read_text(encoding="utf-8")
        if shown not in text or f"v{version}/kinopult.js" not in text:
            raise ValueError(f"Current version or pinned link missing: {rel}")
    for rel in ("docs/guide.ru.md", "docs/seedpipe-setup.ru.md", "docs/self-hosting.md"):
        if f"v{version}/kinopult.js" not in (root / rel).read_text(encoding="utf-8"):
            raise ValueError(f"Current pinned version missing: {rel}")
    host = (root / "docs/self-hosting.md").read_text(encoding="utf-8")
    if js_sha not in host or zip_sha not in host or f"v{version}/kinopult-{version}.zip" not in host:
        raise ValueError("Self-hosting guide must use current archive and exact SHA-256 values")


def notes(root: Path, version: str) -> str:
    changelog = (root / "CHANGELOG.md").read_text(encoding="utf-8")
    match = re.search(r"^## " + re.escape(version) + r"\s*\n(.*?)(?=^## |\Z)", changelog, re.M | re.S)
    if not match or not match.group(1).strip():
        raise ValueError("Missing release notes in CHANGELOG.md")
    return match.group(1).strip() + "\n"


def package(root: Path, *, check: bool, check_docs: bool = True) -> tuple[str, Path, Path]:
    version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
    if not isinstance(version, str) or not VERSION.fullmatch(version):
        raise ValueError("Unsupported version")
    source = (root / "src/kinopult.js").read_bytes()
    if f"var VERSION = '{version}';".encode() not in source:
        raise ValueError("Source and package versions differ")
    pinned = root / "docs" / f"v{version}"
    for rel in ("docs/kinopult.js", "docs/beta/kinopult.js", f"docs/v{version}/kinopult.js"):
        if (root / rel).read_bytes() != source:
            raise ValueError(f"Distribution differs: {rel}")
    expected = {MEMBERS[0]: source, **{name: (root / name).read_bytes() for name in MEMBERS[1:]}}
    archive = pinned / f"kinopult-{version}.zip"
    sums = pinned / "SHA256SUMS"
    if not archive.exists():
        if check:
            raise ValueError("Versioned ZIP missing")
        # The release path is immutable. A hard link publishes only if no other
        # file exists, rather than overwriting a previously published artifact.
        fd, temp_name = tempfile.mkstemp(prefix=".kinopult-", suffix=".zip", dir=pinned)
        os.close(fd)
        temp = Path(temp_name)
        try:
            with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
                for name in MEMBERS:
                    i = zipfile.ZipInfo(name, date_time=(2000, 1, 1, 0, 0, 0))
                    i.create_system = 3
                    i.external_attr = 0o100644 << 16
                    z.writestr(i, expected[name], compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
            validate_archive(temp, expected)
            os.link(temp, archive)
        finally:
            temp.unlink(missing_ok=True)
    validate_archive(archive, expected)
    js_sha, zip_sha = sha(source), sha(archive.read_bytes())
    wanted = f"{js_sha}  kinopult.js\n{zip_sha}  {archive.name}\n".encode()
    if sums.exists():
        if sums.read_bytes() != wanted:
            raise ValueError("Existing SHA256SUMS differs; never rewrite an immutable release")
    elif check:
        raise ValueError("SHA256SUMS missing")
    else:
        with sums.open("xb") as out:
            out.write(wanted)
    if check_docs:
        verify_docs(root, version, js_sha, zip_sha)
        notes(root, version)
    return version, archive, sums


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate only; never write a release file")
    parser.add_argument("--notes", type=Path, help="optional output of current changelog entry")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    version, archive, sums = package(root, check=args.check, check_docs=args.check)
    if args.notes:
        args.notes.write_text(notes(root, version), encoding="utf-8")
    print(f"KinoPult {version}: {archive.name} verified")
    print(sums.read_text(encoding="utf-8"), end="")


if __name__ == "__main__":
    main()
