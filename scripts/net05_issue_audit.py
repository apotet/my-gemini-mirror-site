"""Owner-requested NET-05 checks. An owner comment authorizes at most one model call."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re

import central_audit as core

TITLE = 'NET‑05: статическая переприёмка '
DRY = '/central-net05 dry-run'
LIVE = re.compile(r'/central-net05 run ([a-f0-9]{64}) confirm-ci-terms')
MAX_PATCH = 64 * 1024

# Scoped exception for the existing CLI Lab audit; this does not allow arbitrary source refs.
CLI_LAB_ISSUE = 653
CLI_LAB_BRANCH = 'refs/heads/gennady-labs-src'
CLI_LAB_TARGET = {
    'ref': 'd58a8a1d1b7dbd8042393ec02d6d321440d43657',
    'sha': 'd58a8a1d1b7dbd8042393ec02d6d321440d43657',
    'tree': 'fde1d80b8191b557ae17ec10f99e797aaee4095a',
    'base': 'd526a3197a68c087496d0d66283a252250ed127e',
}
CLI_LAB_FILES = {
    'src/cli-lab/scenarios/cisco-vlan-access.ts',
    'src/labs-workbench/components/MinimalCliPilotWorkspace.tsx',
}


# Separately pinned public mixed-vendor lab; no new branch-wide permission.
MIXED_LAB_ISSUE = 654
MIXED_LAB_TARGET = {
    'ref': '64880e34fcad8dc2e7ba24037fd3a3e0792980c4',
    'sha': '64880e34fcad8dc2e7ba24037fd3a3e0792980c4',
    'tree': '0a3416540211db43415dec612ea1aaea9fed4135',
    'base': 'a32368a15fc3b3e51c496e462a0a5fc01dc5784b',
}
MIXED_LAB_FILES = {
    'scripts/cli-audit-hardening.test.mjs',
    'scripts/cli-mixed-vlan-diagnostics.test.mjs',
    'src/cli-lab/engine/LabEngine.ts',
    'src/cli-lab/engine/types.ts',
    'src/cli-lab/scenarios/cisco-eltex-vlan-diagnostics.ts',
    'src/cli-lab/vendors/eltex-mes/index.ts',
    'src/labs-workbench/LabsStudioApp.tsx',
    'src/labs-workbench/components/NetworkCliWorkbench.tsx',
    'src/labs-workbench/engines/ciscoBridge.ts',
    'src/labs-workbench/engines/eltexPilotScenarios.ts',
}

# One scoped source revision for the mixed CST lab.
STP_LAB_ISSUE = 655
STP_LAB_TARGET = {
    'ref': '67157387b1a84d01ccf0192dfb87812a29344cc2',
    'sha': '67157387b1a84d01ccf0192dfb87812a29344cc2',
    'tree': 'e0f65895bfa611d59cc33a45b042b0095556242d',
    'base': '41d75ac94f101fbfd1fb580e297455662e0e009f',
}
STP_LAB_FILES = {
    'scripts/cli-audit-hardening.test.mjs',
    'scripts/cli-mixed-stp-failover.test.mjs',
    'scripts/cli-mixed-vlan-diagnostics.test.mjs',
    'src/cli-lab/engine/GoalEvaluator.ts',
    'src/cli-lab/engine/types.ts',
    'src/cli-lab/scenarios/cisco-eltex-stp-failover.ts',
    'src/cli-lab/vendors/eltex-mes/index.ts',
    'src/labs-workbench/LabsStudioApp.tsx',
    'src/labs-workbench/components/MinimalCliPilotWorkspace.tsx',
    'src/labs-workbench/components/NetworkCliWorkbench.tsx',
    'src/labs-workbench/engines/ciscoBridge.ts',
    'src/labs-workbench/engines/ciscoDynamicHints.ts',
}

# One scoped source revision for the mixed LACP lab.
LACP_LAB_ISSUE = 656
LACP_LAB_TARGET = {
    'ref': '8b62af03328608efac97dfb454cfb8425153a84f',
    'sha': '8b62af03328608efac97dfb454cfb8425153a84f',
    'tree': '75c4e578030aa0b457f2d0428106128f62b14cf4',
    'base': '67157387b1a84d01ccf0192dfb87812a29344cc2',
}
LACP_LAB_FILES = {
    'scripts/cli-audit-hardening.test.mjs',
    'scripts/cli-mixed-lacp.test.mjs',
    'src/cli-lab/engine/GoalEvaluator.ts',
    'src/cli-lab/engine/Lacp.ts',
    'src/cli-lab/engine/OperationalState.ts',
    'src/cli-lab/engine/SpanningTree.ts',
    'src/cli-lab/engine/types.ts',
    'src/cli-lab/scenarios/cisco-eltex-lacp.ts',
    'src/cli-lab/vendors/cisco-ios/enterpriseCommands.ts',
    'src/cli-lab/vendors/eltex-mes/index.ts',
    'src/labs-workbench/components/TopologyCanvas.tsx',
    'src/labs-workbench/engines/ciscoBridge.ts',
    'src/labs-workbench/engines/ciscoDynamicHints.ts',
}

# Exactly one pinned Sandbox release; no branch-wide approval.
SANDBOX_LAB_ISSUE = 657
SANDBOX_LAB_TARGET = {
    'ref': '623ce6e611f6a4c60746bfbd4a3a820241ac37f0',
    'sha': '623ce6e611f6a4c60746bfbd4a3a820241ac37f0',
    'tree': 'da7d18fa0f774ab7ef0a65a1cda83360217353a5',
    'base': 'f37469671403d9b0bb32cd138e25b4ecda33a598',
}
SANDBOX_LAB_FILES = {
    'scripts/linux-lab-sandbox.test.mjs',
    'src/labs-workbench/LabsStudioApp.tsx',
    'src/labs-workbench/components/LinuxLabWorkbench.tsx',
    'src/labs-workbench/components/LinuxSandboxWorkbench.tsx',
    'src/labs-workbench/components/MinimalLinuxLabWorkspace.tsx',
    'src/labs-workbench/components/PracticeHubGrid.tsx',
    'src/labs-workbench/components/TopologyCanvas.tsx',
    'src/labs-workbench/engines/linuxSandbox.ts',
}


def authorized_target_branch(number, spec):
    if number == SANDBOX_LAB_ISSUE or spec['sha'] == SANDBOX_LAB_TARGET['sha']:
        core.require(number == SANDBOX_LAB_ISSUE and all(spec[key] == value
                     for key, value in SANDBOX_LAB_TARGET.items()),
                     'Linux Sandbox audit must match its pinned release and direct parent')
        return CLI_LAB_BRANCH
    if number == LACP_LAB_ISSUE or spec['sha'] == LACP_LAB_TARGET['sha']:
        core.require(number == LACP_LAB_ISSUE and all(spec[key] == value
                     for key, value in LACP_LAB_TARGET.items()),
                     'Mixed LACP lab must match its one reviewed revision and direct parent')
        return CLI_LAB_BRANCH
    if number == STP_LAB_ISSUE or spec['sha'] == STP_LAB_TARGET['sha']:
        core.require(number == STP_LAB_ISSUE and all(spec[key] == value
                     for key, value in STP_LAB_TARGET.items()),
                     'Mixed STP lab must match its one reviewed revision and direct parent')
        return CLI_LAB_BRANCH
    if number == MIXED_LAB_ISSUE or spec['sha'] == MIXED_LAB_TARGET['sha']:
        core.require(number == MIXED_LAB_ISSUE and all(spec[key] == value
                     for key, value in MIXED_LAB_TARGET.items()),
                     'Mixed CLI Lab issue must match its one reviewed commit and direct parent')
        return CLI_LAB_BRANCH
    cli_target = spec['sha'] == CLI_LAB_TARGET['sha']
    if number == CLI_LAB_ISSUE or cli_target:
        core.require(number == CLI_LAB_ISSUE and all(spec[key] == value
                     for key, value in CLI_LAB_TARGET.items()),
                     'CLI Lab issue must match its one reviewed commit and direct parent')
        return CLI_LAB_BRANCH
    return 'refs/heads/main'


def verify_cli_lab_scope(branch, bundle):
    if branch == CLI_LAB_BRANCH:
        target_files = {
            MIXED_LAB_TARGET['sha']: MIXED_LAB_FILES,
            STP_LAB_TARGET['sha']: STP_LAB_FILES,
            LACP_LAB_TARGET['sha']: LACP_LAB_FILES,
            SANDBOX_LAB_TARGET['sha']: SANDBOX_LAB_FILES,
        }.get(bundle['identity']['sha'], CLI_LAB_FILES)
        core.require({entry['path'] for entry in bundle['files']} == target_files,
                     'CLI Lab changed paths must match the reviewed scope')


def owner(user):
    return user.get('login') == 'apotet' and user.get('id') == core.OWNER_ID and user.get('type') == 'User'


def event_request(event, env):
    issue, comment = event.get('issue', {}), event.get('comment', {})
    core.require(env.get('GITHUB_REPOSITORY') == core.HOST and
                 env.get('GITHUB_EVENT_NAME') == 'issue_comment' and
                 env.get('GITHUB_REF') == 'refs/heads/main' and
                 env.get('GITHUB_ACTOR') == env.get('GITHUB_TRIGGERING_ACTOR') == 'apotet' and
                 env.get('GITHUB_RUN_ATTEMPT') == '1' and event.get('action') == 'created' and
                 owner(event.get('sender', {})) and owner(comment.get('user', {})) and
                 owner(issue.get('user', {})) and issue.get('state') == 'open' and
                 not issue.get('pull_request') and issue.get('title', '').startswith(TITLE),
                 'Owner-only comment on an open NET-05 task required')
    number = issue.get('number')
    core.require(type(number) is int and number > 0, 'Invalid Issue number')
    body = comment.get('body', '')
    if body == DRY:
        return number, None
    match = LIVE.fullmatch(body)
    core.require(match, 'Unrecognized command; no model call')
    return number, match.group(1)


def marker(digest):
    return f'<!-- net05-diff-preflight-v1:{digest} -->'


def approved_preflight(host, comments_path, digest):
    page = 1
    while True:
        comments = host(comments_path + f'?per_page=100&page={page}')
        for comment in comments:
            user = comment.get('user', {})
            if (user.get('type') == 'Bot' and user.get('login') == 'github-actions[bot]' and
                    comment.get('body', '').split('\n', 1)[0] == marker(digest)):
                return True
        if len(comments) < 100:
            return False
        page += 1


def target_metadata(spec, token):
    """Authenticate only the two public read-only metadata GETs on GitHub."""
    core.require(bool(token), 'Missing built-in GitHub token')
    prefix = '/repos/' + core.NET05_DIFF_ONLY['repository']
    ref = spec['ref']
    core.require(isinstance(ref, str) and core.SHA.fullmatch(ref), 'Invalid metadata ref')
    commit = prefix + '/commits/' + ref

    def get(path):
        core.require(path in (prefix, commit), 'Invalid target metadata endpoint')
        return core.api(path, token=token, no_redirect=True)

    return core.verify_remote(spec, get)


def digest_for(bundle):
    return hashlib.sha256(json.dumps(bundle, sort_keys=True).encode()).hexdigest()


def main():
    core.STAGE, core.MODEL_MAY_HAVE_STARTED = 'owner_authorization', False
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('prepare', 'run'))
    mode = parser.parse_args().mode
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    number, expected = event_request(event, os.environ)
    host = lambda path, **kw: core.api(path, os.environ.get('GH_TOKEN', ''), **kw)
    issue_path = f'/repos/{core.HOST}/issues/{number}'
    comments_path = issue_path + '/comments'
    core.STAGE = 'task_fetch'
    task = host(issue_path)
    core.require(task.get('state') == 'open' and owner(task.get('user', {})) and
                 task.get('title', '').startswith(TITLE), 'Issue authorization changed')
    spec = core.parse_task(task, [], reusable_mirror=True)
    core.require(spec.get('repository') == core.NET05_DIFF_ONLY['repository'] and
                 spec.get('evidence') == 'diff-only' and len(spec['task']) <= 4000,
                 'Public NET-05 mirror, diff only and a bounded task required')
    branch = authorized_target_branch(number, spec)
    core.STAGE = 'target_verify'
    target_metadata(spec, os.environ.get('GH_TOKEN', ''))
    report = Path('central-report')
    report.mkdir(exist_ok=True)
    repo = Path(os.environ['RUNNER_TEMP']) / 'net05-target'
    if mode == 'prepare':
        core.STAGE = 'checkout'
        repo.mkdir()
        core.git(repo, 'init', '--quiet')
        core.git(repo, 'remote', 'add', 'origin', f"https://github.com/{spec['repository']}.git")
        remote_branch = 'refs/remotes/origin/' + branch.removeprefix('refs/heads/')
        core.git(repo, 'fetch', '--quiet', '--no-tags', 'origin', f'{branch}:{remote_branch}')
        core.git(repo, 'merge-base', '--is-ancestor', spec['sha'], remote_branch)
        core.git(repo, 'checkout', '--quiet', '--detach', spec['sha'])
    core.STAGE = 'snapshot'
    bundle = core.snapshot(spec, repo)
    verify_cli_lab_scope(branch, bundle)
    core.require(len(bundle['diff'].encode()) <= MAX_PATCH, 'Diff exceeds 64 KiB')
    digest = digest_for(bundle)
    identity = {k: spec[k] for k in ('repository', 'ref', 'sha', 'tree', 'base', 'evidence')}
    (report / 'identity.json').write_text(json.dumps(identity, indent=2) + '\n')
    (report / 'snapshot.json').write_text(json.dumps({'sha256': digest, 'files': [f['path'] for f in bundle['files']]}))
    result = report / 'result.json'
    run_url = f"https://github.com/{core.HOST}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    if mode == 'prepare':
        core.STAGE = 'seal_checkout'
        core.seal_checkout(repo)
        if expected is None:
            core.STAGE = 'dry_run_attestation'
            if not approved_preflight(host, comments_path, digest):
                host(comments_path, method='POST', body={'body': marker(digest) + '\n'
                     f'Dry-run passed; model not called. {spec["sha"]} · {run_url}'})
            result.write_text(json.dumps({'status': 'dry_run', 'model_started': False}))
        else:
            core.STAGE = 'prior_preflight'
            core.require(expected == digest and approved_preflight(host, comments_path, digest),
                         'Matching completed dry-run required; no model call')
            with Path(os.environ['GITHUB_OUTPUT']).open('a') as output:
                output.write('live=true\n')
        return
    core.STAGE = 'prior_preflight'
    core.require(expected is not None and expected == digest and approved_preflight(host, comments_path, digest),
                 'Matching completed dry-run required; no model call')
    core.STAGE = 'reservation'
    core.reserve(host, number, run_url)
    result.write_text(json.dumps({'status': 'interrupted', 'model_started': 'unknown',
                                  'note': 'Reserved; uncertain outcome; never retry.'}))
    response = core.model_request(bundle, os.environ.get('ZHIPU_API_KEY', ''))
    core.STAGE = 'result_write'
    result.write_text(json.dumps(response, ensure_ascii=False, indent=2) + '\n')
    core.require(response['status'] == 'completed', 'Incomplete audit; inspect report; no retry')


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        try:
            core.record_failure(exc)
        except Exception:
            pass
        raise SystemExit('UNVERIFIED: NET-05 audit stopped at ' + core.STAGE + '; no automatic retry.')
