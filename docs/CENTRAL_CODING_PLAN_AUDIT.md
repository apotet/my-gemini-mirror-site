# Central Coding Plan audits (#618)

Mirror is the only credential host. Do not copy, extract or transmit `ZAI_CODING_API_KEY`
to Academy or any target. Existing OpenCode local audit remains unchanged. The central
route uses a static-source GLM-5.4 adapter to the same official Coding Plan endpoint
`https://api.z.ai/api/coding/paas/v4/chat/completions`. It does not run OpenCode inside
the target. Kimi and Gemini adapter slots exist but are disabled. No paid API fallback.

## Trust boundary

Only manual workflow_dispatch by numeric owner ID 332418397 / login apotet on trusted
mirror main, first attempt, with an owner-authored hub Issue is accepted. There are no
public issue/comment/repository_dispatch triggers. A reviewed allowlist in
`config/central-audit-repositories.json` contains mirror and Academy; future repositories
are added by reviewed PR, never inferred from an arbitrary URL. Target owner ID, canonical
repository, ref/SHA/tree and open same-repository PR head/base are checked via GitHub API.
Forks, moved heads/bases, private targets and incomplete metadata fail before the model.

The host token reads hub Issues and writes the durable single-attempt reservation only.
Public target APIs and Git fetches use anonymous access, with no dependency on a foreign
GITHUB_TOKEN permission. Source checkout uses trusted Git with hooks/global config disabled,
no credentials in its environment and no target dependencies/tests/actions executed. The
isolated target is detached, clean, identity-checked and chmod read-only after preflight.
Symlinks/submodules in selected source scope fail closed. Source is read from tracked Git
blobs, not followed working-tree paths. Full PR diff and selected UTF-8 sources must fit
450,000 bytes or the run stops and the owner must explicitly narrow the scope.

Before the model request, the task/snapshot digest and current remote identity are checked
again. Changes abort rather than update the target. A shared concurrency group serializes
central and local audits. A hub bot marker reserves the attempt before the request; any
uncertain write/call outcome stops permanently for that Issue. GitHub reruns are rejected.
No automatic retries or provider fallback. Never remove reservation markers to retry.
A new Issue also requires fresh explicit owner authorization; don't create one automatically
as a way around an uncertain outcome. A ref can always move after the last network check;
the model still receives only the exact authorized immutable SHA, never the changed ref.

Only the final broker step receives the model key. It is placed only in the fixed endpoint's
Authorization header, with provider redirects refused. The JSON request contains static
evidence and no tools, environment, credentials, plugins or model-directed HTTP destinations.
The broker rejects a payload containing the loaded credential and redacts it from the answer.
No raw HTTP responses/headers, prompts, source bundles or keys are archived. Artifacts contain
identity, file list/snapshot digest and the model's sanitized report/token counters. Checkout
and diff are local evidence; their digest participates in the snapshot seal. The model has
no filesystem access and cannot execute target code or read the broker environment.

This intentionally limits the audit to static evidence. Source tests may be inspected but
are not run. F5, browser, concurrent-writer runtime behavior and test results without actual
execution evidence remain UNVERIFIED. COMPLETE is a model coverage declaration, not an
independent PASS or proof of runtime behavior. Missing usage is unknown, not zero cost.
There are no automatic result comments besides the reservation; report via the run artifact.

## Exact task format and activation

After reviewing/merging the infrastructure into **mirror only**, create a new owner-authored
hub Issue with exactly one block below. Do not reuse #615 (already spent/reserved). The
following Academy task is the one real request authorized by #618, conditional on the
unchanged target and successful dry-runs; it has **not** been executed by this implementation.

Central-Audit:
```json
{
  "repository": "apotet/netops-academy",
  "ref": "refs/pull/4/head",
  "sha": "73522acdb50b5656664235f39b7894ff3043327d",
  "tree": "69bcf42936cd898a921648aadce591e4a625f39a",
  "pr": 4,
  "base": "1948ef211a62129227436a188a0e40fa1b5b6c60",
  "paths": ["src/engine", "src/contracts", "src/demo", "tests", "docs/progress-compatibility.md", "src/App.tsx"],
  "adapter": "zai-coding-plan",
  "task": "Apply mirror #615 criteria: independently audit the action/reset journal, revision compatibility, A→C, A→B→C, C→A→C with actions during rollback, resets before/after rollback, repeated imports, corrupt data, F5, competing writes, and no false skill confirmation. Inspect actual sources and full PR diff, not Fedot's report. Historical 4389bd3 cannot read the new journal: do not call it compatible. Return PASS/FIX/REVIEW with file:line evidence and explicitly UNVERIFIED dynamic checks. Read-only; no edits, merge, deploy or content publication. Coordinate findings with mirror #613."
}
```

