import { setTimeout as delay } from 'node:timers/promises';

const leetcode = 'HkrAmarSingh';
const codechef = 'hkramar73';
const codeforces = 'hkramarsingh';
const github = 'HKRAmarSingh19';
const githubApi = `https://api.github.com/users/${github}`;

async function request(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7000), ...options });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export async function json(url, options) {
  return (await request(url, options)).json();
}

// Share in-flight reads and retain the last good result independently per feed.
export function cached(name, read, ttl = 55_000) {
  let value;
  let pending;
  let expires = 0;
  return () => {
    if (pending) return pending;
    if (Date.now() < expires) return value;
    pending = read().then((result) => {
      value = result;
      expires = Date.now() + ttl;
      return value;
    }).catch((error) => {
      console.warn(`[coding stats] ${name}: ${error.message}`);
      expires = Date.now() + 30_000;
      return value;
    }).finally(() => {
      pending = null;
    });
    return pending;
  };
}

const leetcodeQuery = `
  query Stats($username: String!) {
    matchedUser(username: $username) {
      submitStatsGlobal { acSubmissionNum { difficulty count } }
      userCalendar { streak totalActiveDays submissionCalendar }
    }
    userContestRanking(username: $username) { rating }
    userContestRankingHistory(username: $username) {
      attended rating ranking contest { title startTime }
    }
  }
`;

async function leetcodeData(query, variables = {}) {
  const { data } = await json('https://leetcode.com/graphql/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com/' },
    body: JSON.stringify({ query, variables: { username: leetcode, ...variables } }),
  });
  return data;
}

function submissionDays(calendar) {
  return Object.entries(JSON.parse(calendar))
    .map(([time, count]) => ({ day: Number(time) * 1000, count }));
}

const getLeetcode = cached('LeetCode', async () => {
  const data = await leetcodeData(leetcodeQuery);
  const { submitStatsGlobal, userCalendar } = data.matchedUser;
  const total = {};
  for (const { difficulty, count } of submitStatsGlobal.acSubmissionNum) {
    total[difficulty === 'All' ? 'total' : difficulty.toLowerCase()] = count;
  }
  if (total.total == null) throw new Error('Missing solved count');
  const contests = data.userContestRankingHistory.filter((c) => c.attended).map((c) => ({
    name: c.contest.title,
    date: c.contest.startTime * 1000,
    rating: Math.round(c.rating),
    rank: c.ranking,
  })).sort((a, b) => b.date - a.date);
  return {
    platform: 'leetcode', handle: leetcode, total, contests,
    rating: data.userContestRanking ? Math.round(data.userContestRanking.rating) : null,
    maxRating: contests.length ? Math.max(...contests.map((c) => c.rating)) : null,
    activity: {
      maxStreak: userCalendar.streak,
      totalActiveDays: userCalendar.totalActiveDays,
      days: submissionDays(userCalendar.submissionCalendar),
    },
  };
});

const getCodechef = cached('CodeChef', async () => {
  const html = await (await request(`https://www.codechef.com/users/${codechef}`)).text();
  const solved = html.match(/Total Problems Solved:\s*([\d,]+)/i);
  const rating = html.match(/class="rating-number">\s*(\d+)/);
  if (!solved || !rating) throw new Error('Missing profile stats');

  // The public profile embeds the chart data as JSON arrays.
  const ratings = JSON.parse(html.match(/var all_rating\s*=\s*(\[.*?\])\s*;/s)?.[1]);
  const calendar = JSON.parse(html.match(/var userDailySubmissionsStats\s*=\s*(\[.*?\])\s*;/s)?.[1]);
  const days = calendar.map(({ date, value }) => {
    const [year, month, day] = date.split('-').map(Number);
    return { day: Date.UTC(year, month - 1, day), count: Number(value) };
  });
  return {
    platform: 'codechef', handle: codechef,
    total: { total: Number(solved[1].replaceAll(',', '')) },
    rating: Number(rating[1]),
    maxRating: Number(html.match(/Highest Rating\s+(\d+)/)?.[1] ?? rating[1]),
    stars: html.match(/class="rating-star">([\s\S]*?)<\/div>/)?.[1].match(/<span/g)?.length,
    activity: { days, totalActiveDays: days.filter((d) => d.count > 0).length },
    contests: ratings.map((c) => ({
      name: c.name, rating: Number(c.rating), rank: Number(c.rank),
      date: Date.UTC(c.getyear, c.getmonth - 1, c.getday),
    })).reverse(),
  };
});

// Space out all Codeforces requests, even when individual caches expire separately.
let nextCodeforcesRequest = 0;
async function codeforcesApi(method) {
  const now = Date.now();
  const start = Math.max(now, nextCodeforcesRequest);
  nextCodeforcesRequest = start + 2100;
  if (start > now) await delay(start - now);
  const param = method === 'info' ? 'handles' : 'handle';
  const response = await json(`https://codeforces.com/api/user.${method}?${param}=${codeforces}`);
  if (response.status !== 'OK') throw new Error(response.comment);
  return response.result;
}

