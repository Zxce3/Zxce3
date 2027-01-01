// Fetch live inputs. Each call fails soft so the room still draws.
const UA = { 'User-Agent': 'zxce3-room' };

export async function getWeather() {
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=-7.8&longitude=110.36&current=temperature_2m,weather_code,is_day', { headers: UA });
    const c = (await r.json()).current;
    return { temp: c.temperature_2m, code: c.weather_code, isDay: !!c.is_day };
  } catch { return null; }
}

// One log entry, or null for events not worth a line.
function entry(e) {
  const p = e.payload || {};
  const own = e.repo.name.split('/')[1];
  const of = (repo, text, extra) => ({ at: e.created_at, repo, text, ...extra });
  switch (e.type) {
    case 'PushEvent': return of(own, 'pushed', { push: true, full: e.repo.name, head: p.head });
    case 'PullRequestEvent': return of(own, `${p.action} pull request #${p.number}`);
    case 'IssuesEvent': return of(own, `${p.action} issue #${p.issue?.number}`);
    case 'ReleaseEvent': return of(own, `released ${p.release?.tag_name || ''}`);
    case 'PublicEvent': return of(own, 'went open source');
    case 'ForkEvent': return of(own, 'forked it');
    case 'WatchEvent': return of(own, `starred, by ${e.repo.name.split('/')[0]}`, { star: true });
    case 'CreateEvent': return p.ref_type === 'branch' && p.ref !== p.master_branch ? of(own, `new branch ${p.ref}`) : p.ref_type === 'tag' ? of(own, `tagged ${p.ref}`) : of(own, 'started a new repo');
    default: return null;
  }
}

// Private work, as daily counts only. The query never asks for repo names, so none can leak into the SVG.
// A token that can read private repos sees them as isPrivate; one that can't gets GitHub's anonymous
// restricted count instead (needs "Include private contributions on my profile" switched on).
export async function getPrivate(user = 'Zxce3', token, now = new Date(), days = 7, max = 4) {
  if (!token) return [];
  const date = (i) => new Date(now - i * 864e5).toISOString().slice(0, 10);
  const day = (_, i) => `d${i}: contributionsCollection(from: "${date(i)}T00:00:00Z", to: "${date(i)}T23:59:59Z") { restrictedContributionsCount commitContributionsByRepository(maxRepositories: 100) { repository { isPrivate } contributions(first: 10) { nodes { commitCount } } } }`;
  try {
    const r = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { ...UA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: `query($u: String!) { user(login: $u) { ${Array.from({ length: days }, day).join(' ')} } }`, variables: { u: user } }),
    });
    const u = (await r.json()).data.user;
    return Array.from({ length: days }, (_, i) => {
      const c = u[`d${i}`];
      const commits = c.commitContributionsByRepository.filter((x) => x.repository.isPrivate).flatMap((x) => x.contributions.nodes).reduce((n, x) => n + x.commitCount, 0);
      const n = commits + c.restrictedContributionsCount;
      const noun = c.restrictedContributionsCount ? 'contribution' : 'commit';
      return n && { private: true, at: new Date(now - i * 864e5).toISOString(), age: i ? `${i}d` : '<1d', repo: 'private', text: `+${n} ${noun}${n > 1 ? 's' : ''}` };
    }).filter(Boolean).slice(0, max);
  } catch { return []; }
}

/** Public and private activity in one timeline. */
export async function getLog(user = 'Zxce3', token) {
  const [open, hidden] = await Promise.all([getPublic(user, token), getPrivate(user, token)]);
  return [...open, ...hidden].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
}

// Newest first. Push events carry no commit data, so each one's message is looked up by its head sha.
async function getPublic(user = 'Zxce3', token, max = 8) {
  const headers = { ...UA, Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const get = async (path) => {
    const r = await fetch(`https://api.github.com/${path}`, { headers });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  };
  try {
    const events = await get(`users/${user}/events/public?per_page=60`);
    const log = [];
    for (const e of events.map(entry).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at))) {
      // Several pushes to one repo in a row read as one entry.
      const last = log[log.length - 1];
      if (e.push && last?.push && last.repo === e.repo) continue;
      if (e.star && log.filter((x) => x.star).length === 2) continue; // stars shouldn't drown out the work
      log.push(e);
      if (log.length === max) break;
    }
    return await Promise.all(log.map(async (e) => {
      if (!e.push) return e;
      try {
        const c = await get(`repos/${e.full}/commits/${e.head}`);
        // Syncing a fork pushes other people's commits; don't quote those as your own.
        return c.author?.login === user ? { ...e, text: c.commit.message.split('\n')[0] } : e;
      } catch { return e; }
    }));
  } catch { return []; }
}
