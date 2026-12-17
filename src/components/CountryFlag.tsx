interface CountryFlagProps {
  country: string;
  size?: number;
  className?: string;
}

const ISO_CODES: Record<string, string> = {
  England: 'ENG',
  Spain: 'ESP',
  Germany: 'GER',
  Italy: 'ITA',
  France: 'FRA',
  Portugal: 'POR',
  Brazil: 'BRA',
  Argentina: 'ARG',
  Netherlands: 'NED',
  Nigeria: 'NGA',
  Ghana: 'GHA',
  Japan: 'JPN',
  USA: 'USA',
  'South Africa': 'RSA',
  Zambia: 'ZAM',
  Morocco: 'MAR',
  Croatia: 'CRO',
  Sweden: 'SWE',
  Scotland: 'SCO',
  Wales: 'WAL',
  Ireland: 'IRL',
  Belgium: 'BEL',
  Colombia: 'COL',
  Uruguay: 'URU',
  Senegal: 'SEN',
  Cameroon: 'CMR',
  'Ivory Coast': 'CIV',
  Egypt: 'EGY',
  'South Korea': 'KOR',
  Australia: 'AUS',
  Mexico: 'MEX',
  Canada: 'CAN',
  Denmark: 'DEN',
  Norway: 'NOR',
  Poland: 'POL',
  Switzerland: 'SUI',
  Austria: 'AUT',
  Turkey: 'TUR',
  Serbia: 'SRB',
  Ukraine: 'UKR',
  Greece: 'GRE',
  Chile: 'CHI',
  Ecuador: 'ECU',
  Algeria: 'ALG',
  Tunisia: 'TUN',
  Mali: 'MLI',
  'New Zealand': 'NZL',
};

