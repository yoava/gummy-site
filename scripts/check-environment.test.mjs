import assert from 'node:assert/strict';
import { test } from 'node:test';
import { environmentProblems } from './check-environment.mjs';

const OWNER = 7;
const reviewer = { type: 'User', reviewer: { id: OWNER } };
const reviewed = (reviewers, more = {}) => ({ ...env, protection_rules: [{ type: 'required_reviewers', prevent_self_review: false, reviewers, ...more }] });
const env = {
  can_admins_bypass: false,
  protection_rules: [{ type: 'required_reviewers', prevent_self_review: false, reviewers: [reviewer] }, { type: 'branch_policy' }],
  deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
};
const main = { branch_policies: [{ name: 'main', type: 'branch' }] };

test('environmentProblems passes the ADR-002 rules', () => assert.deepEqual(environmentProblems(env, main, OWNER), []));

test('environmentProblems refuses an environment GitHub created by itself, and each missing rule', () => {
  assert.equal(environmentProblems({ can_admins_bypass: true, protection_rules: [], deployment_branch_policy: null }, { branch_policies: [] }, OWNER).length, 4);
  assert.match(environmentProblems(reviewed([]), main, OWNER).join(), /reviewer/);
  assert.match(environmentProblems({ ...env, can_admins_bypass: true }, main, OWNER).join(), /bypass/);
  assert.match(environmentProblems(env, { branch_policies: [...main.branch_policies, { name: 'x/*', type: 'branch' }] }, OWNER).join(), /not only main/);
  assert.match(environmentProblems(env, { branch_policies: [{ name: 'main', type: 'tag' }] }, OWNER).join(), /tag main/);
  assert.match(environmentProblems(env, { branch_policies: [{ name: 'main' }] }, OWNER).join(), /untyped main/);
});

test('environmentProblems tells a missing setting from a wrong one, and passes neither', () => {
  const { can_admins_bypass: _, ...silent } = env;
  assert.deepEqual(environmentProblems(silent, main, OWNER), ["GitHub's answer has no can_admins_bypass, so the rules cannot be confirmed"]);
  assert.match(environmentProblems(reviewed([reviewer], { prevent_self_review: undefined }), main, OWNER).join(), /no prevent_self_review/);
  assert.match(environmentProblems({ ...env, deployment_branch_policy: { custom_branch_policies: true } }, main, OWNER).join(), /no custom branch policy/);
});

test('environmentProblems takes the owner as the only reviewer, able to approve their own run', () => {
  const team = { type: 'Team', reviewer: { id: OWNER } };
  const other = { type: 'User', reviewer: { id: 8 } };
  for (const list of [[other], [team], [reviewer, other]]) assert.match(environmentProblems(reviewed(list), main, OWNER).join(), /not the one required reviewer/);
  assert.match(environmentProblems(reviewed([reviewer], { prevent_self_review: true }), main, OWNER).join(), /cannot approve/);
  assert.match(environmentProblems(env, main, NaN).join(), /not the one required reviewer/);
});