In mirror → Actions → Central Coding Plan audit → Run workflow, branch main, set Issue
number and leave live=false for dry-run. Also dry-run the old mirror target in another
owner-authored task: repository `apotet/my-gemini-mirror-site`, ref `refs/heads/main`,
SHA/base `ab939930ca76ef41b42b07326cb76a8ac662ec10`, tree
`17abd4c75ef4f39ca9533fa2df1c3340957f527d`, pr=0, paths
`["scripts/opencode_audit.py", "scripts/opencode_control.cjs"]`.
**After the infrastructure merge, main necessarily moves**: use the immutable SHA as ref
for this old-target replay, or explicitly approve the new main SHA/tree/base for a current
main test. Never silently replace metadata when a ref moves.

After both dry-runs succeed and Academy PR #4 head/base/tree still match, run its task once
with live=true and ci_terms_confirmed=true. The latter records the owner's confirmation
that their existing Coding Plan permits this CI use. The existing mirror secret is reused;
never ask the owner to reveal/copy it. If absent, configure it only through mirror Actions
secrets. No secret values can be retrieved through GitHub APIs. Missing credentials do not
justify an alternate paid endpoint. Download the artifact and report actual run/SHA/verdict,
including limitations, back to #618/#613. Do not merge/change Academy main or PR #4.

## Private repositories: proposed one-time owner setup

The shipped workflow rejects private targets. This is deliberate: public mirror artifacts
and public task Issues must not expose private source paths or model quotes. Installing a
GitHub App alone does not solve report confidentiality. No private access is claimed.

Before enabling private targets, the owner must:

1. Create a private audit hub (or approve equivalent access-controlled, encrypted report
   storage and private task intake). Keep the model credential centralized in that one
   trusted hub; do not copy it into target projects. Review how to migrate central hosting
   separately before moving any existing credential; no key extraction is needed here.
2. GitHub Settings → Developer settings → GitHub Apps → New GitHub App. Disable webhooks;
   Repository permissions: **Contents: Read-only**, **Pull requests: Read-only**,
   Metadata: Read-only (automatic). No Actions/write/admin permissions. Install only on
   owner-selected target repositories using **Only select repositories**.
3. In the private hub, create `AUDIT_APP_ID` variable and `AUDIT_APP_PRIVATE_KEY` Actions
   secret via the GitHub UI. These are App credentials, not the Z.AI key. In a separate
   preflight job use a reviewed pinned `actions/create-github-app-token`, `owner: apotet`,
   one explicitly allowed target repository and only contents/pull-requests read scopes.
   Revoke the short-lived installation token after checkout; persist-credentials=false.
4. Implement and review that preflight job plus private report storage and current-head
   revalidation before removing the private-target rejection. The model job must receive
   neither App private key nor installation token. Keep owner gating, immutable metadata,
   read-only target treatment and the central single-attempt lock.

Future private repositories require adding both the App installation selection and reviewed
hub allowlist entry. A repository GITHUB_TOKEN has no inherent private cross-repository
access. Do not use a broad personal token or duplicate model keys as a workaround.

## PR coordination and evidence

This PR incorporates #617 exact-checkout changes unchanged except correcting the setup
instructions above. Recommended disposition: compare the file diff, then supersede #617
with this PR if the owner accepts the combined infrastructure. Academy #5 should not be
activated merely to duplicate the runner/key; hold it, retain any independently useful
credential-free tests in a reduced separate PR if desired. Neither PR was closed or merged.
The latest Fedot coordination in #613 still pins PR #4 to the SHA above and leaves the
independent acceptance pending. Do not change progress code or publish the course.

Local checks: 11 central Python policy tests, 19 legacy Python tests, 11 Node policy tests;
YAML parsed. The two factual sparse checkout dry-runs used connector-fetched Git objects,
verified every reconstructed commit/tree/blob SHA, and called the central snapshot validator:
mirror 2 files / 29,423 source bytes; Academy 19 files / 114,776 bytes plus full 29,069-byte
diff. No model call and no target code execution. This verifies source preflight, not hosted
Actions, network transport to Z.AI, subscription eligibility or dynamic Academy behavior.
Evidence JSON is in `docs/audits/central-618/`.

Blockers for the requested real run: this session has no bound secret (environment status
reports no bindings), the workflow is not activated on trusted main, and direct Git transport
from this environment cannot reach GitHub. The connector permits source inspection and PR
creation, but offers no callable workflow-dispatch tool. Do not claim a GLM verdict or close
#618 until the owner activates the reviewed hub and the one authorized run has an artifact.

