import base64, csv, difflib, gzip, json, re, unicodedata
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
        "england":"uk", "scotland":"uk", "wales":"uk", "northernireland":"uk", "unitedkingdom":"uk", "uk":"uk",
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
    "FC Bayern München":["Bayern Munich","Bayern München"],"Borussia Mönchengladbach":["Monchengladbach","Borussia M'gladbach"],
    "Al-Ain SC":["Al Ain FC","Al Ain FC (UAE)"],
    "Al Ahli":["Al-Ahli Saudi Football Club"],"Al Ettifaq":["Al-Ettifaq Football Club"],"Al Fateh":["Al-Fateh Club"],
    "Al Fayha":["Al-Fayha FC"],"Al Hazem":["Al-Hazem Sport Club"],"Al Hilal":["Al-Hilal Saudi Football Club"],
    "Al Ittihad":["Al-Ittihad Football Club"],"Al Khaleej":["Al-Khaleej Club (Saihat)"],"Al Kholood":["Al-Kholood Club"],
    "Al Nassr":["Al-Nassr Football Club"],"Al Qadsiah":["Al-Qadsiah Saudi Football Club"],"Al Riyadh":["Al-Riyadh Saudi Club"],
    "Al Shabab":["Al-Shabab Club"],"Al Taawoun":["Al-Taawoun Football Club"],"NEOM SC":["Neom Sports Club"],
    "El Ahly Cairo":["Al Ahly","Al Ahly SC"],
    "FC Twente '65":["FC Twente"],"Bologna FC 1909":["Bologna"],"Cagliari Calcio":["Cagliari"],
    "Udinese Calcio":["Udinese"],"Parma Calcio 1913":["Parma"],"US Sassuolo Calcio":["Sassuolo"],
    "Asante Kotoko":["Asante Kotoko SC"],"Aduana Stars":["Aduana FC"],
    "Ashantigold '04":["FC Ashantigold","Ashanti Gold SC 04"],"Bibiani Gold Stars":["Bibiani Goldstars"],
    "Debibi United":["Debibi United FC"],"Medeama SC":["Medeama"],"Samartex FC":["Samartex"],
    "Young Apostles":["Young Apostles FC"],"Tractor FC":["Tractor Sazi"],"Persepolis FC":["Persepolis"],
    "Fajr Sepasi Shiraz":["Fajr Shahid Sepasi"],"Gol Gohar Sirjan FC":["Gol Gohar FC"],
    "Malavan of Bandar Anzali":["Malavan FC"],"Zob Ahan Esfahan":["FC Zob Ahan"],
    "AS FAR":["ASFAR"],"COD Meknès":["CODM"],"DH El-Jadida":["DHJ"],"FUS Rabat":["FUS"],
    "HUS Agadir":["HUSA"],"IR Tanger":["IRT"],"KAC Marrakech":["KACM"],"MAS Fez":["MAS"],
    "MA Tétouan":["MAT"],"Raja CA":["Raja"],"RCA Zemamra":["RCAZ"],"RS Berkane":["RSB"],
    "US Amal Tiznit":["USAT"],"WS Témara":["WST"],"Wydad AC":["WAC"],
    "Enugu Rangers":["Rangers International FC"],"Abia Warriors":["Abia Warriors FC"],
    "Enyimba":["Enyimba FC"],"Kano Pillars":["Kano Pillars FC"],"Shooting Stars":["Shooting Stars Sports Club (3SC)"],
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
    country=country_norm(competitions.get(club.get("domestic_competition_id",""),""))
    candidates=set()
    for v in variants(club.get("name","")):
        candidates |= game_index.get((country,v),set())
    if not candidates:
        for v in variants(club.get("name","")): candidates |= game_index.get(("",v),set())
    if len(candidates)!=1:
        source_name=club.get("name","")
        source_variants=variants(source_name)
        scored=[]
        for game_club in game_clubs:
            if country and country_norm(game_club["country"])!=country: continue
            score=max((difflib.SequenceMatcher(None, norm(source_name), norm(game_club["name"])).ratio(), *[difflib.SequenceMatcher(None, v, norm(game_club["name"])).ratio() for v in source_variants]))
            if score>=0.84: scored.append((score,game_club["name"]))
        scored.sort(reverse=True)
        if scored and (len(scored)==1 or scored[0][0]-scored[1][0]>=0.04):
            candidates={scored[0][1]}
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
matched_ids=set(club_candidates)
audit={
    "sourceClubCount":len(clubs),
    "sourcePlayerCount":len(players),
    "gameClubCount":len(game_clubs),
    "matchedClubCount":len(club_candidates),
    "matchedClubNames":sorted({row["gameClubName"] for row in club_candidates.values()}),
    "unmatchedSourceClubs":[
        {"name":row.get("name",""),"country":country_norm(competitions.get(row.get("domestic_competition_id",""),"")),"lastSeason":row.get("last_season","")}
        for row in clubs if row.get("club_id","").strip() not in matched_ids
    ],
    "gameClubNames":sorted({row["name"] for row in game_clubs}),
}
(ROOT/"transfermarkt-player-audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding="utf-8")
country_club_names=defaultdict(list)
for row in clubs:
    country_name=competitions.get(row.get("domestic_competition_id",""),"")
    if country_name: country_club_names[country_name].append(row.get("name",""))
target_countries={"Ghana","Iran","Saudi Arabia","Egypt","Qatar","United Arab Emirates","Vietnam","Thailand","Zambia","Nigeria","Morocco","South Africa","Brazil","Argentina","Mexico","United States"}
print(json.dumps({
    "countryClubCounts":{country:len(names) for country,names in sorted(country_club_names.items())},
    "targetCountryClubs":{country:sorted(names) for country,names in country_club_names.items() if country in target_countries},
    "targetGameClubs":{country:sorted({club["name"] for club in game_clubs if country_norm(club["country"])==country_norm(country)}) for country in target_countries},
    "gameClubCount":len(game_clubs),
    "gameClubSamples":game_clubs[:12],
    "transfermarktClubs":len(club_candidates),
    "candidateClubNames":sorted({v["gameClubName"] for v in club_candidates.values()}),
    "knownGameNames":[club for club in game_clubs if club["name"] in {"Arsenal","Liverpool","Real Madrid CF","FC Barcelona","Paris FC","US Lecce"}],
    "knownSourceNames":[row.get("name") for row in clubs if any(token in (row.get("name") or "").lower() for token in ["arsenal","liverpool","real madrid","barcelona","paris","lecce","manchester"])],
    "matchedGameClubs":len({row["gameClubName"] for row in result}),
    "matchedClubNames":sorted({row["gameClubName"] for row in result}),
    "transfermarktClubSamples":[{"name":row.get("name"),"country":competitions.get(row.get("domestic_competition_id",""),""),"last_season":row.get("last_season")} for row in clubs[:12]],
    "players":len(result),
    "moduleBytes":len(content.encode()),
    "compressedBytes":len(packed),
    "sourceClubCount":len(clubs),
    "sourcePlayerCount":len(players),
},ensure_ascii=False))
