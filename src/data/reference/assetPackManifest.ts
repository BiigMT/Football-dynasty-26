/**
 * Inventory of user-supplied external data packs.
 * Binary Football Manager and logo assets are deliberately not copied into
 * the app bundle until their formats, identifier joins, and redistribution
 * permissions are confirmed.
 */
export const EXTERNAL_DATA_PACKS = {
  fm27LeaguesMegapack: {
    sourceFile: 'Leagues Megapack 2027 qwert2 arabFM.net.zip',
    fileCount: 236,
    format: 'FMF proprietary binary',
    status: 'inventory-only',
    limitation: 'The FMF payloads are not plain text or JSON and have not been decoded. Filenames alone do not prove competition membership or rules.',
  },
  footbeLogos: {
    sourceFile: 'footbe-logos-2024-v4.0.zip',
    clubLogoCount: 1411,
    clubSmallLogoCount: 1411,
    competitionLogoCount: 95,
    nationLogoCount: 80,
    confederationLogoCount: 7,
    format: 'PNG plus XML numeric-ID maps',
    status: 'indexed-not-bundled',
    limitation: 'The archive maps images by external Football Manager database IDs. Images are not yet included in this repository; an exact ID join and redistribution permission are required before bundling.',
  },
  fm27NamesFix: {
    sourceFiles: ['FM27 Club Names by FMScout.lnc', 'FM27 Fix by FMScout.lnc'],
    clubRecords: 4079,
    competitionRecords: 3709,
    awardRecords: 27,
    playerNameFixRecords: 5,
    status: 'reference-directory-imported',
  },
} as const;
