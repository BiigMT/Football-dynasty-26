@echo off
setlocal enabledelayedexpansion
:: --- Database folder inside the FM27 installation ---
set "REL=shared\data\database\db\2700"
set "FM_PATH="

:: --- Name of fix files ---
set "SRC1=%~dp0FM27 Fix by FMScout.lnc"
set "SRC2=%~dp0FM27 Club Names by FMScout.lnc"
:: --- League table names: copied to dbc\permanent of the FM27 databases (27xx) only ---
set "SRC3=%~dp0FM27 Table Names by FMScout.dbc"
:: --- lnc files to delete from lnc\all (fake.lnc in 2700, the rest in the older databases for imported saves) ---
set FILES[1]=fake.lnc
set FILES[2]=ac milan (wom).lnc
set FILES[3]=acc Inter unlic 24.lnc
set FILES[4]=acmilan unlic 24.lnc
set FILES[5]=inter (wom).lnc
set FILES[6]=inter unlic 24.lnc
set FILES[7]=japanese names.lnc
set FILES[8]=lazio (wom).lnc
set FILES[9]=lic_dan_swe_fra.lnc
set FILES[10]=licensing club name_fm24.lnc
set FILES[11]=men lazio.lnc
set FILES[12]=men.atalanta.lnc
set FILES[13]=inter u23 (men).lnc
set FILES[14]=atalanta u23 (men).lnc
set NFILES=14
:: --- Name of DBC files in dbc ---
set ROOT[1]=germany.dbc
set NROOT=1
:: --- Name of DBC files in dbc\permanent ---
set DBC[1]=1_japan_removed_clubs.dbc
set DBC[2]=j_league_non_player_random_names_fm27 1.dbc
set DBC[3]=shonan_randomised_names.dbc
set DBC[4]=brazil_kits.dbc
set DBC[5]=brazil_wf_random kits_fm27.dbc
set DBC[6]=fm_27_italy_kits.dbc
set DBC[7]=fm27_remove_players ars.dbc
set DBC[8]=japan_fake.dbc
set NDBC=8
:: --- Name of DBC files in dbc\permanent\language (dbc\permanent in the 2300-2340 databases) ---
set LANG[1]=Licensing2.dbc
set LANG[2]=Licensing2_chn.dbc

:: --- The fix files must be next to this .bat ---
if not exist "%SRC1%" goto :nosource
if not exist "%SRC2%" goto :nosource
if not exist "%SRC3%" goto :nosource

echo Checking for Football Manager 27 database folders...

:: --- 1. Steam: every Steam library on every drive (libraryfolders.vdf) ---
set "STEAM="
for /f "tokens=2,*" %%a in ('reg query "HKCU\Software\Valve\Steam" /v SteamPath 2^>nul ^| find "SteamPath"') do set "STEAM=%%b"
if not defined STEAM for /f "tokens=2,*" %%a in ('reg query "HKLM\SOFTWARE\WOW6432Node\Valve\Steam" /v InstallPath 2^>nul ^| find "InstallPath"') do set "STEAM=%%b"
if defined STEAM (
    set "STEAM=!STEAM:/=\!"
    call :checksteam "!STEAM!"
    if exist "!STEAM!\steamapps\libraryfolders.vdf" (
        for /f "usebackq tokens=1,*" %%a in (`findstr /i "path" "!STEAM!\steamapps\libraryfolders.vdf"`) do (
            if /i "%%~a"=="path" (
                set "LIB=%%~b"
                set "LIB=!LIB:\\=\!"
                call :checksteam "!LIB!"
            )
        )
    )
)
if defined FM_PATH ( echo Found Steam installation. & goto :found )

:: --- 2. Epic Games: install locations from the Epic launcher manifests ---
set "EPIC_MAN=%ProgramData%\Epic\EpicGamesLauncher\Data\Manifests"
if exist "%EPIC_MAN%" (
    for %%f in ("%EPIC_MAN%\*.item") do (
        for /f "usebackq delims=" %%l in (`findstr /i "InstallLocation" "%%~f"`) do (
            set "LOC=%%l"
            set "LOC=!LOC:*InstallLocation=!"
            set "LOC=!LOC:~4,-2!"
            set "LOC=!LOC:\\=\!"
            call :checkdir "!LOC!"
        )
    )
)
if defined FM_PATH ( echo Found Epic Games installation. & goto :found )

