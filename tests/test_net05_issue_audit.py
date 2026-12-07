import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import central_audit as core
import net05_issue_audit as route


class ControllerTests(unittest.TestCase):
    user = {'id': core.OWNER_ID, 'type': 'User', 'login': 'apotet'}
    env = {'GITHUB_REPOSITORY': core.HOST, 'GITHUB_EVENT_NAME': 'issue_comment',
           'GITHUB_REF': 'refs/heads/main', 'GITHUB_ACTOR': 'apotet',
           'GITHUB_TRIGGERING_ACTOR': 'apotet', 'GITHUB_RUN_ATTEMPT': '1',
           'GITHUB_RUN_ID': 'offline-fixture'}

    def event(self, body):
        return {'action': 'created', 'sender': dict(self.user),
                'issue': {'number': 648, 'state': 'open', 'title': route.TITLE + 'fixture', 'user': dict(self.user)},
                'comment': {'body': body, 'user': dict(self.user)}}

    def test_strict_event_gate(self):
        event = self.event(route.DRY)
        self.assertEqual(route.event_request(event, self.env), (648, None))
        for field, value in [('GITHUB_REPOSITORY', 'apotet/netops-academy-mirror'),
                             ('GITHUB_REF', 'refs/heads/other'), ('GITHUB_RUN_ATTEMPT', '2'),
                             ('GITHUB_TRIGGERING_ACTOR', 'someone')]:
            with self.assertRaises(ValueError):
                route.event_request(event, {**self.env, field: value})
        for section, field, value in [('issue', 'pull_request', {'url': 'pr'}),
                                      ('issue', 'state', 'closed'), ('issue', 'title', 'another issue'),
                                      ('comment', 'body', route.DRY + '\n'),
                                      ('comment', 'body', '/central-net05 run ' + '0'*64),
                                      ('comment', 'user', {**self.user, 'id': 42}),
                                      ('issue', 'user', {**self.user, 'type': 'Bot'}),
                                      ('sender', 'login', 'someone')]:
            altered = copy.deepcopy(event)
            altered[section][field] = value
            with self.subTest(section=section, field=field), self.assertRaises(ValueError):
                route.event_request(altered, self.env)
        with self.assertRaises(ValueError):
            route.event_request({**event, 'action': 'edited'}, self.env)
        self.assertEqual(route.event_request(self.event('/central-net05 run ' + 'a'*64 +
                                                       ' confirm-ci-terms'), self.env), (648, 'a'*64))

    def test_reusable_scope_never_enables_full_sources_or_other_repos(self):
        spec = dict(core.NET05_DIFF_ONLY, ref='a'*40, sha='a'*40, tree='b'*40, base='c'*40,
                    task='Review this diff')
        def parse(s, reusable):
            return core.parse_task({'user': self.user, 'body': self.block(s)}, [], reusable_mirror=reusable)
        self.assertEqual(parse(spec, True), spec)
        with self.assertRaises(ValueError):
            parse(spec, False)
        for key, value in [('repository', core.HOST), ('paths', ['src']), ('pr', 5),
                           ('ref', 'refs/heads/main'), ('base', spec['sha']), ('tree', 'bad'),
                           ('evidence', 'full-source'), ('adapter', 'kimi')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                parse({**spec, key: value}, True)

    def test_metadata_uses_builtin_token_for_exact_public_gets_only(self):
        spec = dict(core.NET05_DIFF_ONLY, task='Review')
        prefix = '/repos/' + spec['repository']

        def verify(_spec, get):
            get(prefix)
            get(prefix + '/commits/' + spec['ref'])
            for other in (prefix + '/issues', prefix + '/commits/' + '0'*40,
                          '/repos/apotet/netops', 'https://other.test/'):
                with self.assertRaises(ValueError):
                    get(other)

        with patch.object(core, 'verify_remote', side_effect=verify), patch.object(core, 'api') as api:
            route.target_metadata(spec, 'builtin-gh-test-token')
            self.assertEqual(api.call_count, 2)
            for call in api.call_args_list:
                self.assertEqual(call.kwargs, {'token': 'builtin-gh-test-token', 'no_redirect': True})
            with self.assertRaises(ValueError):
                route.target_metadata(spec, '')

    @staticmethod
    def block(spec):
        return 'Central-Audit:\n```json\n' + json.dumps(spec) + '\n```'

    def test_two_stage_lifecycle_seals_exact_patch_and_excludes_secret_on_dry_run(self):
        spec = dict(core.NET05_DIFF_ONLY, task='Review')
        bundle = {'identity': spec, 'diff': 'diff --git a/test b/test\n@@ -1 +1 @@\n-old\n+new\n',
                  'files': [{'path': 'test'}]}
        digest = route.digest_for(bundle)
        bot = {'login': 'github-actions[bot]', 'type': 'Bot'}
        comments, sent = [], []
        task = {**self.event(route.DRY)['issue'], 'body': self.block(spec)}

        def api(path, token='', method='GET', body=None, **_kwargs):
            if path.endswith('/issues/648') and method == 'GET':
                return task
            if '/comments' in path:
                if method == 'POST':
                    comments.append({**body, 'user': bot})
                    return {}
                return comments
            raise AssertionError(path)

        def model(evidence, key):
            self.assertEqual(evidence, bundle)
            self.assertEqual(key, 'mock-key')
            self.assertIn(core.MARKER, comments[-1]['body'])
            sent.append(True)
            return {'status': 'completed', 'report': 'MOCK ONLY'}

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            exec_dir = root / 'runner'
            exec_dir.mkdir()
            eventfile, output = root / 'event.json', root / 'output.txt'
            env = {**self.env, 'GITHUB_EVENT_PATH': str(eventfile),
                   'RUNNER_TEMP': str(exec_dir), 'GITHUB_OUTPUT': str(output), 'GH_TOKEN': 'mock-git-token'}
            def invoke(command, phase, key=None):
                eventfile.write_text(json.dumps(self.event(command)))
                with patch.dict(os.environ, {**env, **({'ZHIPU_API_KEY': key} if key else {})}, clear=True), \
                     patch.object(sys, 'argv', ['net05_issue_audit', phase]):
                    route.main()

            cwd = Path.cwd()
            os.chdir(root)
            try:
                with patch.object(core, 'api', side_effect=api), patch.object(core, 'verify_remote'), \
                     patch.object(core, 'git') as git, patch.object(core, 'snapshot', return_value=bundle), \
                     patch.object(core, 'seal_checkout'), patch.object(core, 'model_request', side_effect=model):
                    invoke(route.DRY, 'prepare')
                    self.assertTrue(comments[-1]['body'].startswith(route.marker(digest)))
                    self.assertEqual(sent, [])
                    self.assertEqual(json.loads(Path('central-report/result.json').read_text()),
                                     {'status': 'dry_run', 'model_started': False})
                    self.assertTrue(any(c.args[1:3] == ('merge-base', '--is-ancestor') for c in git.call_args_list))
                    launch = '/central-net05 run ' + digest + ' confirm-ci-terms'
                    with self.assertRaises(ValueError):
                        invoke('/central-net05 run ' + '0'*64 + ' confirm-ci-terms', 'run', 'mock-key')
                    comments[0]['user'] = {'type': 'User', 'login': 'apotet'}
                    with self.assertRaises(ValueError):
                        invoke(launch, 'run', 'mock-key')
                    self.assertFalse(output.exists())
                    self.assertEqual(sent, [])
                    comments[0]['user'] = bot
                    (exec_dir / 'net05-target').rmdir()
                    invoke(launch, 'prepare')
                    self.assertEqual(output.read_text(), 'live=true\n')
                    invoke(launch, 'run', 'mock-key')
                    self.assertEqual(len(sent), 1)
                    with self.assertRaises(ValueError):
                        invoke(launch, 'run', 'mock-key')
                    self.assertEqual(len(sent), 1)
            finally:
                os.chdir(cwd)
