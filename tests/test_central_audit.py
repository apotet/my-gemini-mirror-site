import copy
from contextlib import contextmanager, redirect_stdout
import io
import json
import os
from pathlib import Path
import subprocess
import shutil
from types import SimpleNamespace
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import central_audit as hub


class HubTests(unittest.TestCase):
    def setUp(self):
        self.spec = dict(repository='apotet/netops-academy', ref='refs/pull/4/head', pr=4,
                         sha='a'*40, tree='b'*40, base='c'*40, paths=['src', 'tests'],
                         task='Audit journal and rollback', adapter='zai-coding-plan')
        self.task = {'user': {'id': hub.OWNER_ID}, 'body': self.body(self.spec)}
        self.env = dict(GITHUB_REPOSITORY=hub.HOST, GITHUB_EVENT_NAME='workflow_dispatch',
                        GITHUB_REF='refs/heads/main', GITHUB_ACTOR='apotet',
                        GITHUB_TRIGGERING_ACTOR='apotet', GITHUB_RUN_ATTEMPT='1')
        self.event = {'sender': {'id': hub.OWNER_ID}}

    def body(self, spec):
        return 'Central-Audit:\n```json\n' + json.dumps(spec) + '\n```'

    def test_owner_gate(self):
        hub.authorize(self.event, self.env)
        for key in self.env:
            with self.subTest(key=key), self.assertRaises(ValueError):
                hub.authorize(self.event, {**self.env, key: 'wrong'})
        with self.assertRaises(ValueError):
            hub.authorize({'sender': {'id': 1}}, self.env)

    def test_exact_task_and_future_allowlist(self):
        self.assertEqual(hub.parse_task(self.task, [self.spec['repository']]), self.spec)
        future = {**self.spec, 'repository': 'apotet/new_project-2'}
        self.assertEqual(hub.parse_task({**self.task, 'body': self.body(future)}, [future['repository']]), future)
        with self.assertRaises(ValueError):
            hub.parse_task(self.task, [])

    def test_net05_exception_is_exact_and_never_grants_repository_scope(self):
        spec = {**hub.NET05_DIFF_ONLY, 'task': 'Review these exact changed lines'}
        parse = lambda spec, allowed=(): hub.parse_task({**self.task, 'body': self.body(spec)}, allowed)
        self.assertEqual(parse(spec), spec)
        for key, value in [('repository', 'apotet/netops-academy'), ('ref', 'refs/heads/main'),
                           ('sha', 'a'*40), ('tree', 'b'*40), ('base', 'c'*40),
                           ('pr', 1), ('pr', False), ('paths', ['assets']),
                           ('adapter', 'kimi'), ('evidence', 'source')]:
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                parse({**spec, key: value}, [spec['repository'], 'apotet/netops-academy'])
        legacy = {**self.spec, 'repository': spec['repository']}
        with self.assertRaises(ValueError):
            parse(legacy, [spec['repository']])
        for key in ('ref', 'base', 'evidence'):
            with self.subTest(missing=key), self.assertRaises(ValueError):
                parse({k: v for k, v in spec.items() if k != key})
        with self.assertRaises(ValueError):
            hub.parse_task({'user': {'id': 1}, 'body': self.body(spec)}, [])

    def test_net05_remote_requires_public_owner_and_exact_tree_and_parent(self):
        spec = {**hub.NET05_DIFF_ONLY, 'task': 'Review these exact changed lines'}
        repo_path = '/repos/' + spec['repository']
        commit_path = repo_path + '/commits/' + spec['ref']
        data = {
            repo_path: {'full_name': spec['repository'], 'owner': {'id': hub.OWNER_ID}, 'private': False},
            commit_path: {'sha': spec['sha'], 'commit': {'tree': {'sha': spec['tree']}},
                          'parents': [{'sha': spec['base']}]},
        }
        hub.verify_remote(spec, data.__getitem__)
        for endpoint, key, value in [(repo_path, 'private', True), (repo_path, 'owner', {'id': 1}),
                                     (commit_path, 'sha', 'a'*40),
                                     (commit_path, 'commit', {'tree': {'sha': 'b'*40}}),
                                     (commit_path, 'parents', [{'sha': 'c'*40}]),
                                     (commit_path, 'parents', [{'sha': spec['base']}, {'sha': 'd'*40}])]:
            changed = copy.deepcopy(data)
            changed[endpoint][key] = value
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                hub.verify_remote(spec, changed.__getitem__)

    def test_bad_task(self):
        for key, value in [('sha', 'main'), ('tree', ''), ('base', ''), ('ref', 'refs/heads/../main'),
                           ('pr', 5), ('paths', ['../secret']), ('paths', ['.env']), ('paths', []),
                           ('adapter', 'kimi'), ('adapter', 'gemini'), ('adapter', 'zai'),
                           ('repository', 'other/repo')]:
            spec = {**self.spec, key: value}
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                hub.parse_task({**self.task, 'body': self.body(spec)}, [self.spec['repository']])
        for task in [{**self.task, 'pull_request': {'url': 'x'}},
                     {**self.task, 'user': {'id': 2}},
                     {**self.task, 'body': self.task['body'] + '\n' + self.task['body']}]:
            with self.assertRaises(ValueError):
                hub.parse_task(task, [self.spec['repository']])

    def remote(self):
        prefix = '/repos/' + self.spec['repository']
        return {prefix: {'full_name': self.spec['repository'], 'owner': {'id': hub.OWNER_ID}, 'private': False},
                prefix + '/commits/refs%2Fpull%2F4%2Fhead': {'sha': self.spec['sha'], 'commit': {'tree': {'sha': self.spec['tree']}}},
                prefix + '/pulls/4': {'state': 'open', 'head': {'sha': self.spec['sha'], 'repo': {'full_name': self.spec['repository']}},
                                     'base': {'sha': self.spec['base'], 'repo': {'full_name': self.spec['repository']}}}}

    def test_remote_fail_closed(self):
        data = self.remote()
        hub.verify_remote(self.spec, data.__getitem__)
        prefix = '/repos/' + self.spec['repository']
        for endpoint, path, value in [(prefix, ['owner', 'id'], 1), (prefix, ['private'], True),
                                     (prefix + '/pulls/4', ['head', 'sha'], 'd'*40),
                                     (prefix + '/pulls/4', ['base', 'sha'], 'd'*40),
                                     (prefix + '/pulls/4', ['head', 'repo', 'full_name'], 'fork/repo'),
                                     (prefix + '/commits/refs%2Fpull%2F4%2Fhead', ['commit', 'tree', 'sha'], 'd'*40)]:
            changed = copy.deepcopy(data)
            obj = changed[endpoint]
            for p in path[:-1]:
                obj = obj[p]
            obj[path[-1]] = value
            with self.subTest(path=path), self.assertRaises(ValueError):
                hub.verify_remote(self.spec, changed.__getitem__)

    def test_single_request_no_secret_or_tools_in_payload(self):
        calls = []
        def send(request, timeout):
            calls.append(request)
            payload = json.loads(request.data)
            self.assertNotIn('secret-canary', request.data.decode())
            self.assertNotIn('tools', payload)
            self.assertEqual(request.full_url, hub.ENDPOINT)
            return io.BytesIO(json.dumps({'choices': [{'finish_reason': 'stop', 'message': {'content': 'secret-canary\nAUDIT_STATUS: COMPLETE'}}],
                                         'usage': {'prompt_tokens': 20, 'secret': 'secret-canary'}}).encode())
        result = hub.model_request({'files': [], 'identity': self.spec}, 'secret-canary', send)
        self.assertEqual(len(calls), 1)
        self.assertNotIn('secret-canary', json.dumps(result))
        self.assertEqual(result['status'], 'completed')
        def fail(*a, **kw):
            calls.append(None)
            raise TimeoutError()
        with self.assertRaises(TimeoutError):
            hub.model_request({}, 'secret-canary', fail)
        self.assertEqual(len(calls), 2)

    def test_reservation_pagination_and_uncertain_write(self):
        calls = []
        def get(path, **kw):
            calls.append((path, kw))
            if path.endswith('&page=1'):
                return [{}] * 100
            if path.endswith('&page=2'):
                return [{'user': {'type': 'Bot'}, 'body': hub.MARKER}]
            self.fail('Must not reserve twice')
        with self.assertRaises(ValueError):
            hub.reserve(get, '618', 'https://github.com/run')
        self.assertEqual(len(calls), 2)

    def test_real_git_snapshot_and_dry_runs(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)
            def git(*a):
                return subprocess.check_output(['git', *a], cwd=repo, stderr=subprocess.DEVNULL).decode().strip()
            git('init', '--quiet')
            git('config', 'user.email', 'test@example.com')
            git('config', 'user.name', 'test')
            (repo / 'src').mkdir()
            (repo / 'src/source.py').write_text('raise RuntimeError("MUST NEVER EXECUTE")\n')
            git('add', '.')
            git('commit', '-qm', 'fixture')
            sha, tree = git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')
            git('checkout', '--detach', sha)
            for repository in [hub.HOST, 'apotet/netops-academy', 'apotet/future-repo']:
                if git('remote'):
                    git('remote', 'remove', 'origin')
                git('remote', 'add', 'origin', f'https://github.com/{repository}.git')
                spec = {**self.spec, 'repository': repository, 'sha': sha, 'tree': tree, 'base': sha, 'paths': ['src']}
                bundle = hub.snapshot(spec, repo)
                self.assertEqual(len(bundle['files']), 1)
                self.assertIn('MUST NEVER EXECUTE', bundle['files'][0]['text'])
                with self.assertRaises(ValueError):
                    hub.snapshot({**spec, 'tree': 'f'*40}, repo)
                with self.assertRaises(ValueError):
                    hub.snapshot({**spec, 'sha': 'f'*40}, repo)
            (repo / 'src/source.py').write_text('dirty')
            with self.assertRaises(ValueError):
                hub.snapshot(spec, repo)

    def test_symlink_rejected_and_no_key_in_git_environment(self):
        with patch('central_audit.subprocess.check_output', return_value=b'') as call:
            with patch.dict(os.environ, {'ZHIPU_API_KEY': 'secret', 'GH_TOKEN': 'github-secret'}):
                hub.git(Path('/tmp'), 'status')
            self.assertNotIn('ZHIPU_API_KEY', call.call_args.kwargs['env'])
            self.assertNotIn('GH_TOKEN', call.call_args.kwargs['env'])

    def test_missing_key_payload_canary_and_redirect(self):
        for bundle, key in [({}, ''), ({'source': 'secret-canary'}, 'secret-canary')]:
            with self.assertRaises(ValueError):
                hub.model_request(bundle, key, lambda *a, **kw: self.fail('No HTTP call allowed'))
        with self.assertRaises(ValueError):
            hub.NoRedirect().redirect_request(None, None, 302, '', {}, 'https://elsewhere')

    def test_reservation_success_and_legacy_marker(self):
        calls = []
        def get(path, **kw):
            calls.append((path, kw))
            return []
        hub.reserve(get, '618', 'https://github.com/run')
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[1][1]['method'], 'POST')
        with self.assertRaises(ValueError):
            hub.reserve(lambda *a, **kw: [{'user': {'type': 'Bot'}, 'body': '<!-- opencode-paid-attempt-v1 -->'}], '615', 'run')

    def test_real_symlink_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)
            def git(*a):
                return subprocess.check_output(['git', *a], cwd=repo, stderr=subprocess.DEVNULL).decode().strip()
            git('init', '-q')
            git('config', 'user.email', 'test@example.com')
            git('config', 'user.name', 'test')
            (repo / 'source').symlink_to('/etc/passwd')
            git('add', '.')
            git('commit', '-qm', 'symlink fixture')
            sha, tree = git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')
            git('checkout', '--detach', sha)
            git('remote', 'add', 'origin', f'https://github.com/{hub.HOST}.git')
            with self.assertRaisesRegex(ValueError, 'Symlinks'):
                hub.snapshot({**self.spec, 'repository': hub.HOST, 'sha': sha, 'tree': tree,
                              'base': sha, 'paths': ['source']}, repo)

    def test_failure_replaces_stale_dry_run_without_secret_details(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp)
            (output / 'result.json').write_text('{"status":"dry_run","model_started":false}')
            error = hub.urllib.error.HTTPError('https://secret-url', 403, 'secret-message',
                                               {'Authorization': 'secret-header'}, None)
            with patch.object(hub, 'STAGE', 'target_reverify'), patch.object(hub, 'MODEL_MAY_HAVE_STARTED', False):
                result = hub.record_failure(error, output)
            self.assertEqual(result['status'], 'failed')
            self.assertEqual(result['stage'], 'target_reverify')
            self.assertEqual(result['http_status'], 403)
            self.assertIs(result['model_started'], False)
            self.assertNotIn('secret', (output / 'result.json').read_text())

    def test_model_transport_failure_stays_uncertain(self):
        with tempfile.TemporaryDirectory() as temp:
            with patch.object(hub, 'STAGE', 'model_request'), patch.object(hub, 'MODEL_MAY_HAVE_STARTED', True):
                result = hub.record_failure(TimeoutError('credential-canary'), Path(temp))
            self.assertEqual(result['model_started'], 'unknown')
            self.assertEqual(result['error_category'], 'timeout')
            self.assertNotIn('credential-canary', json.dumps(result))

    def test_preserve_real_incomplete_report_on_runner_failure(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp)
            previous = {'status': 'incomplete', 'report': 'REVIEW; dynamic checks UNVERIFIED', 'usage': {'total_tokens': 10}}
            (output / 'result.json').write_text(json.dumps(previous))
            with patch.object(hub, 'STAGE', 'result_write'):
                result = hub.record_failure(ValueError('untrusted text'), output)
            self.assertEqual(result['status'], 'incomplete')
            self.assertEqual(result['report'], previous['report'])
            self.assertEqual(result['usage'], previous['usage'])
            self.assertNotIn('untrusted text', json.dumps(result))


