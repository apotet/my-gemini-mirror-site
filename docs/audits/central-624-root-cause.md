# Central launch investigation (#624)

## What is established and what remains unavailable

Historical live dispatch [46242473173](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242473173)
ran mirror main `2d0db9716c67dc1c7282a5e0f30dade43345186c`, tree
`99f230d25e3c3b66838c4a89490736ea9d4f1fee`. Main is unchanged; PR #623 is still
unmerged. Source `scripts/central_audit.py` at that main has Git blob
`1590cbee6b3a53fa35b714e744f8e304acaa13a8`; the downloaded original source was
independently checked against that Git blob hash before offline reproduction.

The failing step's log contains only the generic catch-all stop message, not the exception
class, status, stage or dispatch input types. The artifact
[15302751086](https://github.com/apotet/my-gemini-mirror-site/actions/runs/46242473173/artifacts/15302751086)
was read again: identity, snapshot seal and preparation `dry_run/model_started=false`
remain. The pre-model reservation marker is absent from #621. ZIP timestamps have only
two-second precision and cannot locate the failure inside the 08:24:57 second.

The original workflow event JSON was not archived, and GitHub's accessible run API does
not return that original input payload. The original exception was discarded. Therefore
**the precise historical cause remains unproven**. We cannot identify a specific failing
HTTP endpoint/status or prove that this dispatch carried Boolean rather than string inputs.
No permissions were broadened to obtain unavailable data.

In the pinned runtime, `reserve()` and the result overwrite to `interrupted` necessarily
precede `model_request()`. The preserved preparation result, absent reservation and lack
of a model answer support the conclusion that this workflow did not reach model transport.
This is code/artifact evidence, **not provider billing telemetry**: usage and actual charges
are unknown, and no claim of zero billed cost is made. No billing or secret values were read.

## Reproduced defects and actual fixes

The original, hash-verified runtime was executed offline through both `prepare` and `run`.
Real temporary detached Git fixtures were used. GitHub HTTP and model transports were
replaced with bounded mocks; all credentials and owner events were synthetic fixtures.
No real workflow dispatch, reservation or model request occurred during those tests.

Observed original-runtime output:

```text
str executable=False prepare PASS
str executable=False run PASS
reservations 1 mock_model_sends 1
bool executable=False prepare PASS
bool executable=False run ValueError One live attempt and CI terms confirmation required
reservations 0 mock_model_sends 0
str executable=True prepare PASS
str executable=True run ValueError Dirty checkout
reservations 0 mock_model_sends 0
```

1. The live-input guard compared only to the string `true`. A literal JSON Boolean `true`
   fails after preparation with no reservation or send. The fix accepts **only** literal
   Boolean true or the exact lowercase string `true` for both live and CI consent. False,
   `false`, `True`, 1, `1`, `yes`, null and missing values remain rejected. Owner identity,
   main-only, first-attempt and explicit-consent gates are unchanged. The original event
   is unavailable, so this defect is a candidate, not a proven explanation of run 46242473173.
2. Read-only sealing used chmod 0444 for every file. This strips Git-tracked executable
   bits, so the subsequent clean-checkout guard fails even for unchanged source. The fix
   removes write bits while preserving executable/read bits, including outside selected
   source scope. The model still receives static Git blobs with no execution tools.
   Academy's pinned full tree has **no** mode-100755 entries, so this defect does **not**
   explain this Academy failure; it would break other executable-containing targets.
3. Earlier #623 diagnostics marked model outcome uncertain before even validating the key
   or payload. The boundary now moves to immediately before the mocked/real provider send.
   Missing credentials or rejected payload are explicitly pre-transport; a timeout after
   send is conservatively unknown, not zero usage. Exception text/URLs/headers/bodies are
   still excluded. Stale preparation status is replaced on failure; real incomplete reports
   are preserved with a separate runner-failure record.

An additional hypothesis was tested with the original GitHub POST helper, using the
existing authenticated owner token to write an authorized diagnostic comment to #624
([7253510229](https://github.com/apotet/my-gemini-mirror-site/issues/624#issuecomment-7253510229)).
It succeeded. Absence of an explicit Content-Type header is therefore **not established**
as a cause; no speculative HTTP transport change was made. That comment was not a
reservation, workflow dispatch or model call.

## Regression and hosted CI coverage

20 central Python tests pass, including six full-lifecycle scenarios. They cover literal
Boolean/string consent, rejection of false/truthy impostors, real read-only executable Git
fixtures, durable reservation before a mock send, duplicate-reservation rejection, a safe
reservation HTTP 403, missing key before send, and an ambiguous mock provider timeout.
These tests drive the actual `run_cli`/`main` path, snapshot, consent, reservation and
model-request builder, not just individual policy helpers. Both HTTP entry points are
mocked; provider/owner credentials are canaries. The fixture checkout contains a script
that must never execute. Successful mock replies are visibly labelled MOCK ONLY.

Legacy checks also pass: 19 Python tests and 11 Node policy tests (50 total named tests;
parameterized subcases provide additional coverage). PR-only Central audit offline policy
runs the same lifecycle suite on GitHub with no model key. Hosted CI links are recorded in
PR #623 and the task reports. No live workflow was dispatched for this investigation.

## Safe next-launch procedure after review

This procedure is documentation, not authorization for a new model request.

1. Review and merge the tested #623 revision into mirror only. Record the accepted main
   SHA/tree and require its CI (including full-lifecycle mock tests) to pass. Do not change
   Academy main or PR #4, owner gates or secret storage.
2. Run credential-free hosted preparation against existing #621 (Academy) and #622
   (immutable old mirror), branch main, live=false, ci_terms_confirmed=false. Inspect
   identity/result/snapshot artifacts. This tests target access and read-only sealing;
   the PR lifecycle mocks separately test the run path without a real provider call.
3. Immediately recheck Academy PR #4 head `73522acdb50b5656664235f39b7894ff3043327d`,
   tree `69bcf42936cd898a921648aadce591e4a625f39a`, base
   `1948ef211a62129227436a188a0e40fa1b5b6c60`, same repository and open state. If any
   differs, stop for agreement on a new exact target; do not update metadata silently.
   Mirror #622 remains pinned to immutable ref/SHA/base
   `ab939930ca76ef41b42b07326cb76a8ac662ec10`, tree
   `17abd4c75ef4f39ca9533fa2df1c3340957f527d`.
4. Inspect all #621 comments for central and legacy bot reservation markers and check
   there is no active/uncertain live run. Never delete a marker or create a bypass issue.
   If an existing reservation is found, stop for owner review.
5. Obtain **separate explicit owner authorization for one new model attempt**, specifying
   reuse of #621 after this failed dispatch. Existing owner CI-terms confirmation remains
   recorded; it must not be fabricated or confused with new-run authorization. Do not
   create a new live issue as part of this investigation.
6. Only after that authorization, an authenticated apotet session may dispatch once:

   ```sh
   gh workflow run central-audit.yml --repo apotet/my-gemini-mirror-site --ref main \
     -F issue=621 -F live=true -F ci_terms_confirmed=true
   ```

   Use the existing mirror Actions secret; do not read, copy or replace its value. Record
   the returned run, accepted runtime SHA/tree, safe stage and artifact. On any failure,
   stop without another dispatch. A provider transport failure remains outcome/usage
   unknown, even if it appears to have failed quickly.
7. Publish the actual GLM verdict and evidence, or UNVERIFIED, to #620/#618/#613. Static
   review cannot claim F5/browser/tests/concurrent-writer execution; keep those limits
   explicit. No automatic merge, deploy, content publication or fallback.

During #624, #621/#622 were not edited, no reservation was deleted, no new live issue
was created, and no new central workflow dispatch occurred. Academy remains unmodified.
