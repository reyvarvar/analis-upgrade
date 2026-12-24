import type { MatchData } from '@/types/match';
import { requestData } from './provider';

const BASE = 'https://api.football-data.org/v4';
export const leagues = ['SA', 'PL', 'PD', 'BL1', 'FL1', 'CL', 'PPL'];
function read<T>(path: string, ttl = 1800) {
  const key = process.env.FOOTBALL_DATA_KEY;
  return key
    ? requestData<T>('football', path, ttl, BASE + path, {
        'X-Auth-Token': key,
      })
    : null;
}

export async function getMatches(code: string) {
  if (code !== 'ALL' && !leagues.includes(code)) return null;
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const path =
    code === 'ALL'
      ? '/matches?dateFrom=' + day(0) + '&dateTo=' + day(7)
      : '/competitions/' + code + '/matches';
  const data = await read<{ matches: MatchData[] }>(path);
  if (!Array.isArray(data?.matches)) return null;
  return {
    matches: data.matches
      .filter(
        (m) =>
          m?.homeTeam?.id &&
          m?.awayTeam?.id &&
          Number.isFinite(Date.parse(m.utcDate)) &&
          (code === 'ALL'
            ? leagues.includes(m.competition?.code ?? '')
            : !m.competition?.code || m.competition.code === code),
      )
      .map((m) =>
        code === 'ALL' ? m : { ...m, competition: { ...m.competition, code } },
      ),
  };
}
export function upcoming(m: MatchData) {
  return (
    ['SCHEDULED', 'TIMED'].includes(m.status) &&
    Date.parse(m.utcDate) > Date.now()
  );
}
export async function getMatchById(id: number) {
  return Number.isSafeInteger(id) && id > 0
    ? read<MatchData>('/matches/' + id)
    : null;
}

export async function getPreviousSeason(code: string, year: number) {
  if (!leagues.includes(code) || !Number.isInteger(year)) return [];
  const response = await read<{matches: MatchData[]}>(
    '/competitions/' + code + '/matches?season=' + (year - 1), 86400,
  );
  if (!Array.isArray(response?.matches)) return [];
  return response.matches.filter(m => m?.homeTeam?.id && m.awayTeam?.id &&
    (!m.competition?.code || m.competition.code === code) &&
    m.utcDate >= (year - 1) + '-07-01' && m.utcDate < year + '-07-01');
}
