// PreToolUse process gates (install at .claude/hooks/gate-check.mjs). Kit v3 + v4.
// Forces the gated workflow (D-85, kit v4 decisions) without touching the permission rules:
//  - A worker editing an implementation path (GATES.implementationScopes) on a task branch needs
//    work/<task>/plan.md with an "Approved:" line. Only the lead can write that file (GROUPS).
//  - `gh pr create` on a task branch needs work/<task>/verify.md "Result: PASS",
//    work/<task>/review.md "Verdict: approve", and (v4) an explicit --base release/<name>.
//  - (v4) `gh pr create` for a release branch (release/<name> -> v2) needs
//    work/release-<name>/verify.md "Result: PASS" and work/release-<name>/UAT.md.
// Task id = branch name match (task/F-1-types → F-1); lead branches (task/lead-…) are not gated.
// The head branch is --head/-H when given, else the current branch. Gate files are read from the
// working tree, falling back to the committed copy on the head branch (git show).
// Errors block (fail closed). Credits: gate idea from obra/superpowers + EveryInc compound (MIT).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GATES, toRepoPath } from './policy.mjs';

function block(msg) {
  process.stderr.write(`Blocked by Tantu Kala gates: ${msg}\n`);
  process.exit(2);
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const role = input?.agent_type ?? 'lead';
  const root = String(process.env.CLAUDE_PROJECT_DIR ?? input?.cwd ?? '').replace(/\\/g, '/');
  const tool = input?.tool_name ?? '';
  const filePath = String(input?.tool_input?.file_path ?? input?.tool_input?.notebook_path ?? '').replace(/\\/g, '/');
  const isEdit = /^(Edit|Write|NotebookEdit)$/.test(tool);
  const cmd = String(input?.tool_input?.command ?? '');
  const isPr = /\bgh\s+pr\s+create\b/.test(cmd);
  const rel = isEdit ? (toRepoPath(filePath, root) ?? '') : '';
  const scoped = isEdit && role !== 'lead' && GATES.implementationScopes.some((re) => re.test(rel));
  if (!scoped && !isPr) process.exit(0); // nothing gated: no git call needed

  const wt = filePath.match(/^(.*\/\.claude\/worktrees\/[^/]+)\//);
  const where = wt ? wt[1] : isEdit ? root : String(input?.cwd ?? root);
  const flag = (names) => cmd.match(new RegExp(`(?:^|\\s)(?:${names})(?:\\s+|=)['"]?([^\\s'"]+)`))?.[1];
  const head = (
    (isPr && flag('--head|-H')) ||
    process.env.TK_GATE_BRANCH ||
    execFileSync('git', ['-C', where, 'branch', '--show-current'], { encoding: 'utf8' }).trim()
  ).replace(/^[^:]+:/, ''); // --head owner:branch
  const committed = (path) => {
    try {
      return execFileSync('git', ['-C', where, 'show', `${head}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return null;
    }
  };
  const read = (path) => (existsSync(join(where, path)) ? readFileSync(join(where, path), 'utf8') : committed(path));
  const has = (path, re) => {
    const text = read(path);
    return text != null && re.test(text);
  };

  // Release PR (v4): release/<name> -> v2, opened by the lead after the release-wide test pass.
  const rel_ = isPr && head.match(GATES.releasePattern);
  if (rel_) {
    const dir = `${GATES.workDir}/release-${rel_[1]}`;
    if (!has(`${dir}/verify.md`, /^Result:\s*PASS\b/m))
      block(`${dir}/verify.md is missing or not "Result: PASS" — run the release test pass first (skill release-merge).`);
    if (read(`${dir}/UAT.md`) == null)
      block(`${dir}/UAT.md is missing — write Suhas's test checklist first (skill release-merge).`);
    process.exit(0);
  }

  const m = head.match(GATES.branchPattern);
  if (!m || (GATES.exemptTasks ?? []).includes(m[1])) process.exit(0);
  const dir = `${GATES.workDir}/${m[1]}`;

  if (scoped && !has(`${dir}/plan.md`, /^Approved:\s*\S+/m))
    block(
      `no approved plan for ${m[1]}: ${dir}/plan.md needs an "Approved:" line written by the lead. Ask the lead for the plan (skill write-plan).`,
    );
  if (isPr) {
    const base = flag('--base|-B');
    if (GATES.taskPrBase && !(base && GATES.taskPrBase.test(base)))
      block(`task PRs go to the release branch: add --base release/<name> (got ${base ?? 'no --base'}). Ask the lead which release.`);
    if (!has(`${dir}/verify.md`, /^Result:\s*PASS\b/m))
      block(`${dir}/verify.md is missing or not "Result: PASS" — run the verify skill (with the brutal-test team) first.`);
    if (!has(`${dir}/review.md`, /^Verdict:\s*approve\b/im))
      block(`${dir}/review.md is missing or not "Verdict: approve" — run review-task first.`);
  }
  process.exit(0);
} catch (e) {
  block(`gate error (${e.message})`);
}
