import type { Season } from '../core';

/**
 * Maps simulation time to a calendar/season (§6). simDays starts at April 1
 * (spring setup): a 1-week view shows spring establishment, a 1-year view
 * crosses all four seasons.
 */

const DAYS_IN_YEAR = 365;
const APRIL_1_DAY_OF_YEAR = 90; // 0-indexed approx (Jan=0..31, Feb..59, Mar..89)

// Cumulative first-day-of-month (non-leap), index 0 = January.
const MONTH_STARTS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

const SEASON_BY_MONTH: Season[] = [
  'winter', // Jan
  'winter', // Feb
  'spring', // Mar
  'spring', // Apr
  'spring', // May
  'summer', // Jun
  'summer', // Jul
  'summer', // Aug
  'autumn', // Sep
  'autumn', // Oct
  'autumn', // Nov
  'winter', // Dec
];

const SEASON_ORDER: Season[] = ['spring', 'summer', 'autumn', 'winter'];

export interface ClockResult {
  season: Season;
  nextSeason: Season;
  dayOfYear: number;   // 0–364
  seasonBlend: number; // 0–1 progress into the transition to nextSeason
}

function monthOf(dayOfYear: number): number {
  let m = 0;
  for (let i = 0; i < 12; i++) {
    if (dayOfYear >= MONTH_STARTS[i]!) m = i;
  }
  return m;
}

/** First and last day-of-year (inclusive) of the season containing `month`. */
function seasonSpan(season: Season): { start: number; end: number } {
  // Winter wraps the year; treat it as Dec(334)–Feb(58) by length.
  switch (season) {
    case 'spring':
      return { start: 59, end: 150 };
    case 'summer':
      return { start: 151, end: 242 };
    case 'autumn':
      return { start: 243, end: 333 };
    case 'winter':
    default:
      return { start: 334, end: 334 + 89 }; // wraps past 365
  }
}

export function clock(simDays: number): ClockResult {
  const dayOfYear = ((APRIL_1_DAY_OF_YEAR + Math.floor(simDays)) % DAYS_IN_YEAR + DAYS_IN_YEAR) % DAYS_IN_YEAR;
  const month = monthOf(dayOfYear);
  const season = SEASON_BY_MONTH[month]!;
  const nextSeason = SEASON_ORDER[(SEASON_ORDER.indexOf(season) + 1) % 4]!;

  // Days remaining in the current season → blend ramps over the final 15.
  const span = seasonSpan(season);
  // Normalise wrap for winter.
  let pos = dayOfYear;
  if (season === 'winter' && dayOfYear < 60) pos = dayOfYear + DAYS_IN_YEAR;
  const daysRemaining = span.end - pos;
  const seasonBlend = daysRemaining >= 15 ? 0 : Math.max(0, Math.min(1, (15 - daysRemaining) / 15));

  return { season, nextSeason, dayOfYear, seasonBlend };
}

/** Human label for the season badge. */
export function seasonLabel(season: Season): string {
  return season.charAt(0).toUpperCase() + season.slice(1);
}
