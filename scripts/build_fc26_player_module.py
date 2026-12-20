import base64, gzip, json
from pathlib import Path

source = json.loads(Path("fc26-real-player-index.json").read_text(encoding="utf-8"))
fields = [
    "playerId","name","shortName","gameClubName","teamId","jerseyNumber","position","secondaryPosition",
    "overall","potential","nationality","age","heightCm","weightKg","preferredFoot","weakFoot","skillMoves",
    "marketValue","wage","finishing","shotPower","longShots","positioning","volleys","penalties","shortPassing",
    "longPassing","vision","crossing","curve","standingTackle","slidingTackle","interceptions","defensiveAwareness",
    "heading","acceleration","pace","sprintSpeed","strength","stamina","jumping","agility","ballControl","dribbling",
    "gkReflexes","gkDiving","gkHandling","gkPositioning","gkKicking"
]
rows = [{key: row.get(key) for key in fields} for row in source["players"]]
payload = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
compressed = base64.b64encode(gzip.compress(payload, compresslevel=9, mtime=0)).decode("ascii")
interface = """export interface FC26RealPlayerRecord {
  playerId: number; name: string; shortName: string; gameClubName: string; teamId: number;
  jerseyNumber: number | null; position: string; secondaryPosition: string;
  overall: number; potential: number; nationality: string; age: number; heightCm: number; weightKg: number;
  preferredFoot: string; weakFoot: number; skillMoves: number; marketValue: number; wage: number;
  finishing: number; shotPower: number; longShots: number; positioning: number; volleys: number; penalties: number;
  shortPassing: number; longPassing: number; vision: number; crossing: number; curve: number;
  standingTackle: number; slidingTackle: number; interceptions: number; defensiveAwareness: number; heading: number;
  acceleration: number; pace: number; sprintSpeed: number; strength: number; stamina: number; jumping: number;
  agility: number; ballControl: number; dribbling: number;
  gkReflexes: number; gkDiving: number; gkHandling: number; gkPositioning: number; gkKicking: number;
}
"""
content = (
    "// Real-player identities and ratings decoded from the repository's FC26 squad save.\n"
    "// Name/biographical index: EAFC26-DataHub; only clubs matched to this game's verified club list are included.\n"
    + interface
    + f'const compressed = Uint8Array.from(atob("{compressed}"), (c) => c.charCodeAt(0));\n'
    + 'const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));\n'
    + 'export const FC26_REAL_PLAYERS = JSON.parse(await new Response(stream).text()) as readonly FC26RealPlayerRecord[];\n'
)
Path("src/data/fc26RealPlayers.ts").write_text(content, encoding="utf-8")
print(json.dumps({"players":len(rows),"clubs":source["matchedGameClubs"],"moduleBytes":len(content.encode()),"compressedBytes":len(compressed)}))
