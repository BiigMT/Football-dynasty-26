import type { RealLeagueData } from './realEurope';

// Official ZPL 2026 transitional-season streams. Club identities and locations are sourced
// from the Zambian Premier League and its published stream format; club finances/ratings
// and unverified stadium details are game estimates.
const streamA = 'lg_zambia_stream_a';
const streamB = 'lg_zambia_stream_b';

const club = (
  id: string, name: string, shortName: string, city: string, stadiumName: string,
  capacity: number, primary: string, secondary: string, rep: number, leagueId: string
) => ({
  id, name, shortName, country: 'Zambia', city, stadiumName, capacity, leagueId,
  category: 'league' as const, rep, primary, secondary, accent: '#D4AF37',
  pattern: 'solid' as const, budget: 1.2, wage: 10,
  formation: '4-2-3-1' as const, preset: 'Direct Football' as const,
});

export const REAL_ZAMBIA_LEAGUES: RealLeagueData[] = [
  {
    id: streamA, name: 'MTN Super League — Stream A', shortName: 'ZPL A',
    country: 'Zambia', tier: 1, prizePool: 4_000_000, fixtures: [],
    clubs: [
      club('zpl_power_dynamos', 'Power Dynamos FC', 'Power Dynamos', 'Kitwe', 'Arthur Davies Stadium', 10000, '#FACC15', '#111827', 78, streamA),
      club('zpl_nkana', 'Nkana FC', 'Nkana', 'Kitwe', 'Nkana Stadium', 20000, '#B91C1C', '#FFFFFF', 76, streamA),
      club('zpl_fc_muza', 'FC MUZA', 'MUZA', 'Mazabuka', 'Nakambala Stadium', 5000, '#15803D', '#FFFFFF', 68, streamA),
      club('zpl_kansanshi_dynamos', 'Kansanshi Dynamos FC', 'Kansanshi', 'Solwezi', 'Kansanshi Stadium', 10000, '#1D4ED8', '#FFFFFF', 67, streamA),
      club('zpl_konkola_blades', 'Konkola Blades FC', 'Konkola', 'Chililabombwe', 'Konkola Stadium', 25000, '#15803D', '#FACC15', 66, streamA),
      club('zpl_makeni_all_stars', 'Makeni All Stars', 'Makeni Stars', 'Lusaka', 'Home Ground', 15000, '#7C3AED', '#FFFFFF', 61, streamA),
      club('zpl_trident', 'Trident FC', 'Trident', 'Kalumbila', 'Home Ground', 15000, '#0F766E', '#FFFFFF', 63, streamA),
      club('zpl_napsa_stars', 'NAPSA Stars FC', 'NAPSA Stars', 'Lusaka', 'Woodlands Stadium', 10000, '#1D4ED8', '#FACC15', 68, streamA),
      club('zpl_zanaco', 'ZANACO FC', 'ZANACO', 'Lusaka', 'Sunset Stadium', 10000, '#B91C1C', '#FACC15', 73, streamA),
      club('zpl_nchanga_rangers', 'Nchanga Rangers FC', 'Nchanga', 'Chingola', 'Nchanga Stadium', 20000, '#B91C1C', '#FFFFFF', 69, streamA),
    ],
  },
  {
    id: streamB, name: 'MTN Super League — Stream B', shortName: 'ZPL B',
    country: 'Zambia', tier: 1, prizePool: 4_000_000, fixtures: [],
    clubs: [
      club('zpl_zesco_united', 'ZESCO United FC', 'ZESCO United', 'Ndola', 'Levy Mwanawasa Stadium', 49800, '#1D4ED8', '#FFFFFF', 79, streamB),
      club('zpl_kabwe_warriors', 'Kabwe Warriors FC', 'Kabwe Warriors', 'Kabwe', 'Godfrey Chitalu Stadium', 15000, '#15803D', '#FFFFFF', 71, streamB),
      club('zpl_red_arrows', 'Red Arrows FC', 'Red Arrows', 'Lusaka', 'Nkoloma Stadium', 5000, '#B91C1C', '#FFFFFF', 78, streamB),
      club('zpl_roan_united', 'Roan United FC', 'Roan United', 'Luanshya', 'Home Ground', 15000, '#15803D', '#FACC15', 60, streamB),
      club('zpl_nkwazi', 'Nkwazi FC', 'Nkwazi', 'Lusaka', 'Edwin Imboela Stadium', 6000, '#1D4ED8', '#FFFFFF', 65, streamB),
      club('zpl_mutondo_stars', 'Mutondo Stars FC', 'Mutondo Stars', 'Kitwe', 'Levy Mwanawasa Stadium', 49800, '#7C3AED', '#FFFFFF', 64, streamB),
      club('zpl_chirundu_united', 'Chirundu United', 'Chirundu', 'Chirundu', 'Home Ground', 15000, '#0F766E', '#FFFFFF', 59, streamB),
      club('zpl_green_eagles', 'Green Eagles FC', 'Green Eagles', 'Choma', 'Choma Independence Stadium', 5000, '#15803D', '#FFFFFF', 72, streamB),
      club('zpl_green_buffaloes', 'Green Buffaloes FC', 'Green Buffaloes', 'Lusaka', 'Woodlands Stadium', 10000, '#15803D', '#FACC15', 70, streamB),
      club('zpl_mufulira_wanderers', 'Mufulira Wanderers FC', 'Mufulira', 'Mufulira', 'Shinde Stadium', 5000, '#111827', '#FFFFFF', 72, streamB),
    ],
  },
];
