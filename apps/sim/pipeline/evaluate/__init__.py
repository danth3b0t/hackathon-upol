"""Base-model fit against development counters (GEH), for the "Podklady" screen. Development evidence only: it never
reads held-out, sealed or prospective sensors, and it does not validate closure effects."""
from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
PUBLIC = ROOT / "public" / "data"
ARCHIVE = ROOT / "data" / "work" / "archive"
WEB_PUBLIC = ROOT.parent / "web" / "public" / "data"
