import { cached, json, liveStats, pastActivity } from '../services/codingStats.js';

// The earliest linked profile is the owner's GitHub account, created June 2022.
const firstYear = 2022;

export const getPastActivity = async (req, res, next) => {
  const year = Number(req.params.year);
  if (!Number.isInteger(year) || year < firstYear || year >= new Date().getUTCFullYear()) {
    return res.status(400).json({ success: false, message: 'Choose a completed activity year.' });
  }
  try {
    const data = await pastActivity(year);
    if (!data) return res.status(503).json({ success: false, message: 'Activity temporarily unavailable.' });
    return res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const CODOLIO_URL = 'https://api.codolio.com/profile?userKey=hkramar73';
const CODOLIO_GITHUB_URL = 'https://api.codolio.com/github/profile?userKey=hkramar73';

/**
 * Reduce Codolio's nested profile into the flat shape the homepage renders.
 * Per platform: identity, rating, solved-by-difficulty, topic distribution,
 * submission-activity (day ms → count), recent contests and badges.
 */
const pick = (d) => ({
  profileViews: d?.profileViews ?? 0,
  platforms: (d?.platformProfiles?.platformProfiles || []).map((p) => {
    const us = p?.userStats || {};
    const tq = p?.totalQuestionStats || {};
    const activity = p?.dailyActivityStatsResponse || {};
    return {
      platform: p.platform,
      handle: us.handle ?? null,
      rating: us.currentRating ?? null,
      maxRating: us.maxRating ?? null,
      rank: us.rank ?? null,
      stars: us.stars ?? null,
      photo: us.titlePhoto ?? null,
      total: {
        total: tq.totalQuestionCounts ?? 0,
        easy: tq.easyQuestionCounts ?? 0,
        medium: tq.mediumQuestionCounts ?? 0,
        hard: tq.hardQuestionCounts ?? 0,
        basic: tq.basicQuestionCounts ?? 0,
        school: tq.schoolQuestionCounts ?? 0,
      },
      topics: p?.topicAnalysisStats?.topicWiseDistribution || {},
      activity: {
        days: Object.entries(activity.submissionCalendar || {})
          .map(([t, c]) => ({ day: Number(t) * 1000, count: c }))
          .sort((a, b) => a.day - b.day),
        maxStreak: activity.maxStreak ?? 0,
        totalActiveDays: activity.totalActiveDays ?? 0,
      },
      contests: (p?.contestActivityStats?.contestActivityList || []).map((c) => ({
        name: c.contestName ?? '',
        rating: c.rating ?? null,
        date: c.contestDate != null ? c.contestDate * 1000 : null,
        rank: c.rank ?? null,
      })),
      badges: (p?.badgeStats?.badgeList || []).map((b) => ({
        name: b.displayName ?? b.name ?? '',
        icon: b.icon ?? null,
      })),
    };
  }),
});

const pickGithub = (gh) => {
  const dev = gh?.developmentActivity || {};
  return {
    handle: gh?.githubProfile ?? 'HKRAmarSingh19',
    avatar: null,
    repos: gh?.totalRepos ?? null,
    followers: null,
    stars: gh?.stars ?? 0,
    issues: gh?.issues ?? 0,
    commits: gh?.commitCounts ?? 0,
    pushRequests: gh?.pushRequestsCount ?? 0,
    totalContributions: gh?.totalContributions ?? 0,
    activeDays: gh?.totalActiveDays ?? 0,
    languages: Object.entries(gh?.languageDistributions || {}).map(([name, bytes]) => ({
      name,
      bytes,
    })),
    activity: Object.fromEntries(
      Object.entries(dev).map(([t, c]) => [Number(t) * 1000, c])
    ),
  };
};

// Codolio supplies awards, topic breakdowns and a fallback on cold starts.
const getProfile = cached('Codolio', async () => {
  const { data } = await json(CODOLIO_URL);
  if (!data?.platformProfiles?.platformProfiles?.length) throw new Error('Missing profile');
  return pick(data);
}, 15 * 60_000);

const getGithub = cached('Codolio GitHub', async () => {
  const { data } = await json(CODOLIO_GITHUB_URL);
  if (!data?.githubProfile) throw new Error('Missing profile');
  return pickGithub(data);
}, 15 * 60_000);

export const getCodolioStats = async (req, res, next) => {
  try {
    const [live, profile, github] = await Promise.all([liveStats(), getProfile(), getGithub()]);
    const platforms = new Map(profile?.platforms.map((p) => [p.platform, p]));
    for (const current of live.platforms) {
      const fallback = platforms.get(current.platform);
      platforms.set(current.platform, {
        ...fallback,
        ...current,
        total: { ...fallback?.total, ...current.total },
        activity: { ...fallback?.activity, ...current.activity },
      });
    }
    res.set('Cache-Control', 'no-store');
    if (!platforms.size && !github && !live.github) {
      return res.status(503).json({ success: false, message: 'Coding stats temporarily unavailable.' });
    }
    res.json({
      success: true,
      data: {
        firstYear,
        profileViews: profile?.profileViews ?? 0,
        platforms: [...platforms.values()],
        github: github || live.github ? { ...github, ...live.github } : null,
      },
    });
  } catch (error) {
    next(error);
  }
};
