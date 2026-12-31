#!/usr/bin/env python3
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from release_package import MEMBERS, package, notes


class ReleasePackageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.version = "0.1.0-beta.9"
        self.pin = self.root / "docs" / f"v{self.version}"
        self.pin.mkdir(parents=True)
        (self.root / "docs/beta").mkdir()
        (self.root / "src").mkdir()
        source = f"var VERSION = '{self.version}';".encode()
        (self.root / "package.json").write_text(json.dumps({"version": self.version}))
        for rel in ("src/kinopult.js", "docs/kinopult.js", "docs/beta/kinopult.js", f"docs/v{self.version}/kinopult.js"):
            (self.root / rel).write_bytes(source)
        for member in MEMBERS[1:]:
            (self.root / member).write_bytes(member.encode())
        self.old = self.root / "docs/v0.1.0-beta.8"
        self.old.mkdir()
        (self.old / "kinopult.js").write_bytes(b"old immutable script")
        (self.root / "CHANGELOG.md").write_text(f"# Changelog\n\n## {self.version}\n\n- New feature\n\n## 0.1.0-beta.8\n\n- Old\n")

    def write_docs(self, sums):
        shown = self.version.replace("-beta.", " beta ")
        link = f"v{self.version}/kinopult.js"
        for rel in ("README.md", "README.en.md", "docs/index.html", "docs/guide.ru.md", "docs/seedpipe-setup.ru.md"):
            (self.root / rel).write_text(f"{shown} {link}")
        (self.root / "docs/self-hosting.md").write_text(
            f"{link}\nv{self.version}/kinopult-{self.version}.zip\n" + sums.read_text()
        )

    def test_prepare_then_check_and_preserve_old_release(self):
        _, archive, sums = package(self.root, check=False, check_docs=False)
        initial = archive.read_bytes()
        self.write_docs(sums)
        package(self.root, check=True)
        package(self.root, check=False)
        self.assertEqual(initial, archive.read_bytes())
        self.assertEqual((self.old / "kinopult.js").read_bytes(), b"old immutable script")
        self.assertEqual(notes(self.root, self.version), "- New feature\n")

    def test_missing_archive_check_is_read_only(self):
        with self.assertRaises(ValueError):
            package(self.root, check=True, check_docs=False)
        self.assertEqual(list(self.pin.iterdir()), [self.pin / "kinopult.js"])

    def test_stale_docs_fail(self):
        _, _, sums = package(self.root, check=False, check_docs=False)
        self.write_docs(sums)
        (self.root / "README.md").write_text("old")
        with self.assertRaisesRegex(ValueError, "README"):
            package(self.root, check=True)

    def test_checksum_tamper_not_overwritten(self):
        _, archive, sums = package(self.root, check=False, check_docs=False)
        sums.write_text("bad")
        with self.assertRaisesRegex(ValueError, "immutable"):
            package(self.root, check=False, check_docs=False)
        self.assertEqual(sums.read_text(), "bad")

    def test_extra_archive_member_rejected(self):
        _, archive, sums = package(self.root, check=False, check_docs=False)
        with zipfile.ZipFile(archive, "a") as z:
            z.writestr("extra.txt", "not allowed")
        with self.assertRaisesRegex(ValueError, "exactly"):
            package(self.root, check=True, check_docs=False)

    def test_alias_mismatch_rejected(self):
        (self.root / "docs/kinopult.js").write_text("stale")
        with self.assertRaisesRegex(ValueError, "Distribution differs"):
            package(self.root, check=False, check_docs=False)


if __name__ == "__main__":
    unittest.main()
