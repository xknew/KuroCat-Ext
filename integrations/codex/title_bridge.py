"""Add local Codex chat titles to KuroCat lifecycle bubbles. Standard library only."""

import json
import os
import pathlib
import re
import sqlite3
import sys
import time
import unicodedata
import urllib.request
from contextlib import closing

ENDPOINT = 'http://127.0.0.1:27420/hook'
MAX_INPUT = 512 * 1024


def compact_title(value):
    if not isinstance(value, str):
        return ''
    value = ''.join(' ' if unicodedata.category(char).startswith('C') else char for char in value)
    value = ' '.join(value.split())
    return value if len(value) <= 18 else value[:17] + '…'


def lookup_title(session_id, codex_home):
    """Return a registered chat's title (possibly empty), or None if unconfirmed.

    Missing rows and unavailable sources both lack positive identity evidence;
    neither should create a bubble. Read-only SQLite falls back to the index.
    """
    home = pathlib.Path(codex_home)
    found = False
    databases = []
    for path in home.glob('state_*.sqlite'):
        match = re.fullmatch(r'state_(\d+)\.sqlite', path.name)
        if match:
            databases.append((int(match.group(1)), path))
    for _, path in sorted(databases, reverse=True):
        try:
            with closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True, timeout=0.15)) as db:
                columns = {row[1] for row in db.execute('PRAGMA table_info(threads)')}
                fields = [field for field in ('name', 'title') if field in columns]
                if 'id' not in columns:
                    continue
                row = db.execute('SELECT ' + ', '.join(['id'] + fields) + ' FROM threads WHERE id = ?', (session_id,)).fetchone()
                if row is not None:
                    found = True
                    for value in row[1:]:
                        title = compact_title(value)
                        if title:
                            return title
        except (sqlite3.Error, OSError):
            continue
    try:
        # Bound work even when the index has accumulated years of sessions.
        with (home / 'session_index.jsonl').open('rb') as index:
            size = index.seek(0, 2)
            offset = max(0, size - 8 * 1024 * 1024)
            index.seek(offset)
            if offset:
                index.readline()
            lines = index.read().decode('utf-8-sig', errors='replace').splitlines()
        for line in reversed(lines):
            try:
                entry = json.loads(line)
                if entry.get('id') == session_id:
                    found = True
                    title = compact_title(entry.get('thread_name'))
                    if title:
                        return title
            except (ValueError, AttributeError):
                continue
    except OSError:
        pass
    return '' if found else None


def enrich(raw, codex_home):
    result = dict(raw)
    session_id = next((raw[key].strip() for key in (
        'session_id', 'thread_id', 'thread-id', 'sessionId', 'threadId',
        'conversation_id', 'conversationId', 'session',
    ) if isinstance(raw.get(key), str) and raw[key].strip()), '')
    if not session_id:
        return None
    event = str(raw.get('hook_event_name') or raw.get('hookEventName') or raw.get('type') or raw.get('event') or '').lower()
    title = lookup_title(session_id, codex_home)
    if title is None:
        # Give a newly created chat one short opportunity to reach local state.
        # No cross-event cache: renames and newly registered chats stay visible.
        time.sleep(0.05)
        title = lookup_title(session_id, codex_home)
    if title is None:
        if event in {'stop', 'agent-turn-complete'}:
            # Unknown completion IDs must clear any transient working bubble,
            # but must not create a persistent, unopenable completion reminder.
            return {'status': 'idle', 'session': session_id, 'source': 'Codex', 'sound': False}
        # Keep in-flight and permission events visible even when registration
        # lags or the client exposes an ephemeral runtime ID. Completion clears it.
        title = '会话 ' + compact_title(session_id[:8])
    title = title or '会话 ' + compact_title(session_id[:8])
    stages = {
        'stop': '本轮回复完成',
        'agent-turn-complete': '本轮回复完成',
        'userpromptsubmit': '正在处理',
        'pretooluse': '正在执行工具',
        'posttooluse': '工具状态更新',
        'permissionrequest': '处理权限请求',
    }
    # Preserve identity and the original lifecycle/tool fields so KuroCat retains
    # its normal status, error detection, and per-session ordering behavior.
    result['session'] = session_id
    result['source'] = 'Codex'
    if event in stages:
        result['text'] = '「' + title + '」' + stages[event]
    return result


def forward(payload):
    body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
    request = urllib.request.Request(ENDPOINT, data=body, headers={
        'Content-Type': 'application/json; charset=utf-8',
    }, method='POST')
    with urllib.request.urlopen(request, timeout=0.8) as response:
        response.read()


def main():
    try:
        data = sys.stdin.buffer.read(MAX_INPUT + 1)
        if not data or len(data) > MAX_INPUT:
            return
        raw = json.loads(data.decode('utf-8-sig'))
        if not isinstance(raw, dict):
            return
        home = pathlib.Path(os.environ.get('CODEX_HOME') or pathlib.Path.home() / '.codex')
        payload = enrich(raw, home)
        if payload is not None:
            forward(payload)
    except (ValueError, OSError, sqlite3.Error):
        # A missing/stopped desktop pet must never fail or delay the user's task.
        pass
    finally:
        print('{}')


if __name__ == '__main__':
    main()
