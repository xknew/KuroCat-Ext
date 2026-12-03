import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCodexThreadId } from '../src/agentCompanionNavigation.ts';

const id = '01a23aef-6827-7303-8dd6-5c17cc4d7a16';

test('Codex bubbles retain the exact UUID used by the desktop deep link', () => {
  assert.equal(resolveCodexThreadId(id, 'Codex'), id);
  assert.equal(resolveCodexThreadId(` ${id} `, ' codex '), id);
});

test('other clients and display names never become Codex navigation targets', () => {
  assert.equal(resolveCodexThreadId(id, 'Claude'), undefined);
  assert.equal(resolveCodexThreadId(id, undefined), undefined);
  assert.equal(resolveCodexThreadId('同名聊天', 'Codex'), undefined);
  assert.equal(resolveCodexThreadId(undefined, 'Codex'), undefined);
});

test('arbitrary URLs, commands and query parameters are rejected', () => {
  for (const value of [
    `codex://threads/${id}`, `${id}?prompt=run`, `${id}/new`,
    `${id}\u0000`, 'https://example.com', 'cmd.exe', '',
  ]) assert.equal(resolveCodexThreadId(value, 'Codex'), undefined, value);
});
