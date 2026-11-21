"""Preregistration lock: the hash of the canonical registry may change only through an explicit refreeze."""
import hashlib
import json

ABOUT = ("Preregistration lock of the closure registry and held-out sensors. `python -m registry` fails while the "
         "recomputed sha256 differs from this one; `--refreeze` replaces it and appends the old hash to supersedes.")


class Refused(Exception):
    pass


def digest(obj):
    """sha256 of UTF-8 JSON with sorted keys and no whitespace."""
    text = json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(text.encode()).hexdigest()


def freeze(path, sha, rules, refreeze, now, registry):
    """(lock document, whether it must be written). Raises Refused for a changed hash without refreeze."""
    old = json.loads(path.read_text()) if path.exists() else None
    if old and old["sha256"] == sha:
        return old, False
    if old and not refreeze:
        raise Refused(f"registry hash {sha[:12]} differs from the frozen {old['sha256'][:12]} ({path.name}, frozen "
                      f"{old['frozenAt']}); rerun with --refreeze only if the change is intended")
    supersedes = old["supersedes"] + [{"sha256": old["sha256"], "frozenAt": old["frozenAt"]}] if old else []
    return {"about": ABOUT, "sha256": sha, "frozenAt": now, "registry": registry, "rules": rules,
            "supersedes": supersedes}, True
