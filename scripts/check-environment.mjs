// Before a deploy run builds anything: the `production` environment exists with its rules, and no Cloudflare secret
// is stored for the whole repository, where any branch could use it (ADR-002). A job that names a missing
// environment makes GitHub create it without rules, so this runs first. Anyone can read these rules of a public repo.
// Env: GITHUB_REPOSITORY, GITHUB_REPOSITORY_OWNER_ID, GITHUB_TOKEN (optional), REPO_SECRETS ('true' when the repository has one).

// A setting GitHub leaves out is not a safe one: say so, since changing the setting would not help.
const unsaid = (field) => `GitHub's answer has no ${field}, so the rules cannot be confirmed`;

// One reviewer's approval is enough for GitHub, so any second reviewer could approve alone. The owner also starts
// the runs: with self-review prevented, nobody could approve them.
export function environmentProblems(env, policies, ownerId) {
  const review = (env.protection_rules ?? []).find((r) => r.type === 'required_reviewers');
  const reviewers = review?.reviewers ?? [];
  const ownerOnly = Number.isInteger(ownerId) && reviewers.length === 1 && reviewers[0].type === 'User' && reviewers[0].reviewer?.id === ownerId;
  const names = (policies.branch_policies ?? []).map((p) => `${p.type ?? 'untyped'} ${p.name}`);
  return [
    !ownerOnly && 'the owner is not the one required reviewer',
    review && review.prevent_self_review !== false && (review.prevent_self_review ? 'the owner cannot approve a run they started' : unsaid('prevent_self_review')),
    env.can_admins_bypass !== false && (env.can_admins_bypass ? 'administrators can bypass the rules' : unsaid('can_admins_bypass')),
    !(env.deployment_branch_policy?.custom_branch_policies === true && env.deployment_branch_policy.protected_branches === false) && 'no custom branch policy',
    names.join() !== 'branch main' && `the branch policy lists "${names.join(', ')}", not only main`,
  ].filter(Boolean);
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER_ID: ownerId, GITHUB_TOKEN: token, REPO_SECRETS } = process.env;
  const base = `https://api.github.com/repos/${repo}/environments/production`;
  const read = async (url) => {
    const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
    return r.json();
  };
  let problems;
  try {
    problems = environmentProblems(await read(base), await read(`${base}/deployment-branch-policies`), Number(ownerId));
  } catch (e) {
    problems = [`cannot read the production environment: ${e.message}`];
  }
  if (REPO_SECRETS !== 'false') problems.push('the repository itself has a Cloudflare secret, or REPO_SECRETS is not set');
  for (const p of problems) console.error(`environment: ${p}`);
  if (problems.length) process.exitCode = 1;
  else console.log('environment: production needs approval by the owner and takes only main');
}
