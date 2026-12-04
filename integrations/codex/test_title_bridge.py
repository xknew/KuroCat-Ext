import importlib.util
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

    def test_unknown_session_has_stable_short_identifier(self):
        result = bridge.enrich({'session_id': '01234567-abcd', 'hook_event_name': 'Stop'}, self.home)
        self.assertEqual(result['text'], '「会话 01234567」本轮回复完成')

    def test_notify_payload_and_tool_metadata_are_preserved(self):
        notify = bridge.enrich({'thread-id': 'chat-a', 'type': 'agent-turn-complete'}, self.home)
        self.assertEqual(notify['text'], '「修复登录接口」本轮回复完成')
        raw = {'session_id': 'chat-a', 'hook_event_name': 'PostToolUse', 'tool_name': 'exec', 'tool_response': {'ok': False}}
        result = bridge.enrich(raw, self.home)
        self.assertEqual(result['tool_response'], {'ok': False})
        self.assertIn('修复登录接口', result['text'])

    def test_missing_session_does_not_invent_identity(self):
        raw = {'hook_event_name': 'Stop'}
        self.assertEqual(bridge.enrich(raw, self.home), raw)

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
