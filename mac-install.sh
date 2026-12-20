#!/bin/bash
# FM27 Real Names Fix for Mac, by FMScout. Based on the Mac app sent by an FMScout reader.
# Usage: open Terminal, type "bash " (with a space), drag this file into the window and press Enter.
#        Optional: bash mac-install.sh "/path/to/Football Manager 27"
# Keep it in the same folder as "FM27 Fix by FMScout.lnc", "FM27 Club Names by FMScout.lnc"
# and "FM27 Table Names by FMScout.dbc".
RES="$(cd "$(dirname "$0")" && pwd)"
LNC=("FM27 Fix by FMScout.lnc" "FM27 Club Names by FMScout.lnc")
DBC="FM27 Table Names by FMScout.dbc"   # league table names: dbc/permanent of the FM27 databases (27xx) only
INNER="fm.app/Contents/PlugIns/game_plugin.bundle/Contents/Resources/shared/data/database/db"

# Licensing files. fake.lnc to Licensing2 are in 2700; the lnc list after fake.lnc is in the older
# databases (2600, 2400...), which saves imported from FM26/FM24/FM23 keep using.
FILES=(
  lnc/all/fake.lnc edt/permanent/fake.edt dbc/germany.dbc
  dbc/permanent/{1_japan_removed_clubs,"j_league_non_player_random_names_fm27 1",shonan_randomised_names,brazil_kits,"brazil_wf_random kits_fm27",fm_27_italy_kits,"fm27_remove_players ars",japan_fake}.dbc
  dbc/permanent/language/{Licensing2,Licensing2_chn}.dbc dbc/permanent/{Licensing2,Licensing2_chn}.dbc
  lnc/all/{"ac milan (wom)","acc Inter unlic 24","acmilan unlic 24","inter (wom)","inter unlic 24","inter u23 (men)","japanese names","lazio (wom)","men lazio",men.atalanta,"atalanta u23 (men)",lic_dan_swe_fra,"licensing club name_fm24"}.lnc
)

for l in "${LNC[@]}" "$DBC"; do
  [ -f "$RES/$l" ] || { echo "\"$l\" must be in the same folder as this file. Extract the whole zip first. Nothing was changed."; exit 1; }
done
if pgrep -f '/fm.app/Contents/MacOS/' >/dev/null 2>&1; then echo "Football Manager 27 is running. Quit it and try again."; exit 3; fi

# Resolve a folder to the db folder (the one containing 2700).
resolve() {
  local p="${1%/}"
  for c in "$p" "$p/db" "$p/$INNER" "$p/${INNER#fm.app/}" "$p/steamapps/common/Football Manager 27/$INNER"; do
    [ -d "$c/2700" ] && { echo "$c"; return 0; }
  done
  return 1
}

DBS=()
if [ -n "$1" ]; then
  d=$(resolve "$1") && DBS+=("$d")
else
  STEAM="$HOME/Library/Application Support/Steam"
  libs=("$STEAM")
  while IFS= read -r l; do libs+=("$l"); done < <(sed -n 's/^[[:space:]]*"path"[[:space:]]*"\(.*\)".*/\1/p' "$STEAM/steamapps/libraryfolders.vdf" 2>/dev/null)
  for c in "${libs[@]/%//steamapps/common/Football Manager 27}" "/Users/Shared/Epic Games/FootballManager27" "/Applications/Football Manager 27"; do
    d=$(resolve "$c") || continue
    [[ " ${DBS[*]} " == *" $d "* ]] || DBS+=("$d")   # dedupe repeated libraries
  done
fi
if [ ${#DBS[@]} -eq 0 ]; then
  echo "Football Manager 27 not found."
  echo "Drag the Football Manager 27 folder (the one containing fm.app) into this window and press Enter:"
  read -r p
  p="${p%"${p##*[![:space:]]}"}"; p="${p//\\/}"; p="${p//\"/}"; p="${p//\'/}"   # trailing spaces, escapes, quotes
  d=$(resolve "$p") && DBS+=("$d")
fi
[ ${#DBS[@]} -eq 0 ] && { echo "No FM27 database folder found. Nothing was changed."; exit 2; }

changed=0; errors=0
for db in "${DBS[@]}"; do
  for v in "$db"/[0-9][0-9][0-9][0-9]; do   # 2700 and the older databases
    [ -d "$v/lnc" ] || continue
    echo "[$(basename "$v")]"
    for f in "${FILES[@]}"; do
      [ -e "$v/$f" ] || continue
      if rm -f "$v/$f" 2>/dev/null && [ ! -e "$v/$f" ]; then echo "  deleted $f"; changed=$((changed+1))
      else echo "  could not delete $f"; errors=$((errors+1)); fi
    done
    mkdir -p "$v/lnc/all" 2>/dev/null
    for l in "${LNC[@]}"; do
      cmp -s "$RES/$l" "$v/lnc/all/$l" && continue
      if cp "$RES/$l" "$v/lnc/all/" 2>/dev/null; then echo "  copied $l"; changed=$((changed+1))
      else echo "  could not copy $l"; errors=$((errors+1)); fi
    done
    case "$(basename "$v")" in 27*)
      if ! cmp -s "$RES/$DBC" "$v/dbc/permanent/$DBC"; then
        if cp "$RES/$DBC" "$v/dbc/permanent/" 2>/dev/null; then echo "  copied $DBC"; changed=$((changed+1))
        else echo "  could not copy $DBC"; errors=$((errors+1)); fi
      fi;;
    esac
  done
done
echo
if [ $errors -gt 0 ]; then
  echo "$errors file(s) could not be changed (Operation not permitted)."
  echo "Open System Settings > Privacy & Security > App Management, turn on Terminal, then run this again."
  exit 4
fi
[ $changed -eq 0 ] && echo "Already fixed. Nothing to change." || echo "Done: $changed change(s). Start a NEW save for the full fix."
exit 0