## NET-05 one-commit diff-only exception

This is **not** a repository-wide allowlist entry. Only the exact public mirror commit,
its sole parent and its exact tree below are admitted. An immutable commit SHA is the
ref; `pr: 0` rejects PR use, and the empty `paths` array disables source-file selection.
No legacy full-source request can target this repository. A different ref, SHA, tree,
parent, adapter, or evidence mode is rejected before a model call.

The request contains the fixed read-only audit instruction and **only** the task and
a zero-context, two-commit unified patch as user evidence. Filenames and old/new
hunk ranges are retained; Git's optional unchanged hunk headings are stripped.
The checkout, path list and sealed digest are checked locally, not sent to the model.
No target code is executed. The existing owner-only dispatch, dry-run, revalidation,
single-attempt reservation per owner Issue, no retry, and no fallback still apply.

After separate approval and merge of this change, the owner may create **one** new
hub Issue with this block. Do not create alternate Issues to repeat an attempt.

Central-Audit:
```json
{
  "repository": "apotet/netops-academy-mirror",
  "ref": "fccdcc9b9b7fba5c67be43352da34c66adc5182d",
  "sha": "fccdcc9b9b7fba5c67be43352da34c66adc5182d",
  "tree": "e62b527121a9b0ffea6b61ea83b22bd92c1bf56e",
  "base": "cd437cb18412803ad603d37342056cd6c00079a3",
  "pr": 0,
  "paths": [],
  "adapter": "zai-coding-plan",
  "evidence": "diff-only",
  "task": "Статическая переприёмка NET-05. Проверь только изменённые строки: (1) § 5.1 — подпись MAC при прямой отправке и через шлюз; /24 → /26 меняется у отправителя .14, назначение .70 не меняется; (2) § 5.1 — объяснение strict uRPF и интерфейса обратного пути; (3) возврат IP Lab IPv6 в § 5.5 сохраняет режим и тему; (4) возврат Linux Lab 5.3 в § 5.4 открывает нужный параграф и сохраняет режим и тему. Для каждого пункта PASS / FIX / НЕ ПРОВЕРЕНО, файл и строка. За пределами diff не додумывай. Никакого редактирования, запуска кода, мержа, деплоя или браузерного теста."
}
```

In **Central Coding Plan audit** on `main`, the owner first runs that Issue with
`live=false`. Check `identity.json`, the sealed snapshot metadata and
`result.json` = `dry_run`, `model_started=false`. Check that no attempt is reserved.
Only after the owner has separately approved a live request and confirmed current
Coding Plan terms for CI, dispatch the **same** Issue once with `live=true` and
`ci_terms_confirmed=true`. A reservation alone is not a model result.

### NET-05 on request without the Actions UI

The separate **NET-05 Coding Plan on request** workflow is for owner-authored
open Issues whose titles start with `NET‑05: статическая переприёмка `.
It only accepts new exact comments authored by the same verified account
`apotet`, on trusted `main` and on the first run attempt. Never put credentials
in an Issue or a comment.

Use the same JSON format shown above. This route supports subsequent published
commits in the **same public mirror only**. For every request set the complete
commit SHA as both `ref` and `sha`, its exact `tree`, and its sole direct
parent as `base`. `pr=0`, `paths=[]`, `evidence=diff-only` and the Coding Plan
adapter are required. The runner verifies public ownership, commit ancestry on
the mirror's published `main`, exact tree/parent, and limits the text patch to
64 KiB. To avoid anonymous API limits on runners, the two exact public GitHub
metadata GETs use the built-in GitHub token (no redirects). Git fetch stays
anonymous, and no GitHub credential reaches the model. No target scripts run
and full file text is never selected.

1. Post `/central-net05 dry-run` to the approved Issue. No model key reaches
   that step. The GitHub Actions bot posts a preflight marker with the sealed
   digest and run link only after the checks.
2. With separate approval for one live Coding Plan call and confirmation that
   CI use is allowed, post exactly `/central-net05 run <snapshot SHA-256> confirm-ci-terms`.
   The runner verifies the digest against a bot-authored dry-run marker in the
   same Issue and reserves one attempt before the model call. It rejects edited
   comments, manual reruns, untrusted markers and changed snapshots. Never open
   replacement Issues to retry an uncertain call.
3. Get the actual result from the run's `net05-issue-audit-*` artifact. A bot
   marker and a reservation prove neither a live call nor a model answer.

This leaves the original manual exact-commit workflow unchanged in scope.
GitHub's existing connector can post these comments as the owner; no browser
login or scheduled model calls are needed.
