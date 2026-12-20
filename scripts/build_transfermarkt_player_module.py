import base64, csv, gzip, json, re, unicodedata
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(".")
def norm(value):
    text = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode().lower().replace("&", "and")
    return re.sub(r"[^a-z0-9]", "", text)

def country_norm(value):
    key = norm(value)
    aliases = {
        "uae":"unitedarabemirates", "unitedarabemirates":"unitedarabemirates",
        "usa":"unitedstates", "unitedstatesofamerica":"unitedstates",
        "turkiye":"turkey", "czechia":"czechrepublic", "koreasouth":"southkorea",
        "republicofkorea":"southkorea", "ivorycoast":"cotedivoire",
        "england":"england", "scotland":"scotland", "wales":"wales",
    }
    return aliases.get(key, key)

PREFIXES = {"fc","afc","acf","ac","as","cd","ud","rcd","rc","ss","us","sv","vfb","vfl","tsg","bsc","ogc","ssc","sl","sfc"}
SUFFIXES = {"fc","cf","sc","cfc","sfc","club","footballclub","de","da"}
def variants(value):
    tokens = re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", str(value or "")).encode("ascii","ignore").decode().lower().replace("&","and"))
    out = {norm(value)}
    if tokens and tokens[0] in PREFIXES: out.add("".join(tokens[1:]))
    if tokens and tokens[-1] in SUFFIXES: out.add("".join(tokens[:-1]))
    if len(tokens)>1 and tokens[0] in PREFIXES and tokens[-1] in SUFFIXES: out.add("".join(tokens[1:-1]))
    return {v for v in out if v}

def add_game_club(clubs, name, country):
    name, country = str(name or "").strip(), str(country or "").strip()
    if name: clubs.append({"name":name,"country":country})

game_clubs=[]
# All club identities from the decoded FMF archive.
fmf_text=(ROOT/"src/data/fm27Packs.ts").read_text(encoding="utf-8")
packed=re.search(r'atob\("([^"]+)"\)',fmf_text)
if not packed: raise SystemExit("FM27 compressed club catalog not found")
fmf=json.loads(gzip.decompress(base64.b64decode(packed.group(1))))
for row in fmf.get("clubs",[]): add_game_club(game_clubs,row[1],row[3])
# Additional verified club lists.
verified=(ROOT/"src/data/verifiedPackClubs.ts").read_text(encoding="utf-8")
for m in re.finditer(r"\{\s*id:\s*'([^']+)',\s*name:\s*'((?:\\'|[^'])*)',\s*shortName:\s*'[^']*',\s*country:\s*'([^']+)'",verified):
    add_game_club(game_clubs,m.group(2).replace("\\'","'"),m.group(3))
# Core European and domestic league clubs.
for path in ["src/data/realEurope.ts"]:
    source=(ROOT/path).read_text(encoding="utf-8")
    for m in re.finditer(r'\{"id":"([^"]+)","name":"([^"]+)","shortName":"[^"]*","country":"([^"]+)"',source):
        add_game_club(game_clubs,m.group(2),m.group(3))
for path in ["src/data/realEpl.ts","src/data/realChampionship.ts"]:
    source=(ROOT/path).read_text(encoding="utf-8")
    for m in re.finditer(r"\{\s*id:\s*'([^']+)',\s*name:\s*'((?:\\'|[^'])*)',\s*shortName:\s*'[^']*',\s*country:\s*'([^']+)'",source):
        add_game_club(game_clubs,m.group(2).replace("\\'","'"),m.group(3))
source=(ROOT/"src/data/realZambia.ts").read_text(encoding="utf-8")
for m in re.finditer(r"club\(\s*'([^']+)'\s*,\s*'((?:\\'|[^'])*)'",source):
    add_game_club(game_clubs,m.group(2).replace("\\'","'"),"Zambia")
# Deduplicate exact game name/country pairs.
game_clubs=list({(c["name"],country_norm(c["country"])):c for c in game_clubs}.values())

# Existing FC26 rosters take precedence when available.
fc26_text=(ROOT/"src/data/fc26RealPlayers.ts").read_text(encoding="utf-8")
fc26_payload=re.search(r'atob\("([^"]+)"\)',fc26_text)
fc26_names=set()
if fc26_payload:
    fc26_rows=json.loads(gzip.decompress(base64.b64decode(fc26_payload.group(1))))
    fc26_names={norm(row.get("gameClubName")) for row in fc26_rows}

