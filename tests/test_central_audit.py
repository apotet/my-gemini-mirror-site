import copy
import io
import json
import os
from pathlib import Path
import subprocess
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


if __name__ == '__main__':
    unittest.main()
