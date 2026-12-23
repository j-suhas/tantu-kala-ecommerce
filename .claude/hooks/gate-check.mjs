// PreToolUse process gates (install at .claude/hooks/gate-check.mjs). Kit v3 + v4 + v4.1.
// Forces the workflow without touching the permission rules (policy.mjs decides who may write what):
//  - v4.1 FOCUS: a task branch may be created (switch -c / checkout -b / branch / worktree add -b /
//    branch -m) and worked only for an ID listed under "## Now" in GATES.focusFile, and only while that
//    file has an "Approved:" line. task/lead-... branches are free. In-flight exempt tasks are free.
//  - v4.1 CONTENT (D-133): edits to GATES.contentPaths (products, product images, content) by anyone,
//    the lead included, need a "Content work allowed:" line in the focus file.
//  - A worker editing an implementation path on a task branch needs work/<task>/plan.md "Approved:".
//  - `gh pr create` on a task branch needs verify.md PASS, review.md approve and --base release/<name>.
//  - `gh pr create` for release/<name> needs work/release-<name>/verify.md PASS and UAT.md.
// The task ID is the listed ID the branch starts with (task/<ID>-...), so IDs like CART-R work too;
// the old pattern (task/F-1-...) still finds in-flight exempt tasks. Errors block (fail closed).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GATES, toRepoPath } from './policy.mjs';

function block(msg) {
  process.stderr.write(`Blocked by Tantu Kala gates: ${msg}\n`);
  process.exit(2);
}
const git = (where, args) => execFileSync('git', ['-C', where, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/** Focus file: the project root's working copy, else the committed copy on v2. null if neither. */
function loadFocus(root) {
  let text = null;
  const disk = join(root, GATES.focusFile);
  if (existsSync(disk)) text = readFileSync(disk, 'utf8');
  else {
    try {
      text = git(root, ['show', `v2:${GATES.focusFile}`]);
    } catch {
      text = null;
    }
  }
  if (text == null) return null;
  const now = [];
  let inNow = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s/.test(line)) inNow = /^##\s+Now\b/i.test(line);
    else if (inNow) {
      const m = line.match(/^\s*[-*]\s+[*`]*([A-Za-z0-9][A-Za-z0-9.-]*?)[*`]*(?=[\s:|,]|$)/);
      if (m) now.push(m[1]);
    }
  }
  const ticket = text.match(/^Content work allowed:\s*([A-Za-z0-9][A-Za-z0-9.#-]*)/m)?.[1] ?? null;
  return { approved: /^Approved:\s*\S+/m.test(text), contentTicket: ticket, now };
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
  const content = isEdit && (GATES.contentPaths ?? []).some((re) => re.test(rel));
  const newBranches = [
    ...cmd.matchAll(/\bgit\s+(?:switch|checkout)\s+(?:-[cCbB]|--create|--force-create)\s+['"]?([^\s'";|&]+)/g),
    ...cmd.matchAll(/\bgit\s+branch\s+(?:-[mM]\s+(?:\S+\s+)?)?(?!-)['"]?([^\s'";|&]+)/g),
    ...cmd.matchAll(/\bgit\s+worktree\s+add\b[^;&|\n]*?\s-[bB]\s+['"]?([^\s'";|&]+)/g),
  ]
    .map((m) => m[1])
    .filter((b) => /^task\//.test(b));
  const workerEdit = isEdit && role !== 'lead'; // kit v5: any worker edit is checked against the focus list
  if (!scoped && !isPr && !content && !newBranches.length && !workerEdit) process.exit(0); // nothing gated

  const focus = GATES.focusFile ? loadFocus(root) : null;
  // kit v5: task/lead-... branches are free for the lead only, never for workers.
  const freePrefix = (b) => role === 'lead' && (GATES.focusFreePrefixes ?? []).some((p) => b.startsWith(`task/${p}`));
  const listedId = (b) =>
    focus?.now
      .filter((id) => b.toLowerCase().startsWith(`task/${id.toLowerCase()}-`))
      .sort((a, z) => z.length - a.length)[0] ?? null;
  const exemptId = (b) => {
    const m = b.match(GATES.branchPattern);
    return m && (GATES.exemptTasks ?? []).includes(m[1]) ? m[1] : null;
  };
  const focusProblem = (b) => {
    if (!GATES.focusFile || freePrefix(b) || exemptId(b)) return null;
    if (!focus) return `${GATES.focusFile} is missing: the lead writes it (goal, "## Now" list, "Not now" list) and Suhas approves it`;
    if (!focus.approved) return `${GATES.focusFile} has no "Approved:" line yet: Suhas approves the focus before new task work starts`;
    if (!listedId(b)) return `"${b}" is not on the "## Now" list in ${GATES.focusFile} (${focus.now.join(', ') || 'empty'}). If it is not on the path to the goal, add it to the backlog as later; to work on it, the lead proposes a change to NOW.md and Suhas approves`;
    return null;
  };

  // Content (D-133): nobody edits products, product images or content without the owner's go.
  // kit v5: the approval names one ticket, and only that ticket's branch may use it.
  if (content && GATES.focusFile) {
    const t = focus?.approved ? focus.contentTicket : null;
    let br = '';
    try {
      const w = filePath.match(/^(.*\/\.claude\/worktrees\/[^/]+)\//)?.[1] ?? root;
      br = (process.env.TK_GATE_BRANCH || git(w, ['branch', '--show-current']).trim()).toLowerCase();
    } catch {
      br = '';
    }
    const id = t ? t.replace(/^#/, '').toLowerCase() : null;
    if (!id || !(br.startsWith(`task/${id}-`) || br === `task/${id}`))
      block(`${rel} is owner-only content (D-133). Make an owner:content ticket; work starts only on that ticket's branch (task/<ticket>-...) when ${GATES.focusFile} has a "Content work allowed: <ticket>" line from Suhas.`);
  }

  // Focus: new task branches.
  for (const b of newBranches) {
    const p = focusProblem(b);
    if (p) block(p);
  }
  if (!scoped && !isPr && !workerEdit) process.exit(0);

  const wt = filePath.match(/^(.*\/\.claude\/worktrees\/[^/]+)\//);
  const where = wt ? wt[1] : isEdit ? root : String(input?.cwd ?? root);
  const flag = (names) => cmd.match(new RegExp(`(?:^|\\s)(?:${names})(?:\\s+|=)['"]?([^\\s'"]+)`))?.[1];
  const head = (
    (isPr && flag('--head|-H')) ||
    process.env.TK_GATE_BRANCH ||
    git(where, ['branch', '--show-current']).trim()
  ).replace(/^[^:]+:/, ''); // --head owner:branch
  const committed = (path) => {
    try {
      return git(where, ['show', `${head}:${path}`]);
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

  if (!/^task\//.test(head) || freePrefix(head)) process.exit(0); // not a task branch: not gated
  if (exemptId(head)) process.exit(0);
  const fp = focusProblem(head);
  if (fp) block(fp);
  const id = listedId(head) ?? head.match(GATES.branchPattern)?.[1];
  if (!id) process.exit(0);
  const dir = `${GATES.workDir}/${id}`;

  if (scoped && !has(`${dir}/plan.md`, /^Approved:\s*\S+/m))
    block(
      `no approved plan for ${id}: ${dir}/plan.md needs an "Approved:" line written by the lead. Ask the lead for the plan (skill write-plan).`,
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
