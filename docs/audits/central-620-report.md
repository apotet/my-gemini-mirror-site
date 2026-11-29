# First hosted central activation (#620)

Owner apotet explicitly confirmed CI terms in the task conversation before the live dispatch.
GitHub CLI authenticated as apotet and dispatched from trusted mirror main without changing
gates, actor identity, protections or credentials. Main runtime:
`2d0db9716c67dc1c7282a5e0f30dade43345186c`, tree
`99f230d25e3c3b66838c4a89490736ea9d4f1fee` (merged #619).

## Executed runs

| Task | Run | GitHub outcome | Artifact |
| --- | --- | --- | --- |
| Academy #621, dry-run | [46242264748](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242264748) | success, model step skipped | [15302332765](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242264748/artifacts/15302332765) |
| Immutable mirror #622, dry-run | [46242309264](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242309264) | success, model step skipped | [15302074352](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242309264/artifacts/15302074352) |
| Academy #621, one live dispatch | [46242473173](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242473173) | failure in Single centrally authenticated model call | [15302751086](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242473173/artifacts/15302751086) |

All three artifacts were downloaded through the connector and read locally. ZIP SHA-256:

- Academy dry: `826f03eab04d2d2693f533df1a7cab7d37d252cd7552810733bd8a068555f6ba`.
- Mirror dry: `0f3c8b28f13579a033646024dac8b451d37730ff3e0c9c6b3fd36c562a60b00d`.
- Academy live attempt: `d0c9eb97f9ca6be21e90f0e32be96e516b924d2754035687bb3705962806b0f4`.

The two dry artifacts both contain `status=dry_run, model_started=false` and the exact
expected identity. Academy snapshot: 19 files, seal
`1b02ba2ad7b71304d44c3be156d6be39542c05cd2be4bd8e7cf39082df1b05d8`.
Mirror snapshot: 2 files, seal
`5aab2ca26b8c4608e213cf6b7b963f62450aca2f8553af47935d6accb83caccb`.

## Exact targets

Academy PR #4 remained open at head `73522acdb50b5656664235f39b7894ff3043327d`,
tree `69bcf42936cd898a921648aadce591e4a625f39a`, base
`1948ef211a62129227436a188a0e40fa1b5b6c60`. These were checked again immediately
before live dispatch. Scope is the exact Central-Audit JSON from the merged guide in
owner-authored [hub #621](https://github.com/apotet/my-gemini-mirror-site/issues/621).

[Hub #622](https://github.com/apotet/my-gemini-mirror-site/issues/622) explicitly pins
old mirror ref/SHA/base `ab939930ca76ef41b42b07326cb76a8ac662ec10`, tree
`17abd4c75ef4f39ca9533fa2df1c3340957f527d`. Moving main was not substituted for that
immutable old target.

## Failure, verdict and limits

Live job audit failed at 08:24:57–08:25:00 UTC on 2026-11-29. Its artifact still contains
the preparation result `status=dry_run, model_started=false`, not a model result. No
`central-audit-attempt-v1` reservation appeared in #621. In the pinned runtime,
`reserve()` must succeed and `result.json` must be overwritten with `interrupted`
before `model_request()` is called. The preserved preparation file and absent reservation
therefore locate the stop before model invocation. There is no model answer or token usage.
A failed live dispatch is not a successful model audit, and its stale preparation status
must not override the GitHub run failure.

The exact failing condition is **UNVERIFIED**: the merged runner catches all exceptions
and logs only a generic stop message. Do not guess that the key is missing, invalid, that
CI terms were rejected, that the target changed, or that GitHub rate-limited the runner.
Neither GitHub nor the owner was asked to reveal or replace the existing model credential.

Verdict for Academy: **UNVERIFIED — no GLM PASS/FIX/REVIEW obtained**. F5, actual tests,
browser behavior, corrupt-data runtime cases and competing writes were not executed by
the static broker. No audit conclusions should be inferred from successful dry-runs.

No rerun, second live dispatch, new bypass task, fallback, protection change or target
modification was performed. #620/#618 remain pending a real independent model audit.
The accompanying diagnostics change records a trusted stage, error category and numeric
HTTP status without exception bodies/URLs/headers/messages. It replaces stale dry_run
on failure and conservatively records unknown model outcome after transport begins.
It does not authorize another run or identify the cause of this historical failure.

## Existing PR disposition

Mirror #617 is still open. Comparing its file blob hashes with merged main confirms all
six technical files are already present byte-for-byte; its seventh file is the guide
intentionally updated by #619. Recommended: owner may close #617 as superseded after
this comparison, without merging it again.

Academy #5 is still open at `6559190150b9e6f95a16fdc452975d8d1bb5a2f3`, targeting develop.
Do not merge or activate the duplicate secret-bearing runner. If needed, retain only
independently useful credential-free checks in a reduced PR. Neither PR was closed/merged
by this activation task. Academy main, PR #4 and published course content were untouched.
