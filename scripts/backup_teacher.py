"""Back up the two private teacher sets to a NEW local directory outside the checkout."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from audit_checkout import ALL_PRIVATE, PRIVATE, ROOT, local_file, verify_pack


def backup(directory):
    directory = directory.expanduser().resolve()
    if directory == ROOT or ROOT in directory.parents:
        raise ValueError("Choose a private directory outside the checkout.")
    files = {n: local_file(PRIVATE + n) for n in sorted(ALL_PRIVATE)}
    actual = {p.relative_to(ROOT / PRIVATE).as_posix() for p in (ROOT / PRIVATE).rglob("*") if p.is_file()}
    if set(files) != actual:
        raise ValueError("Review the private file list before backing up.")
    directory.mkdir(mode=0o700, parents=True, exist_ok=False)
    dest = directory / "IGCS0478-teacher-private.zip"
    with ZipFile(dest, "x", compression=ZIP_DEFLATED) as archive:
        for name, path in files.items():
            archive.write(path, name)
    dest.chmod(0o600)
    errors = []
    result = verify_pack(dest, ALL_PRIVATE, PRIVATE, errors)
    if errors:
        raise ValueError("; ".join(errors))
    record = directory / "SHA256SUMS"
    record.write_text(f'{result["sha256"]}  {dest.name}\n', encoding="utf-8")
    record.chmod(0o600)
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    try:
        print(backup(parser.parse_args().directory))
    except (OSError, ValueError) as error:
        parser.exit(2, f"Backup incomplete: {error}\n")