# Build a country-aware index of game clubs and a safe alias set.
game_index=defaultdict(set)
aliases={
    "El Ahly Cairo":["Al Ahly","Al Ahly SC"],"El Masry SC":["Al Masry","Al-Masry"],
    "El Gouna FC":["El Gouna"],"Pyramids FC":["Pyramids"],"Zamalek SC":["Zamalek"],
    "Feyenoord Rotterdam":["Feyenoord"],"Sport Lisboa e Benfica":["Benfica","SL Benfica"],
    "Sporting Clube de Portugal":["Sporting CP"],"Club Atlético de Madrid":["Atletico Madrid"],
    "Real Betis Balompié":["Real Betis"],"Real Sociedad de Fútbol":["Real Sociedad"],
    "RCD Espanyol de Barcelona":["Espanyol"],"RC Deportivo La Coruña":["Deportivo La Coruña"],
    "Rayo Vallecano de Madrid":["Rayo Vallecano"],"FC Internazionale Milano":["Inter","Inter Milan"],
    "AC Milan":["Milan"],"AS Roma":["Roma"],"SSC Napoli":["Napoli"],"ACF Fiorentina":["Fiorentina"],
    "Como 1907":["Como"],"Torino FC":["Torino"],"Venezia FC":["Venezia"],
    "FC Alverca":["Alverca"],"FC Arouca":["Arouca"],"FC Famalicão":["Famalicao"],
    "FC Porto":["Porto"],"FC Twente":["Twente"],"FC Utrecht":["Utrecht"],"FC Groningen":["Groningen"],
    "PEC Zwolle":["Zwolle"],"Paris Saint-Germain FC":["Paris Saint-Germain"],
    "AS Monaco FC":["Monaco"],"Olympique de Marseille":["Marseille"],"Olympique Lyonnais":["Lyon"],
    "Bayer 04 Leverkusen":["Bayer Leverkusen"],"1. FC Köln":["Cologne","Koln"],
    "FC Bayern München":["Bayern Munich","Bayern München"],"Borussia Mönchengladbach":["Monchengladbach"],
}
for club in game_clubs:
    country=country_norm(club["country"])
    names=[club["name"]]+aliases.get(club["name"],[])
    for alias in names:
        for v in variants(alias): game_index[(country,v)].add(club["name"])
        for v in variants(alias): game_index[("",v)].add(club["name"])

# Read Transfermarkt's public CC0 tables.
def read_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as handle:
        return list(csv.DictReader(handle))
competitions={row.get("competition_id",""):row.get("country_name","") for row in read_csv("transfermarkt-competitions.csv")}
clubs=read_csv("transfermarkt-clubs.csv")
players=read_csv("transfermarkt-players.csv")
club_candidates={}
for club in clubs:
    club_id=club.get("club_id","").strip()
    if not club_id: continue
    last=club.get("last_season","").strip()
    if last.isdigit() and int(last)<2025: continue
    country=country_norm(competitions.get(club.get("domestic_competition_id",""),""))
    candidates=set()
    for v in variants(club.get("name","")):
        candidates |= game_index.get((country,v),set())
    if not candidates:
        for v in variants(club.get("name","")): candidates |= game_index.get(("",v),set())
    if len(candidates)==1:
        game_name=next(iter(candidates))
        if norm(game_name) not in fc26_names:
            club_candidates[club_id]={"gameClubName":game_name,"teamName":club.get("name",""),"country":country,"lastSeason":int(last) if last.isdigit() else 0}

POSITION_MAP={
    "Goalkeeper":"GK","Centre-Back":"CB","Left-Back":"LB","Right-Back":"RB",
    "Defensive Midfield":"CDM","Central Midfield":"CM","Attacking Midfield":"CAM",
    "Left Midfield":"LM","Right Midfield":"RM","Left Winger":"LW","Right Winger":"RW",
    "Second Striker":"CF","Centre-Forward":"ST","Centre Forward":"ST",
    "Defender":"CB","Midfield":"CM","Attack":"ST",
}
def safe_int(value, default=0):
    try: return int(float(value))
    except (TypeError,ValueError): return default
