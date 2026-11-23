export type SeasonName = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';

export type SeasonKey = `${SeasonName}_${number}`;

export type AnimeCategory = 'new' | 'new_season' | 'sequel' | 'movie';

export type WeekdayKey =
  | 'saturday'
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'tba';

export type DatePrecision = 'exact' | 'month' | 'year' | 'tba';

export interface AnimeOverride {
  seasonKey: string;
  animeId: number;
  hidden: boolean;
  pinned: boolean;
  arabicTitle?: string;
  arabicSynopsis?: string;
  broadcastOverride?: string;
  updatedAt: string;
}

export interface AnimeItem {
  id: number;
  title: {
    romaji: string;
    english: string | null;
    native: string | null;
  };
  arabicTitle: string | null;
  arabicSynopsis: string | null;
  description: string | null;
  format: string | null;
  category: AnimeCategory;
  genres: string[];
  studios: string[];
  startDate: {
    year: number | null;
    month: number | null;
    day: number | null;
  };
  datePrecision: DatePrecision;
  weekday: WeekdayKey;
  episodes: number | null;
  episodesEstimated: boolean;
  season: SeasonName;
  seasonYear: number;
  status: string | null;
  coverImage: string | null;
  bannerImage: string | null;
  popularity: number;
  nextAiringAt: number | null;
  hidden: boolean;
  pinned: boolean;
  broadcastOverride: string | null;
}

export interface SeasonDataResponse {
  seasonKey: string;
  season: SeasonName;
  year: number;
  items: AnimeItem[];
  fetchedAt: string;
  isLive: boolean;
  totalBeforeOverrides: number;
}

export interface CommunityPickRank {
  rank: number;
  animeId: number;
  count: number;
  percentage: number;
  anime: {
    id: number;
    title: string;
    englishTitle: string;
    coverImage: string | null;
    format: string | null;
    studios: string[];
  } | null;
}

export interface CommunityStats {
  seasonKey: string;
  totalParticipants: number;
  totalSelections: number;
  lastUpdatedAt: string | null;
  topPicks: CommunityPickRank[];
  allRankings: CommunityPickRank[];
}

export interface AdminSettings {
  activeSeason: string;
  nextSeason: string;
  customLogoUrl: string | null;
  updatedAt: string;
}

export interface BootstrapResponse {
  settings: AdminSettings;
  availableSeasons: Array<{
    key: string;
    season: SeasonName;
    year: number;
    labelAr: string;
    labelEn: string;
    fullLabel: string;
  }>;
  communitySummary: CommunityStats;
}