class LifecycleTests(unittest.TestCase):
    @contextmanager
    def lifecycle(self, live='true', terms='true', executable=False, missing_key=False,
                  fail_reservation=False, fail_model=False, diff_only=False):
        # Synthetic owner event is an offline fixture, never a real dispatch or gate bypass.
        # Both HTTP entry points are replaced; all credentials are canaries.
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            fixture, work, runner = [root / name for name in ('fixture', 'work', 'runner')]
            for path in (fixture, work, runner):
                path.mkdir()
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=fixture,
                                               stderr=subprocess.DEVNULL).decode().strip()
            git('init', '-q')
            git('config', 'user.name', 'test')
            git('config', 'user.email', 'test@example.com')
            (fixture / 'src').mkdir()
            (fixture / 'src/code.txt').write_text('static evidence; never executed\n')
            if executable:
                script = fixture / 'unused-script'
                script.write_text('#!/bin/sh\necho MUST_NOT_EXECUTE\n')
                script.chmod(0o755)
            git('add', '.')
            git('commit', '-qm', 'lifecycle fixture')
            if diff_only:
                code = fixture / 'src/code.txt'
                code.write_text('UNCHANGED_CANARY\nold changed line\nTAIL_CANARY\n')
                (fixture / 'src/untouched.txt').write_text('UNTOUCHED_FILE_CANARY\n')
                git('add', '.')
                git('commit', '-qm', 'diff-only base')
                base = git('rev-parse', 'HEAD')
                code.write_text('UNCHANGED_CANARY\nnew changed line\nTAIL_CANARY\n')
                git('commit', '-qam', 'diff-only head')
            sha, tree = git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD^{tree}')
            git('checkout', '--detach', sha)
            git('remote', 'add', 'origin', 'https://github.com/apotet/netops-academy.git')
            spec = dict(repository='apotet/netops-academy', ref='refs/pull/4/head',
                        sha=sha, tree=tree, pr=4, base=sha, paths=['src'],
                        adapter='zai-coding-plan', task='Offline lifecycle evidence only')
            if diff_only:
                spec.update(ref=sha, base=base, pr=0, paths=[], evidence='diff-only')
            task = {'user': {'id': hub.OWNER_ID},
                    'body': 'Central-Audit:\n```json\n' + json.dumps(spec) + '\n```'}
            (work / 'config').mkdir()
            (work / 'config/central-audit-repositories.json').write_text(json.dumps([spec['repository']]))
            event = root / 'event.json'
            event.write_text(json.dumps({'sender': {'id': hub.OWNER_ID},
                                        'inputs': {'issue': '621', 'live': live, 'ci_terms_confirmed': terms}}))
            env = dict(PATH=os.environ['PATH'], GITHUB_REPOSITORY=hub.HOST,
                       GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REF='refs/heads/main',
                       GITHUB_ACTOR='apotet', GITHUB_TRIGGERING_ACTOR='apotet',
                       GITHUB_RUN_ATTEMPT='1', GITHUB_EVENT_PATH=str(event),
                       GITHUB_RUN_ID='offline-fixture', RUNNER_TEMP=str(runner),
                       GH_TOKEN='github-canary')
            if not missing_key:
                env['ZHIPU_API_KEY'] = 'model-canary'
            state = SimpleNamespace(comments=[], requests=[], sends=[], work=work,
                                    checkout=runner / 'central-target', spec=spec)
            def json_response(obj):
                return io.BytesIO(json.dumps(obj).encode())
            def github(request, timeout):
                self.assertTrue(request.full_url.startswith('https://api.github.com/repos/apotet/'))
                self.assertEqual(timeout, 60)
                state.requests.append(request)
                path = hub.urllib.parse.urlsplit(request.full_url).path
                if path.endswith('/issues/621'):
                    return json_response(task)
                if path.endswith('/comments'):
                    if request.get_method() == 'POST':
                        if fail_reservation:
                            raise hub.urllib.error.HTTPError('https://credential-canary', 403,
                                                             'credential-canary', {}, None)
                        state.comments.append({'user': {'type': 'Bot'}, **json.loads(request.data)})
                        return json_response(state.comments[-1])
                    return json_response(state.comments)
                if '/commits/' in path:
                    return json_response({'sha': sha, 'commit': {'tree': {'sha': tree}},
                                          'parents': [{'sha': spec['base']}] if diff_only else []})
                if '/pulls/' in path:
                    return json_response({'state': 'open',
                        'head': {'repo': {'full_name': spec['repository']}, 'sha': sha},
                        'base': {'repo': {'full_name': spec['repository']}, 'sha': sha}})
                return json_response({'full_name': spec['repository'], 'owner': {'id': hub.OWNER_ID}, 'private': False})
            def model(request, timeout):
                state.sends.append(request)
                self.assertEqual(request.full_url, hub.ENDPOINT)
                self.assertNotIn('model-canary', request.data.decode())
                self.assertNotIn('github-canary', request.data.decode())
                self.assertEqual(len(state.comments), 1)  # durable reservation precedes mock send
                if fail_model:
                    raise TimeoutError('credential-canary')
                return json_response({'choices': [{'finish_reason': 'stop', 'message': {
                    'content': 'MOCK ONLY: REVIEW; dynamic checks UNVERIFIED\nAUDIT_STATUS: COMPLETE'}}],
                    'usage': {'total_tokens': 3}})
            original_git = hub.git
            def checkout(repo, *args):
                if args == ('init', '--quiet'):
                    shutil.copytree(fixture, repo, dirs_exist_ok=True)
                    return b''
                if args[:2] == ('remote', 'add') or args[0] in ('fetch', 'checkout'):
                    return b''  # local fixture copied above; never network/target execution
                return original_git(repo, *args)
            def invoke(mode):
                output = io.StringIO()
                with patch.object(sys, 'argv', ['runner', mode]), redirect_stdout(output):
                    code = hub.run_cli()
                self.assertNotIn('credential-canary', output.getvalue())
                return code
            state.invoke = invoke
            previous = Path.cwd()
            os.chdir(work)
            try:
                fixture_allow = {k: v for k, v in spec.items() if k != 'task'} if diff_only else hub.NET05_DIFF_ONLY
                with patch.dict(os.environ, env, clear=True), patch.object(hub, 'NET05_DIFF_ONLY', fixture_allow), \
                     patch.object(hub, 'git', side_effect=checkout), \
                     patch.object(hub.urllib.request, 'urlopen', side_effect=github), \
                     patch.object(hub.urllib.request, 'build_opener', return_value=SimpleNamespace(open=model)):
                    yield state
            finally:
                os.chdir(previous)
                # Restore fixture directory write permissions for TemporaryDirectory cleanup.
                for directory, dirs, names in os.walk(runner, followlinks=False):
                    Path(directory).chmod(0o755)
                    for name in names:
                        path = Path(directory) / name
                        if not path.is_symlink():
                            path.chmod(0o644)

    def test_full_prepare_then_mock_run_for_exact_boolean_and_string_confirmations(self):
        for value in ('true', True):
            with self.subTest(value=value), self.lifecycle(value, value) as state:
                self.assertEqual(state.invoke('prepare'), 0)
                self.assertEqual(len(state.sends), 0)
                self.assertEqual(len(state.comments), 0)
                self.assertEqual(state.invoke('run'), 0)
                self.assertEqual(len(state.sends), 1)
                self.assertEqual(len(state.comments), 1)
                result = json.loads((state.work / 'central-report/result.json').read_text())
                self.assertEqual(result['status'], 'completed')
                self.assertIn('MOCK ONLY', result['report'])
                # Existing reservation still rejects another invocation before mock send.
                self.assertEqual(state.invoke('run'), 1)
                self.assertEqual(len(state.sends), 1)
                self.assertEqual(len(state.comments), 1)

    def test_diff_only_full_lifecycle_sends_only_task_and_zero_context_patch(self):
        with self.lifecycle(diff_only=True) as state:
            self.assertEqual(state.invoke('prepare'), 0)
            report = state.work / 'central-report'
            self.assertEqual(json.loads((report / 'result.json').read_text()),
                             {'status': 'dry_run', 'model_started': False})
            bundle = hub.snapshot(state.spec, state.checkout)
            self.assertEqual(bundle['files'], [{'path': 'src/code.txt'}])
            self.assertEqual(state.sends, [])
            self.assertEqual(state.comments, [])
            self.assertEqual(state.invoke('run'), 0)
            self.assertEqual(len(state.sends), 1)
            payload = json.loads(state.sends[0].data)
            evidence = json.loads(payload['messages'][1]['content'])
            self.assertEqual(evidence, {'task': state.spec['task'], 'diff': bundle['diff']})
            self.assertNotIn('tools', payload)
            self.assertIn('diff --git a/src/code.txt b/src/code.txt', evidence['diff'])
            self.assertIn('@@ -2 +2 @@\n-old changed line\n+new changed line', evidence['diff'])
            for canary in ('UNCHANGED_CANARY', 'TAIL_CANARY', 'UNTOUCHED_FILE_CANARY', '4389bd3'):
                self.assertNotIn(canary, state.sends[0].data.decode())
            self.assertEqual(state.invoke('run'), 1)
            self.assertEqual(len(state.sends), 1)

    def test_diff_only_strips_git_hunk_heading_and_rejects_wrong_parent(self):
        spec = {**hub.NET05_DIFF_ONLY, 'task': 'Review'}
        with patch.object(hub, 'git', side_effect=[
            f"{spec['sha']} {spec['base']}\n".encode(), b'test.py\0',
            b'@@ -2 +2 @@ def UNCHANGED_CANARY():\n-old\n+new\n',
        ]):
            self.assertEqual(hub.diff_only(spec, Path('.'))['diff'], '@@ -2 +2 @@\n-old\n+new\n')
        with patch.object(hub, 'git', return_value=spec['sha'].encode()) as git:
            with self.assertRaises(ValueError):
                hub.diff_only(spec, Path('.'))
            self.assertEqual(git.call_count, 1)

    def test_false_and_truthy_impostors_never_reserve_or_send(self):
        for value in (False, 'false', 'True', 1, '1', 'yes', None):
            for live, terms in ((value, True), (True, value)):
                with self.subTest(live=live, terms=terms), self.lifecycle(live, terms) as state:
                    self.assertEqual(state.invoke('prepare'), 0)
                    self.assertEqual(state.invoke('run'), 1)
                    result = json.loads((state.work / 'central-report/result.json').read_text())
                    self.assertEqual(result['stage'], 'live_authorization')
                    self.assertIs(result['model_started'], False)
                    self.assertEqual(len(state.sends), 0)
                    self.assertEqual(len(state.comments), 0)

    def test_readonly_seal_preserves_executable_bits_and_clean_snapshot(self):
        with self.lifecycle(executable=True) as state:
            self.assertEqual(state.invoke('prepare'), 0)
            script = state.checkout / 'unused-script'
            self.assertEqual(script.stat().st_mode & 0o777, 0o555)
            self.assertFalse(state.checkout.stat().st_mode & 0o222)
            self.assertEqual(state.invoke('run'), 0)
            self.assertEqual(len(state.sends), 1)

    def test_reservation_http_failure_is_explicit_and_premodel(self):
        with self.lifecycle(fail_reservation=True) as state:
            self.assertEqual(state.invoke('prepare'), 0)
            self.assertEqual(state.invoke('run'), 1)
            result = json.loads((state.work / 'central-report/result.json').read_text())
            self.assertEqual(result['status'], 'failed')
            self.assertEqual(result['stage'], 'reservation')
            self.assertEqual(result['http_status'], 403)
            self.assertIs(result['model_started'], False)
            self.assertEqual(len(state.sends), 0)
            self.assertNotIn('credential-canary', json.dumps(result))

    def test_missing_key_proves_no_transport_send_but_keeps_reservation(self):
        with self.lifecycle(missing_key=True) as state:
            self.assertEqual(state.invoke('prepare'), 0)
            self.assertEqual(state.invoke('run'), 1)
            result = json.loads((state.work / 'central-report/result.json').read_text())
            self.assertEqual(result['stage'], 'model_request_validation')
            self.assertIs(result['model_started'], False)
            self.assertEqual(len(state.sends), 0)
            self.assertEqual(len(state.comments), 1)

    def test_mock_transport_timeout_is_uncertain_and_never_retried(self):
        with self.lifecycle(fail_model=True) as state:
            self.assertEqual(state.invoke('prepare'), 0)
            self.assertEqual(state.invoke('run'), 1)
            result = json.loads((state.work / 'central-report/result.json').read_text())
            self.assertEqual(result['stage'], 'model_transport')
            self.assertEqual(result['model_started'], 'unknown')
            self.assertEqual(len(state.sends), 1)
            self.assertEqual(len(state.comments), 1)
            self.assertNotIn('credential-canary', json.dumps(result))


if __name__ == '__main__':
    unittest.main()