def safe_float(value, default=0):
    try: return float(value)
    except (TypeError,ValueError): return default
def age_on_season_start(value):
    try:
        dob=date.fromisoformat(value[:10]); ref=date(2026,8,1)
        return ref.year-dob.year-((ref.month,ref.day)<(dob.month,dob.day))
    except (TypeError,ValueError): return 0

by_club=defaultdict(list)
for player in players:
    club_id=player.get("current_club_id","").strip()
    club=club_candidates.get(club_id)
    if not club or not player.get("name","").strip(): continue
    last=player.get("last_season","").strip()
    if last.isdigit() and int(last)<2025: continue
    position=POSITION_MAP.get(player.get("sub_position",""),"")
    if not position:
        position=POSITION_MAP.get(player.get("position",""),"CM")
    row={
        "playerId":safe_int(player.get("player_id")),
        "name":player.get("name","").strip(),"shortName":player.get("name","").strip(),
        "gameClubName":club["gameClubName"],"teamName":club["teamName"],"teamId":safe_int(club_id),
        "jerseyNumber":None,"position":position,"secondaryPosition":"",
        "overall":0,"potential":0,"nationality":player.get("country_of_citizenship","") or "",
        "age":age_on_season_start(player.get("date_of_birth","")),
        "heightCm":safe_int(player.get("height_in_cm")),"weightKg":0,
        "preferredFoot":player.get("foot","") or "right","weakFoot":3,"skillMoves":0,
        "marketValue":safe_float(player.get("market_value_in_eur")),"wage":0,
        "finishing":0,"shotPower":0,"longShots":0,"positioning":0,"volleys":0,"penalties":0,
        "shortPassing":0,"longPassing":0,"vision":0,"crossing":0,"curve":0,
        "standingTackle":0,"slidingTackle":0,"interceptions":0,"defensiveAwareness":0,"heading":0,
        "acceleration":0,"pace":0,"sprintSpeed":0,"strength":0,"stamina":0,"jumping":0,
        "agility":0,"ballControl":0,"dribbling":0,"gkReflexes":0,"gkDiving":0,
        "gkHandling":0,"gkPositioning":0,"gkKicking":0,
    }
    by_club[club["gameClubName"]].append(row)

# Keep only clubs with a usable senior squad; database generation fills remaining slots synthetically.
result=[]
for game_name, rows in by_club.items():
    if len(rows)<11: continue
    rows.sort(key=lambda r:(r["marketValue"],r["age"] or 0),reverse=True)
    result.extend(rows[:35])

# Avoid duplicating clubs already represented by FC26 source records.
result=[row for row in result if norm(row["gameClubName"]) not in fc26_names]
payload=json.dumps(result,ensure_ascii=False,separators=(",",":")).encode("utf-8")
packed=base64.b64encode(gzip.compress(payload,compresslevel=9,mtime=0)).decode("ascii")
interface="""import type { FC26RealPlayerRecord } from './fc26RealPlayers';
"""
content=(
    "// Transfermarkt player identities, positions and market values.\n"
    "// Source: ngeorgea/transfermarkt-player-scores mirror, CC0-1.0 (2026-08-10 sync).\n"
    + interface
    + f'const compressed = Uint8Array.from(atob("{packed}"), (c) => c.charCodeAt(0));\n'
    + 'const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));\n'
    + 'export const TRANSFERMARKT_REAL_PLAYERS = JSON.parse(await new Response(stream).text()) as readonly FC26RealPlayerRecord[];\n'
)
(ROOT/"src/data/transfermarktRealPlayers.ts").write_text(content,encoding="utf-8")
print(json.dumps({
    "gameClubCount":len(game_clubs),
    "gameClubSamples":game_clubs[:12],
    "transfermarktClubs":len(club_candidates),
    "matchedGameClubs":len({row["gameClubName"] for row in result}),
    "matchedClubNames":sorted({row["gameClubName"] for row in result}),
    "transfermarktClubSamples":[{"name":row.get("name"),"country":competitions.get(row.get("domestic_competition_id",""),""),"last_season":row.get("last_season")} for row in clubs[:12]],
    "players":len(result),
    "moduleBytes":len(content.encode()),
    "compressedBytes":len(packed),
    "sourceClubCount":len(clubs),
    "sourcePlayerCount":len(players),
},ensure_ascii=False))