const getSubmissions = cached('Codeforces submissions', async () => {
  const submissions = await codeforcesApi('status');
  const solved = new Set();
  const activity = new Map();
  for (const { problem, creationTimeSeconds, verdict } of submissions) {
    if (verdict === 'OK') solved.add(`${problem.contestId}-${problem.index}`);
    const day = Math.floor(creationTimeSeconds / 86400) * 86400000;
    activity.set(day, (activity.get(day) || 0) + 1);
  }
  return {
    total: { total: solved.size },
    activity: {
      totalActiveDays: activity.size,
      days: Array.from(activity, ([day, count]) => ({ day, count })).reverse(),
    },
  };
});

const getRatings = cached('Codeforces ratings', async () => {
  const history = await codeforcesApi('rating');
  const contests = history.map((c) => ({
    name: c.contestName, rating: c.newRating, rank: c.rank,
    date: c.ratingUpdateTimeSeconds * 1000,
  })).reverse();
  return {
    contests, rating: contests[0]?.rating ?? null,
    maxRating: contests.length ? Math.max(...contests.map((c) => c.rating)) : null,
  };
});

const getCodeforcesProfile = cached('Codeforces profile', async () => {
  const [user] = await codeforcesApi('info');
  return { rank: user.rank, photo: user.titlePhoto };
}, 300_000);

async function githubCalendar(year) {
  const range = year ? `?from=${year}-01-01&to=${year}-12-31` : '';
  const html = await (await request(`https://github.com/users/${github}/contributions${range}`, {
    headers: { 'Accept-Language': 'en' },
  })).text();
  const dates = new Map();
  for (const [, date, id] of html.matchAll(/data-date="([\d-]+)"[^>]* id="([^"]+)"/g)) {
    dates.set(id, Date.parse(date));
  }
  const activity = {};
  for (const [, id, count] of html.matchAll(/<tool-tip[^>]* for="([^"]+)"[^>]*>(No|[\d,]+) contributions? on/g)) {
    if (dates.has(id)) activity[dates.get(id)] = count === 'No' ? 0 : Number(count.replaceAll(',', ''));
  }
  const counts = Object.values(activity);
  if (counts.length < 365 || counts.length !== dates.size) throw new Error('Incomplete calendar');
  if (year && !(Date.UTC(year, 0, 1) in activity && Date.UTC(year, 11, 31) in activity)) {
    throw new Error('Unexpected calendar range');
  }
  return activity;
}

const getContributions = cached('GitHub contributions', async () => {
  const activity = await githubCalendar();
  const counts = Object.values(activity);
  return {
    activity,
    totalContributions: counts.reduce((sum, count) => sum + count, 0),
    activeDays: counts.filter(Boolean).length,
  };
});

// CodeChef and Codeforces already include historical submissions in the live feeds.
// GitHub and LeetCode require a separate request for each completed year.
const pastCalendars = new Map();
export function pastActivity(year) {
  if (!pastCalendars.has(year)) {
    pastCalendars.set(year, cached(`Activity ${year}`, async () => {
      const [activity, data] = await Promise.all([
        githubCalendar(year),
        leetcodeData(`query Calendar($username: String!, $year: Int!) {
          matchedUser(username: $username) {
            userCalendar(year: $year) { submissionCalendar }
          }
        }`, { year }),
      ]);
      return { github: activity, leetcode: submissionDays(data.matchedUser.userCalendar.submissionCalendar) };
    }, 24 * 60 * 60_000));
  }
  return pastCalendars.get(year)();
}

// Space out REST calls to stay within GitHub's anonymous request budget.
const getGithubUser = cached('GitHub profile', async () => {
  const user = await json(githubApi);
  return { handle: user.login, avatar: user.avatar_url, repos: user.public_repos, followers: user.followers };
}, 180_000);

const getStars = cached('GitHub stars', async () => {
  let stars = 0;
  let page = 1;
  while (true) {
    const repos = await json(`${githubApi}/repos?per_page=100&page=${page}`);
    for (const repo of repos) stars += repo.stargazers_count;
    if (repos.length < 100) return { stars };
    page++;
  }
}, 300_000);

const getCommits = cached('GitHub commits', async () => {
  const result = await json(`https://api.github.com/search/commits?q=author:${github}&per_page=1`);
  if (result.incomplete_results) throw new Error('Incomplete commit count');
  return { commits: result.total_count };
}, 180_000);

export async function liveStats() {
  const [lc, cc, submissions, ratings, profile, user, contributions, commits, stars] = await Promise.all([
    getLeetcode(), getCodechef(), getSubmissions(), getRatings(), getCodeforcesProfile(),
    getGithubUser(), getContributions(), getCommits(), getStars(),
  ]);
  const cf = (submissions || ratings) && {
    platform: 'codeforces', handle: codeforces, ...profile, ...submissions, ...ratings,
  };
  return {
    platforms: [lc, cf, cc].filter(Boolean),
    github: user || contributions || commits || stars
      ? { handle: github, ...user, ...contributions, ...commits, ...stars }
      : null,
  };
}
