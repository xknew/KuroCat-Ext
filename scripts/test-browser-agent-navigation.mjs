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
window.controller = new AgentCompanionController({
  bubbleEl: document.querySelector('#agent-bubble'), getTarget: () => null,
  is3DTarget: () => false, allowSound: () => false,
  onOpenConversation: async (id) => {
    if (window.failOpen) throw new Error('simulated missing protocol');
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

test('mouse click and native fallback open the exact chat only once; keyboard also works', async () => {
  await bubble(ID, { ttlMs: 10000 });
  await page.locator(`[data-thread-id="${ID}"]`).click();
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  await page.clock.fastForward(700);
  await page.locator(`[data-thread-id="${ID}"]`).press('Enter');
  assert.deepEqual(await page.evaluate(() => window.opened), [ID, ID]);
});

test('hover pauses expiry across incoming status updates and leaving resumes it', async () => {
  await bubble();
  await page.locator(`[data-thread-id="${ID}"]`).hover();
  await page.clock.fastForward(2000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await bubble();
  await page.clock.fastForward(2000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 1);
  await page.mouse.move(0, 430);
  await page.clock.fastForward(1400);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('removed and privacy-hidden bubbles cannot be activated by stale native events', async () => {
  await bubble();
  await page.evaluate(() => window.controller.setPrivacyMode(true));
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), []);
  await page.evaluate(() => window.controller.setPrivacyMode(false));
  await bubble(ID, { status: 'idle', text: undefined });
  await page.evaluate((id) => window.controller.activateConversation(id), ID);
  assert.deepEqual(await page.evaluate(() => window.opened), []);
});

test('mouse activation does not pin a completed bubble after the pointer leaves', async () => {
  await bubble();
  await page.locator(`[data-thread-id="${ID}"]`).click();
  await page.mouse.move(0, 430);
  await page.clock.fastForward(1500);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('keyboard focus keeps a bubble available until focus moves away', async () => {
  await bubble();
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
  await page.evaluate(() => { window.failOpen = false; });
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.deepEqual(errors, []);
});