function renderFlagBody(country: string) {
  switch (country) {
    case 'England':
      return (
        <>
          <rect width="24" height="16" fill="#F4F5F7" />
          <rect x="10.2" width="3.6" height="16" fill="#C8102E" />
          <rect y="6.2" width="24" height="3.6" fill="#C8102E" />
        </>
      );
    case 'Scotland':
      return (
        <>
          <rect width="24" height="16" fill="#005EB8" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#F4F5F7" strokeWidth="3.2" />
        </>
      );
    case 'Wales':
      return (
        <>
          <rect width="24" height="8" fill="#F4F5F7" />
          <rect y="8" width="24" height="8" fill="#007A3D" />
          <polygon points="7,12 12,4.5 17,12 12,10.2" fill="#C8102E" />
        </>
      );
    case 'Ireland':
      return (
        <>
          <rect width="8" height="16" fill="#169B62" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#FF883E" />
        </>
      );
    case 'Spain':
      return (
        <>
          <rect width="24" height="16" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
          <rect x="5" y="6" width="2.8" height="4" fill="#AA151B" opacity="0.85" />
        </>
      );
    case 'Germany':
      return (
        <>
          <rect width="24" height="5.35" fill="#141414" />
          <rect y="5.35" width="24" height="5.35" fill="#DD0000" />
          <rect y="10.7" width="24" height="5.3" fill="#FFCE00" />
        </>
      );
    case 'Italy':
      return (
        <>
          <rect width="8" height="16" fill="#008C45" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#CD212A" />
        </>
      );
    case 'France':
      return (
        <>
          <rect width="8" height="16" fill="#002395" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#ED2939" />
        </>
      );
    case 'Portugal':
      return (
        <>
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#C8102E" />
          <circle cx="9.5" cy="8" r="2.8" fill="#FFCC00" />
          <circle cx="9.5" cy="8" r="1.5" fill="#C8102E" />
        </>
      );
    case 'Brazil':
      return (
        <>
          <rect width="24" height="16" fill="#009B3A" />
          <polygon points="12,2 21.5,8 12,14 2.5,8" fill="#FEDF00" />
          <circle cx="12" cy="8" r="3.1" fill="#002776" />
          <path d="M9.1 7.6C11 6.7 13.2 7.1 14.9 8.6" stroke="#FFFFFF" strokeWidth="0.9" fill="none" />
        </>
      );
    case 'Argentina':
      return (
        <>
          <rect width="24" height="5.35" fill="#74ACDF" />
          <rect y="5.35" width="24" height="5.35" fill="#F4F5F7" />
          <rect y="10.7" width="24" height="5.3" fill="#74ACDF" />
          <circle cx="12" cy="8" r="1.7" fill="#F6B40E" />
        </>
      );
    case 'Netherlands':
      return (
        <>
          <rect width="24" height="5.35" fill="#AE1C28" />
          <rect y="5.35" width="24" height="5.35" fill="#F4F5F7" />
          <rect y="10.7" width="24" height="5.3" fill="#21468B" />
        </>
      );
    case 'Belgium':
      return (
        <>
          <rect width="8" height="16" fill="#141414" />
          <rect x="8" width="8" height="16" fill="#FDDA24" />
          <rect x="16" width="8" height="16" fill="#EF3340" />
        </>
      );
    case 'Nigeria':
      return (
        <>
          <rect width="8" height="16" fill="#008751" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#008751" />
        </>
      );
    case 'Ghana':
      return (
        <>
          <rect width="24" height="5.35" fill="#CF0921" />
          <rect y="5.35" width="24" height="5.35" fill="#FCD20F" />
          <rect y="10.7" width="24" height="5.3" fill="#006B3D" />
          <polygon points="12,5.9 12.7,7.5 14.4,7.6 13.1,8.7 13.5,10.2 12,9.3 10.5,10.2 10.9,8.7 9.6,7.6 11.3,7.5" fill="#141414" />
        </>
      );
    case 'Senegal':
      return (
        <>
          <rect width="8" height="16" fill="#00853F" />
          <rect x="8" width="8" height="16" fill="#FDEF42" />
          <rect x="16" width="8" height="16" fill="#E31B23" />
          <circle cx="12" cy="8" r="1.8" fill="#00853F" />
        </>
      );
    case 'Cameroon':
      return (
        <>
          <rect width="8" height="16" fill="#007A5E" />
          <rect x="8" width="8" height="16" fill="#CE1126" />
          <rect x="16" width="8" height="16" fill="#FCD116" />
          <circle cx="12" cy="8" r="1.7" fill="#FCD116" />
        </>
      );
    case 'Ivory Coast':
      return (
        <>
          <rect width="8" height="16" fill="#F77F00" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#009E60" />
        </>
      );
    case 'Morocco':
      return (
        <>
          <rect width="24" height="16" fill="#C1272D" />
          <polygon points="12,4.6 13.1,7.5 16.1,7.6 13.7,9.4 14.6,12.2 12,10.5 9.4,12.2 10.3,9.4 7.9,7.6 10.9,7.5" fill="none" stroke="#006233" strokeWidth="1.2" />
        </>
      );
    case 'Egypt':
      return (
        <>
          <rect width="24" height="5.35" fill="#CE1126" />
          <rect y="5.35" width="24" height="5.35" fill="#F4F5F7" />
          <rect y="10.7" width="24" height="5.3" fill="#141414" />
          <rect x="10.8" y="6.2" width="2.4" height="3.6" fill="#C09300" />
        </>
      );
    case 'South Africa':
      return (
        <>
          <rect width="24" height="8" fill="#E03C31" />
          <rect y="8" width="24" height="8" fill="#001489" />
          <path d="M0 0L10.5 8L0 16H3.8L12.5 9.5H24V6.5H12.5L3.8 0H0Z" fill="#007749" stroke="#F4F5F7" strokeWidth="1" />
          <polygon points="0,2.5 7,8 0,13.5" fill="#141414" stroke="#FFB81C" strokeWidth="1" />
        </>
      );
    case 'Zambia':
      return (
        <>
          <rect width="24" height="16" fill="#198A00" />
          <rect x="15" y="6" width="3" height="10" fill="#DE2010" />
          <rect x="18" y="6" width="3" height="10" fill="#141414" />
          <rect x="21" y="6" width="3" height="10" fill="#EF7D00" />
          <rect x="16" y="3" width="7" height="1.8" fill="#EF7D00" />
        </>
      );
    case 'Japan':
      return (
        <>
          <rect width="24" height="16" fill="#F4F5F7" />
          <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
        </>
      );
    case 'South Korea':
      return (
        <>
          <rect width="24" height="16" fill="#F4F5F7" />
          <path d="M12 4A4 4 0 0 1 12 12A2 2 0 0 1 12 8A2 2 0 0 0 12 4Z" fill="#0047A0" />
          <path d="M12 4A4 4 0 0 0 12 12A2 2 0 0 0 12 8A2 2 0 0 1 12 4Z" fill="#CD2E3A" />
        </>
      );
    case 'Australia':
    case 'New Zealand':
      return (
        <>
          <rect width="24" height="16" fill="#012169" />
          <rect width="10" height="7" fill="#012169" />
          <path d="M0 0L10 7M10 0L0 7" stroke="#F4F5F7" strokeWidth="1.3" />
          <path d="M5 0V7M0 3.5H10" stroke="#C8102E" strokeWidth="1.5" />
          <circle cx="17.5" cy="5.5" r="1.2" fill={country === 'New Zealand' ? '#C8102E' : '#F4F5F7'} />
          <circle cx="19.5" cy="10.5" r="1.2" fill={country === 'New Zealand' ? '#C8102E' : '#F4F5F7'} />
          <circle cx="15" cy="11.5" r="1" fill={country === 'New Zealand' ? '#C8102E' : '#F4F5F7'} />
        </>
      );
    case 'USA':
      return (
        <>
          <rect width="24" height="16" fill="#F4F5F7" />
          {[0, 3.2, 6.4, 9.6, 12.8].map((y) => (
            <rect key={y} y={y} width="24" height="1.7" fill="#B22234" />
          ))}
          <rect width="11" height="8.6" fill="#3C3B6E" />
        </>
      );
    case 'Canada':
      return (
        <>
          <rect width="6.5" height="16" fill="#D80621" />
          <rect x="6.5" width="11" height="16" fill="#F4F5F7" />
          <rect x="17.5" width="6.5" height="16" fill="#D80621" />
          <polygon points="12,3.8 14,7.8 16,7.4 13.5,10 14,12.2 12,11 10,12.2 10.5,10 8,7.4 10,7.8" fill="#D80621" />
        </>
      );
    case 'Mexico':
      return (
        <>
          <rect width="8" height="16" fill="#006847" />
          <rect x="8" width="8" height="16" fill="#F4F5F7" />
          <rect x="16" width="8" height="16" fill="#CE1126" />
          <circle cx="12" cy="8" r="1.8" fill="#7A4B22" />
        </>
      );
    case 'Colombia':
    case 'Ecuador':
      return (
        <>
          <rect width="24" height="8" fill="#FCD116" />
          <rect y="8" width="24" height="4" fill="#003893" />
          <rect y="12" width="24" height="4" fill="#CE1126" />
        </>
      );
    case 'Uruguay':
      return (
        <>
          <rect width="24" height="16" fill="#F4F5F7" />
          {[2.6, 6.8, 11, 14.2].map((y) => (
            <rect key={y} y={y} width="24" height="2" fill="#0038A8" />
          ))}
          <rect width="9" height="8.5" fill="#F4F5F7" />
          <circle cx="4.5" cy="4.2" r="2.2" fill="#FCD116" />
        </>
      );
    case 'Chile':
      return (
        <>
          <rect width="24" height="8" fill="#F4F5F7" />
          <rect y="8" width="24" height="8" fill="#D52B1E" />
          <rect width="8.5" height="8" fill="#0039A6" />
          <circle cx="4.2" cy="4" r="1.6" fill="#F4F5F7" />
        </>
      );
    case 'Croatia':
      return (
        <>
          <rect width="24" height="5.35" fill="#FF0000" />
          <rect y="5.35" width="24" height="5.35" fill="#F4F5F7" />
          <rect y="10.7" width="24" height="5.3" fill="#171796" />
          <rect x="9.5" y="5" width="5" height="6" fill="#FF0000" />
          <rect x="11" y="6.5" width="2" height="2" fill="#F4F5F7" />
        </>
      );
    case 'Sweden':
      return (
        <>
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" width="3.2" height="16" fill="#FECC02" />
          <rect y="6.4" width="24" height="3.2" fill="#FECC02" />
        </>
      );
    case 'Denmark':
      return (
        <>
          <rect width="24" height="16" fill="#C60C30" />
          <rect x="7" width="2.8" height="16" fill="#F4F5F7" />
          <rect y="6.6" width="24" height="2.8" fill="#F4F5F7" />
        </>
      );
    case 'Norway':
      return (
        <>
          <rect width="24" height="16" fill="#BA0C2F" />
          <rect x="6.5" width="4.2" height="16" fill="#F4F5F7" />
          <rect y="5.9" width="24" height="4.2" fill="#F4F5F7" />
          <rect x="7.5" width="2.2" height="16" fill="#00205B" />
          <rect y="6.9" width="24" height="2.2" fill="#00205B" />
        </>
      );
    case 'Poland':
      return (
        <>
          <rect width="24" height="8" fill="#F4F5F7" />
          <rect y="8" width="24" height="8" fill="#DC143C" />
        </>
      );
    case 'Switzerland':
      return (
        <>
          <rect width="24" height="16" fill="#D52B1E" />
          <rect x="10.3" y="3.2" width="3.4" height="9.6" fill="#F4F5F7" />
          <rect x="7.2" y="6.3" width="9.6" height="3.4" fill="#F4F5F7" />
        </>
      );
    case 'Austria':
      return (
        <>
          <rect width="24" height="5.35" fill="#ED2939" />
          <rect y="5.35" width="24" height="5.35" fill="#F4F5F7" />
          <rect y="10.7" width="24" height="5.3" fill="#ED2939" />
        </>
      );
    case 'Turkey':
    case 'Tunisia':
      return (
        <>
          <rect width="24" height="16" fill="#E30A17" />
          <circle cx="10.2" cy="8" r="3.8" fill="#F4F5F7" />
          <circle cx="11.3" cy="8" r="3" fill="#E30A17" />
          <circle cx="15" cy="8" r="1.2" fill="#F4F5F7" />
        </>
      );
    case 'Serbia':
      return (
        <>
          <rect width="24" height="5.35" fill="#C6363C" />
          <rect y="5.35" width="24" height="5.35" fill="#0C4076" />
          <rect y="10.7" width="24" height="5.3" fill="#F4F5F7" />
        </>
      );
    case 'Ukraine':
      return (
        <>
          <rect width="24" height="8" fill="#0057B7" />
          <rect y="8" width="24" height="8" fill="#FFD700" />
        </>
      );
    case 'Greece':
      return (
        <>
          <rect width="24" height="16" fill="#0D5EAF" />
          {[2.8, 6.4, 10, 13.6].map((y) => (
            <rect key={y} y={y} width="24" height="1.6" fill="#F4F5F7" />
          ))}
          <rect width="8.5" height="8.5" fill="#0D5EAF" />
          <rect x="3.5" width="1.5" height="8.5" fill="#F4F5F7" />
          <rect y="3.5" width="8.5" height="1.5" fill="#F4F5F7" />
        </>
      );
    case 'Algeria':
      return (
        <>
          <rect width="12" height="16" fill="#006233" />
          <rect x="12" width="12" height="16" fill="#F4F5F7" />
          <circle cx="12" cy="8" r="3" fill="#D21034" />
          <circle cx="13" cy="8" r="2.2" fill="#F4F5F7" />
        </>
      );
    case 'Mali':
      return (
        <>
          <rect width="8" height="16" fill="#14B53A" />
          <rect x="8" width="8" height="16" fill="#FCD116" />
          <rect x="16" width="8" height="16" fill="#CE1126" />
        </>
      );
    default: {
      const code = ISO_CODES[country] ?? country.slice(0, 3).toUpperCase();
      return (
        <>
          <rect width="24" height="16" fill="#1E293B" />
          <rect y="13" width="24" height="3" fill="#10B981" />
          <text
            x="12"
            y="10"
            textAnchor="middle"
            fill="#E2E8F0"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="Barlow Condensed, sans-serif"
          >
            {code}
          </text>
        </>
      );
    }
  }
}

export function CountryFlag({ country, size = 18, className = '' }: CountryFlagProps) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 24 16"
      role="img"
      aria-label={country}
      className={`shrink-0 inline-block border border-white/15 ${className}`}
    >
      <title>{country}</title>
      {renderFlagBody(country)}
      <rect width="24" height="16" fill="rgba(0,0,0,0.06)" />
    </svg>
  );
}
