// Just before a deploy: the tested commit is still the newest on `main`. A run can wait days for approval, and an old
// run can be started again with its old commit; either would put an older site over a newer one (ADR-002).
// Env: GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_TOKEN (optional).

export function newestProblem(tested, newest) {
  if (!/^[0-9a-f]{40}$/.test(tested ?? '') || !/^[0-9a-f]{40}$/.test(newest ?? '')) return 'cannot tell which commit is newest';
  return tested === newest ? null : `main has moved from ${tested.slice(0, 7)} to ${newest.slice(0, 7)}: start a new run`;
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: tested, GITHUB_TOKEN: token } = process.env;
  let problem;
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/main`, {
      headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) },
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    problem = newestProblem(tested, (await r.json()).object?.sha);
  } catch (e) {
    problem = `cannot read main: ${e.message}`;
  }
  if (problem) {
    console.error(`newest: ${problem}`);
    process.exitCode = 1;
  } else console.log('newest: this build is the newest commit on main');
}
