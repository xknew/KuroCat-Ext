import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createServer } from 'vite';

const { chromium } = await import(process.env.KUROCAT_PLAYWRIGHT_MODULE || 'playwright');
let vite, browser, page, origin;
const errors = [];
const ID = '01a23aef-6827-7303-8dd6-5c17cc4d7a16';
const SECOND = '01a23aef-6827-7303-8dd6-5c17cc4d7a17';
const fixture = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<div id="agent-bubble" class="agent-bubble-stack"></div>
<script type="module">
import '/src/pet.css';
import { AgentCompanionController } from '/src/agentCompanion.ts';
window.opened = [];
window.failOpen = false;
window.deferOpen = false;
window.pendingOpens = [];
window.controller = new AgentCompanionController({
  bubbleEl: document.querySelector('#agent-bubble'), getTarget: () => null,
  is3DTarget: () => false, allowSound: () => false,
  onOpenConversation: async (id) => {
    if (window.failOpen) throw new Error('simulated missing protocol');
    if (window.deferOpen) await new Promise((resolve) => window.pendingOpens.push(resolve));
    window.opened.push(id);
  },
});
</script></body></html>`;

before(async () => {
  vite = await createServer({
    server: { host: '127.0.0.1', port: 0, strictPort: false },
    plugins: [{ name: 'navigation-test-fixture', configureServer(server) {
      server.middlewares.use('/__navigation_test', async (req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(await server.transformIndexHtml('/__navigation_test', fixture));
      });
    } }],
  });
  await vite.listen();
  origin = `http://127.0.0.1:${vite.httpServer.address().port}/__navigation_test`;
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.KUROCAT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  });
  page = await browser.newPage({ viewport: { width: 420, height: 440 } });
  page.on('pageerror', (error) => errors.push(error.message));
});
after(async () => { await browser?.close(); await vite?.close(); });
beforeEach(async () => {
  await page.goto(origin);
  await page.waitForFunction(() => window.controller);
  await page.mouse.move(0, 430);
  await page.clock.install();
});

async function bubble(id = ID, overrides = {}) {
  await page.evaluate(({ id, overrides }) => window.controller.handleEvent({
    kind: 'status', status: 'done', source: 'Codex', session: id,
    text: '「同名聊天」本轮回复完成', sound: false, ttlMs: 1200, ...overrides,
  }), { id, overrides });
}

test('same-title chats stay separate and other clients remain noninteractive', async () => {
  await bubble(); await bubble(SECOND); await bubble('another', { source: 'Claude' });
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 2);
  assert.equal(await page.locator('.agent-bubble').count(), 3);
  assert.equal(await page.locator('.agent-bubble:not([data-thread-id])').evaluate((el) => getComputedStyle(el).pointerEvents), 'none');
});

test('click dismisses only the opened completion; stale fallback is ignored and keyboard also dismisses', async () => {
  await bubble(); await bubble(SECOND);
  await page.locator(`[data-thread-id="${ID}"]`).click();
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await page.locator(`[data-thread-id="${ID}"]`).count(), 0);
  await page.locator(`[data-thread-id="${SECOND}"]`).press('Enter');
  assert.deepEqual(await page.evaluate(() => window.opened), [ID, SECOND]);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('hover pauses expiry across incoming status updates and leaving resumes it', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.locator(`[data-thread-id="${ID}"]`).hover();
  await page.clock.fastForward(2000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await bubble(ID, { status: 'working', autoType: false });
  await page.clock.fastForward(2000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.mouse.move(0, 430);
  await page.clock.fastForward(1400);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('removed and privacy-hidden bubbles cannot be activated by stale native events', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.evaluate(() => window.controller.setPrivacyMode(true));
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), []);
  await page.evaluate(() => window.controller.setPrivacyMode(false));
  await bubble(ID, { status: 'idle', text: undefined });
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), []);
});

test('completed bubbles remain after long delays and pointer exit until a successful click', async () => {
  await bubble();
  await page.locator(`[data-thread-id="${ID}"]`).hover();
  await page.mouse.move(0, 430);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('keyboard focus keeps a bubble available until focus moves away', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => el === document.activeElement), true);
  await page.clock.fastForward(2000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.keyboard.press('Tab');
  await page.clock.fastForward(1500);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('failed system navigation leaves a retryable bubble with a useful error', async () => {
  await bubble();
  await page.evaluate(() => { window.failOpen = true; });
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.match(await page.locator(`[data-thread-id="${ID}"]`).getAttribute('title'), /无法打开对话/);
  await page.mouse.move(0, 430);
  await page.clock.fastForward(60_000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.evaluate(() => { window.failOpen = false; });
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
  assert.deepEqual(errors, []);
});

test('empty idle and clear events do not discard an unread completion', async () => {
  await bubble();
  await bubble(ID, { status: 'idle', text: undefined });
  await bubble(ID, { kind: 'bubble', text: undefined });
  await page.clock.fastForward(60_000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
});

test('working bubbles stay visible after navigation and completion cancels their old expiry', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await bubble();
  await page.mouse.move(0, 430);
  await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => el.blur());
  await page.clock.fastForward(60_000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
});

test('other clients retain their ordinary completion timeout', async () => {
  await bubble('claude-session', { source: 'Claude' });
  await page.clock.fastForward(1500);
  await page.clock.fastForward(200);
  assert.equal(await page.locator('.agent-bubble').count(), 0);
});

test('more than twelve unread completions queue without eviction and appear as earlier ones are read', async () => {
  const ids = Array.from({ length: 16 }, (_, i) => `01a23aef-6827-7303-8dd6-${i.toString(16).padStart(12, '0')}`);
  for (const id of ids) await bubble(id);
  assert.equal(await page.evaluate(() => window.controller.getActiveSessionCount()), 16);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 4);
  for (const id of ids) {
    const pill = page.locator(`[data-thread-id="${id}"]`);
    assert.equal(await pill.count(), 1, 'unread completions must be available in arrival order');
    await pill.click();
  }
  assert.deepEqual(await page.evaluate(() => window.opened), ids);
  assert.equal(await page.evaluate(() => window.controller.getActiveSessionCount()), 0);
});

test('a late navigation result cannot dismiss a newer completion for the same chat', async () => {
  await page.evaluate(() => { window.deferOpen = true; });
  await bubble();
  await page.locator(`[data-thread-id="${ID}"]`).click();
  await page.clock.fastForward(700);
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.equal(await page.evaluate(() => window.pendingOpens.length), 1, 'one system open may be in flight per chat');
  await bubble(ID, { status: 'working', autoType: false });
  await bubble(ID, { text: '下一轮已完成' });
  await page.evaluate(() => window.pendingOpens.shift()());
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.evaluate(() => { window.deferOpen = false; });
  await page.clock.fastForward(700);
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});