:: --- 3. Usual folders on every drive (Steam, Epic, Xbox GamePass/Console) ---
for %%d in (C D E F G H I J K L M N O P Q R S T U V W X Y Z) do (
    if not defined FM_PATH if exist "%%d:\" (
        call :checksteam "%%d:\Program Files (x86)\Steam"
        call :checksteam "%%d:\Program Files\Steam"
        call :checksteam "%%d:\Steam"
        call :checksteam "%%d:\SteamLibrary"
        call :checksteam "%%d:\Games\Steam"
        call :checksteam "%%d:\Games\SteamLibrary"
        call :checkdir "%%d:\Program Files\Epic Games\FootballManager27"
        call :checkdir "%%d:\Epic Games\FootballManager27"
        call :checkdir "%%d:\Games\Epic Games\FootballManager27"
        call :checkdir "%%d:\XboxGames\Football Manager 27\Content"
        call :checkdir "%%d:\XboxGames\Football Manager 27 Console\Content"
    )
)
if defined FM_PATH ( echo Found installation. & goto :found )

:: --- 4. Not found: ask for the folder ---
echo Could not find Football Manager 27 automatically.
echo Paste the folder where Football Manager 27 is installed and press Enter
echo (for example D:\Games\Football Manager 27):
set "USERDIR="
set /p "USERDIR="
if defined USERDIR (
    set "USERDIR=!USERDIR:"=!"
    if "!USERDIR:~-1!"=="\" set "USERDIR=!USERDIR:~0,-1!"
    call :checkdir "!USERDIR!"
    if not defined FM_PATH if exist "!USERDIR!\dbc" if exist "!USERDIR!\lnc" set "FM_PATH=!USERDIR!"
)
if defined FM_PATH goto :found

echo No valid FM27 database folder found.
pause
exit /b

:found
echo Using FM27 path: "%FM_PATH%"
set "ERRORS=0"
:: --- Fix every database folder: 2700 for new saves, 2600, 2400 etc. for saves imported from older FM versions ---
for %%v in ("%FM_PATH%\..") do set "DB_ROOT=%%~fv"
for /d %%v in ("%DB_ROOT%\*") do if exist "%%~v\lnc" call :fixdb "%%~v"
echo.
if "%ERRORS%"=="0" (
    echo All operations complete.
) else (
    echo %ERRORS% file^(s^) could not be changed. Right-click auto-install.bat and choose "Run as administrator".
)
pause
exit /b

:: --- Apply the fix to one database folder ---
:fixdb
set "DB=%~1"
echo.
echo ===== Database %~nx1 =====
for /L %%i in (1,1,%NFILES%) do call :remove "%DB%\lnc\all\!FILES[%%i]!"
if not exist "%DB%\lnc\all" mkdir "%DB%\lnc\all"
call :copyfix "%SRC1%" "%DB%\lnc\all"
call :copyfix "%SRC2%" "%DB%\lnc\all"
call :remove "%DB%\edt\permanent\fake.edt"
for /L %%i in (1,1,%NROOT%) do call :remove "%DB%\dbc\!ROOT[%%i]!"
for /L %%i in (1,1,%NDBC%) do call :remove "%DB%\dbc\permanent\!DBC[%%i]!"
for /L %%i in (1,1,2) do (
    call :remove "%DB%\dbc\permanent\language\!LANG[%%i]!"
    call :remove "%DB%\dbc\permanent\!LANG[%%i]!"
)
set "VER=%~nx1"
if "!VER:~0,2!"=="27" call :copyfix "%SRC3%" "%DB%\dbc\permanent"
exit /b

:: --- Delete one file, if it is there ---
:remove
if not exist "%~1" exit /b
:: the name goes through !NAME! because names like "inter (wom).lnc" break the ( ) blocks
set "NAME=%~nx1"
del "%~1" >nul 2>nul
if exist "%~1" (
    echo Could not delete: !NAME!
    set /a ERRORS+=1
) else (
    echo Deleted: !NAME!
)
exit /b

:: --- Copy one fix file ---
:copyfix
set "NAME=%~nx1"
copy /y "%~1" "%~2" >nul 2>nul
if errorlevel 1 (
    echo Could not copy: !NAME!
    set /a ERRORS+=1
) else (
    echo Copied: !NAME!
)
exit /b

:: --- The fix files are missing: the .bat was run from inside the zip ---
:nosource
echo The files "FM27 Fix by FMScout.lnc", "FM27 Club Names by FMScout.lnc" and
echo "FM27 Table Names by FMScout.dbc" must be in the same folder as this .bat file.
echo Extract the whole zip to a folder first, then run auto-install.bat from there.
echo Nothing was changed.
pause
exit /b

:: --- Check a Steam library folder for FM27 ---
:checksteam
call :checkdir "%~1\steamapps\common\Football Manager 27"
exit /b

:: --- Check a game folder for the FM27 database ---
:checkdir
if defined FM_PATH exit /b
if exist "%~1\%REL%\dbc" set "FM_PATH=%~1\%REL%"
exit /b
