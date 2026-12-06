# Fork features (must survive upstream rebases)

This repo is a fork of `bitwarden/clients`. The branch `devopsminds/production` carries
fork-only features that are the reason this fork exists. Losing them during an upstream
sync is a regression, even if the rebase "succeeds".

## Features

- `inline-typed-filter`: typing in a login username field filters the inline menu by
  substring match on item name, login username and passkey username, ranked
  exact > prefix > substring, on by default.
- `totp-filled-cipher`: the verification-code inline menu shows only the cipher that
  filled the login on that tab.

The full list of files and the exact lines the fork needs is in `SYNC_WORKFLOW.md`, under
"Fork Features That Must Survive a Rebase". Every fork change inside an upstream file is
tagged with a `// FORK: <feature-id>` comment (`git grep -n "FORK:"`).

## Rules when rebasing, merging, or resolving conflicts

- Never resolve a conflict by taking upstream's side wholesale in a file that contains a
  `FORK:` comment. Keep the fork lines and merge upstream's surrounding changes.
- Never `git rebase --skip` or drop a commit that touches fork features without first
  carrying its behavior forward onto upstream's new code.
- If upstream ships its own version of a fork feature, keep the fork's behavior. Wire it
  into upstream's new structure rather than replacing it with upstream's version. Ask the
  user before reducing fork behavior.
- Keep fork logic in fork-owned files (`apps/browser/src/autofill/fork/`). Keep edits
  inside upstream files to small, `FORK:`-tagged hooks.
- After every rebase and before any push, run `scripts/fork/verify-fork-features.sh`
  (Node 24, see `node-version.md`). If it fails, fix it before pushing.
- When adding a new fork feature: tag it with `FORK:`, add it to `SYNC_WORKFLOW.md`, and
  add checks for it to `scripts/fork/verify-fork-features.sh`.
