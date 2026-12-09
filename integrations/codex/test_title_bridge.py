import importlib.util
import io
import json
import pathlib
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from contextlib import closing

MODULE = pathlib.Path(__file__).with_name('title_bridge.py')
spec = importlib.util.spec_from_file_location('title_bridge', MODULE)
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)


class TitleBridgeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.home = pathlib.Path(self.temp.name)
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('CREATE TABLE threads (id TEXT PRIMARY KEY, name TEXT, title TEXT)')
            db.executemany('INSERT INTO threads VALUES (?, ?, ?)', [
                ('chat-a', '修复登录接口', 'Original prompt'),
                ('chat-b', '修复登录接口', 'Another prompt'),
                ('chat-c', None, '整理需求文档'),
                ('untitled-chat', None, ''),
                ('01234567-aaaa', '正常聊天', ''),
            ])
            db.commit()

    def test_completed_bubble_names_chat_and_preserves_identity(self):
        raw = {'hook_event_name': 'Stop', 'session_id': 'chat-a'}
        result = bridge.enrich(raw, self.home)
        self.assertEqual(result['text'], '「修复登录接口」本轮回复完成')
        self.assertEqual(result['session'], 'chat-a')
        self.assertNotIn('text', raw)

    def test_identical_titles_remain_distinct_sessions(self):
        a = bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)
        b = bridge.enrich({'session_id': 'chat-b', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(a['text'], b['text'])
        self.assertNotEqual(a['session'], b['session'])

    def test_latest_renamed_title_is_read_without_restart(self):
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('UPDATE threads SET name = ? WHERE id = ?', ('登录模块验收', 'chat-a'))
            db.commit()
        self.assertIn('登录模块验收', bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)['text'])

    def test_index_fallback_when_database_missing(self):
        (self.home / 'state_5.sqlite').unlink()
        (self.home / 'session_index.jsonl').write_text('\n'.join([
            'invalid json',
            json.dumps({'id': 'chat-a', 'thread_name': '旧标题'}),
            json.dumps({'id': 'chat-a', 'thread_name': '最新标题'}),
        ]), encoding='utf-8')
        self.assertEqual(bridge.lookup_title('chat-a', self.home), '最新标题')

    def test_unregistered_completion_only_clears_for_hooks_and_notify(self):
        for raw in [
            {'session_id': '01234567-abcd', 'hook_event_name': 'Stop'},
            {'thread-id': '01234567-abcd', 'type': 'agent-turn-complete'},
        ]:
            with self.subTest(raw=raw):
                result = bridge.enrich(raw, self.home)
                self.assertEqual(result['status'], 'idle')
                self.assertNotIn('text', result)
                self.assertEqual(result['session'], '01234567-abcd')

    def test_unknown_active_sessions_remain_separate_and_visible(self):
        sessions = ['01234567-abcd', '01234567-bbbb', '01234567-cccc']
        results = [bridge.enrich({'session_id': sid, 'hook_event_name': 'PreToolUse'}, self.home) for sid in sessions]
        self.assertEqual([result['session'] for result in results], sessions)
        self.assertEqual([result['text'] for result in results], ['「会话 01234567」正在执行工具'] * 3)

    def test_unknown_prompt_and_permission_events_remain_visible(self):
        prompt = bridge.enrich({'session_id': 'new-prompt', 'hook_event_name': 'UserPromptSubmit'}, self.home)
        permission = bridge.enrich({'session_id': 'new-permission', 'hook_event_name': 'PermissionRequest'}, self.home)
        self.assertEqual(prompt['text'], '「会话 new-prom」正在处理')
        self.assertEqual(permission['text'], '「会话 new-perm」处理权限请求')

    def test_same_prefix_does_not_match_and_completion_only_clears(self):
        missing = bridge.enrich({'session_id': '01234567-bbbb', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(missing['status'], 'idle')
        self.assertNotIn('text', missing)
        result = bridge.enrich({'session_id': '01234567-aaaa', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「正常聊天」本轮回复完成')

    def test_registered_untitled_chat_has_stable_short_identifier(self):
        result = bridge.enrich({'session_id': 'untitled-chat', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「会话 untitled」本轮回复完成')

    def test_index_can_confirm_untitled_chat_without_database(self):
        (self.home / 'state_5.sqlite').unlink()
        (self.home / 'session_index.jsonl').write_text(json.dumps({'id': '01234567-abcd', 'thread_name': ''}), encoding='utf-8')
        result = bridge.enrich({'session_id': '01234567-abcd', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「会话 01234567」本轮回复完成')

    def test_index_can_supply_title_for_untitled_database_row(self):
        (self.home / 'session_index.jsonl').write_text(json.dumps({'id': 'untitled-chat', 'thread_name': '索引标题'}), encoding='utf-8')
        result = bridge.enrich({'session_id': 'untitled-chat', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「索引标题」本轮回复完成')

    def test_unavailable_sources_do_not_invent_completion(self):
        (self.home / 'state_5.sqlite').unlink()
        result = bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['status'], 'idle')
        self.assertNotIn('text', result)

    def test_corrupt_database_falls_back_to_index(self):
        (self.home / 'state_5.sqlite').write_bytes(b'not a database')
        (self.home / 'session_index.jsonl').write_text(json.dumps({'id': 'chat-a', 'thread_name': '索引标题'}), encoding='utf-8')
        self.assertEqual(bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)['text'], '「索引标题」本轮回复完成')

    def test_locked_database_falls_back_to_index(self):
        (self.home / 'session_index.jsonl').write_text(json.dumps({'id': 'chat-a', 'thread_name': '索引标题'}), encoding='utf-8')
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('BEGIN EXCLUSIVE')
            result = bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「索引标题」本轮回复完成')

    def test_locked_database_without_index_clears_unknown_completion(self):
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('BEGIN EXCLUSIVE')
            result = bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['status'], 'idle')
        self.assertNotIn('text', result)

    def test_id_only_schema_can_confirm_chat(self):
        (self.home / 'state_5.sqlite').unlink()
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('CREATE TABLE threads (id TEXT PRIMARY KEY)')
            db.execute('INSERT INTO threads VALUES (?)', ('untitled-chat',))
            db.commit()
        result = bridge.enrich({'session_id': 'untitled-chat', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「会话 untitled」本轮回复完成')

    def test_missing_id_column_falls_back_to_index(self):
        (self.home / 'state_5.sqlite').unlink()
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('CREATE TABLE threads (title TEXT)')
            db.commit()
        (self.home / 'session_index.jsonl').write_text(json.dumps({'id': 'chat-a', 'thread_name': '索引标题'}), encoding='utf-8')
        self.assertEqual(bridge.lookup_title('chat-a', self.home), '索引标题')

    def test_registration_during_short_retry_is_recognized(self):
        def register(_delay):
            with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
                db.execute('INSERT INTO threads VALUES (?, ?, ?)', ('new-chat', '新聊天', ''))
                db.commit()
        with patch('time.sleep', side_effect=register):
            result = bridge.enrich({'session_id': 'new-chat', 'hook_event_name': 'Stop'}, self.home)
        self.assertIsNotNone(result)
        self.assertEqual(result['text'], '「新聊天」本轮回复完成')

    def test_session_whitespace_is_normalized_before_lookup(self):
        result = bridge.enrich({'session_id': '  chat-a \n', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['session'], 'chat-a')
        self.assertEqual(result['text'], '「修复登录接口」本轮回复完成')

    def test_notify_payload_and_tool_metadata_are_preserved(self):
        notify = bridge.enrich({'thread-id': 'chat-a', 'type': 'agent-turn-complete'}, self.home)
        self.assertEqual(notify['text'], '「修复登录接口」本轮回复完成')
        raw = {'session_id': 'chat-a', 'hook_event_name': 'PostToolUse', 'tool_name': 'exec', 'tool_response': {'ok': False}, 'usage': {'total_tokens': 123}}
        result = bridge.enrich(raw, self.home)
        self.assertEqual(result['tool_response'], {'ok': False})
        self.assertEqual(result['usage'], {'total_tokens': 123})
        self.assertIn('修复登录接口', result['text'])

    def test_missing_session_is_filtered(self):
        raw = {'hook_event_name': 'Stop'}
        self.assertIsNone(bridge.enrich(raw, self.home))

    def test_main_forwards_clear_for_unconfirmed_completion(self):
        raw = {'session_id': '01234567-abcd', 'hook_event_name': 'Stop'}
        with patch.dict('os.environ', {'CODEX_HOME': str(self.home)}), patch('sys.stdin') as stdin, patch('sys.stdout', new_callable=io.StringIO) as stdout, patch.object(bridge, 'forward') as forward:
            stdin.buffer = io.BytesIO(json.dumps(raw).encode('utf-8'))
            bridge.main()
        self.assertEqual(forward.call_args.args[0], {
            'status': 'idle', 'session': '01234567-abcd', 'source': 'Codex', 'sound': False,
        })
        self.assertEqual(stdout.getvalue(), '{}\n')

    def test_main_forwards_unconfirmed_active_chat(self):
        raw = {'session_id': '01234567-abcd', 'hook_event_name': 'PreToolUse'}
        with patch.dict('os.environ', {'CODEX_HOME': str(self.home)}), patch('sys.stdin') as stdin, patch('sys.stdout', new_callable=io.StringIO) as stdout, patch.object(bridge, 'forward') as forward:
            stdin.buffer = io.BytesIO(json.dumps(raw).encode('utf-8'))
            bridge.main()
        self.assertEqual(forward.call_args.args[0]['session'], '01234567-abcd')
        self.assertEqual(forward.call_args.args[0]['text'], '「会话 01234567」正在执行工具')
        self.assertEqual(stdout.getvalue(), '{}\n')

    def test_main_forwards_registered_chat(self):
        raw = {'session_id': 'chat-a', 'hook_event_name': 'Stop'}
        with patch.dict('os.environ', {'CODEX_HOME': str(self.home)}), patch('sys.stdin') as stdin, patch('sys.stdout', new_callable=io.StringIO) as stdout, patch.object(bridge, 'forward') as forward:
            stdin.buffer = io.BytesIO(json.dumps(raw).encode('utf-8'))
            bridge.main()
        self.assertEqual(forward.call_args.args[0]['text'], '「修复登录接口」本轮回复完成')
        self.assertEqual(stdout.getvalue(), '{}\n')

    def test_long_multiline_title_is_compact(self):
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as db:
            db.execute('UPDATE threads SET name = ? WHERE id = ?', ('标题\n' * 80, 'chat-a'))
            db.commit()
        result = bridge.enrich({'session_id': 'chat-a', 'hook_event_name': 'Stop'}, self.home)
        self.assertLessEqual(len(result['text']), 72)
        self.assertNotIn('\n', result['text'])

    def test_forwarding_uses_utf8_and_only_loopback(self):
        with patch('urllib.request.urlopen') as call:
            call.return_value.__enter__.return_value.read.return_value = b'{}'
            bridge.forward({'text': '「登录」本轮回复完成'})
        request = call.call_args.args[0]
        self.assertEqual(request.full_url, 'http://127.0.0.1:27420/hook')
        self.assertIn('「登录」', request.data.decode('utf-8'))


if __name__ == '__main__':
    unittest.main()
