from pathlib import Path
from zipfile import ZipFile
from collections import Counter
import json

candidates = sorted(Path(".").glob("*True Life Squads*.zip"))
if not candidates:
    raise SystemExit("True Life Squads archive not found at repository root")
archive = candidates[0]
with ZipFile(archive) as z:
    entries = [{"name": i.filename, "size": i.file_size, "compressed": i.compress_size} for i in z.infolist() if not i.is_dir()]
report = {
    "archive": archive.name,
    "entry_count": len(entries),
    "extensions": dict(Counter(Path(i["name"]).suffix.lower() or "[none]" for i in entries)),
    "entries": entries,
}
Path("squad-archive-inspection.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
with ZipFile(archive) as z:
    payload = z.read(entries[0]["name"])
Path("squad-source.bin").write_bytes(payload)
report["inner_file"] = {
    "name": entries[0]["name"],
    "size": len(payload),
    "first_32_bytes_hex": payload[:32].hex(),
    "first_32_bytes_ascii": payload[:32].decode("latin1", "replace"),
}
Path("squad-archive-inspection.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps({k:v for k,v in report.items() if k != "entries"}, indent=2))
print("\n".join(i["name"] for i in entries[:160]))
