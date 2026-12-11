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
import { AgentCompanionController, computeAgentBubbleAnchor } from '/src/agentCompanion.ts';
window.computeAnchor = computeAgentBubbleAnchor;
window.opened = [];
window.failOpen = false;
window.deferOpen = false;
window.pendingOpens = [];
window.controller = new AgentCompanionController({
  bubbleEl: document.querySelector('#agent-bubble'), getTarget: () => window.target || null,
  is3DTarget: () => false, allowSound: () => false,
  isTypingBlocked: () => Boolean(window.typingBlocked),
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

test('localized built-in text and custom chat titles keep their exact navigation identities', async () => {
  await page.evaluate(async () => {
    const { setActiveLocaleAsync } = await import('/src/i18n.ts');
    await setActiveLocaleAsync('en-US');
  });
  await bubble(ID, { status: 'working', text: '写代码中…', autoType: false });
  const first = page.locator(`[data-thread-id="${ID}"]`);
  assert.match(await first.textContent(), /Writing code…/);
  await bubble(SECOND, { text: '「写代码中…」修复收藏' });
  assert.match(await page.locator(`[data-thread-id="${SECOND}"]`).textContent(), /「写代码中…」修复收藏/);

  await bubble(ID, { text: '任务完成！' });
  assert.match(await first.textContent(), /Task complete!/);
  await page.clock.fastForward(10_000);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 2);
  await first.click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await page.locator(`[data-thread-id="${SECOND}"]`).count(), 1);
  await page.locator(`[data-thread-id="${SECOND}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID, SECOND]);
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
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 7);
  for (const id of ids) {
    const pill = page.locator(`[data-thread-id="${id}"]`);
    assert.equal(await pill.count(), 1, 'unread completions must be available in arrival order');
    await pill.click();
  }
  assert.deepEqual(await page.evaluate(() => window.opened), ids);
  assert.equal(await page.evaluate(() => window.controller.getActiveSessionCount()), 0);
});

test('three active chats stay visible beside four unread completion reminders', async () => {
  const unreadIds = Array.from({ length: 4 }, (_, i) => `02a23aef-6827-7303-8dd6-${(i + 1).toString(16).padStart(12, '0')}`);
  const workingIds = Array.from({ length: 3 }, (_, i) => `03a23aef-6827-7303-8dd6-${(i + 1).toString(16).padStart(12, '0')}`);
  for (const id of unreadIds) await bubble(id);
  for (const id of workingIds) await bubble(id, { status: 'working', autoType: false, ttlMs: 60_000 });

  const visibleIds = await page.locator('.agent-bubble[data-thread-id]').evaluateAll((els) => els.map((el) => el.dataset.threadId));
  assert.equal(visibleIds.length, 7);
  for (const id of [...unreadIds, ...workingIds]) assert.ok(visibleIds.includes(id), `expected visible chat ${id}`);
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

test('ordinary status updates reuse their pill without replaying entry animation', async () => {
  await bubble('ordinary-session', { source: 'Claude', status: 'working', autoType: false });
  await page.locator('.agent-bubble').evaluate((el) => { window.previousPill = el; });
  await bubble('ordinary-session', { source: 'Claude', status: 'thinking', text: '正在检查', autoType: false });
  assert.equal(await page.locator('.agent-bubble').evaluate((el) => el === window.previousPill), true);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('one Codex chat keeps its pill while status and title change', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => { window.previousPill = el; });
  await bubble(ID, { text: '更新后的聊天标题' });
  assert.equal(await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => el === window.previousPill), true);
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
});

test('a displaced hovered chat releases its timer and cannot become another chat', async () => {
  await bubble(ID, { status: 'working', autoType: false });
  await page.locator(`[data-thread-id="${ID}"]`).hover();
  await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => { window.previousPill = el; });
  for (let i = 0; i < 7; i++) {
    await bubble(`01a23aef-6827-7303-8dd6-${(i + 50).toString(16).padStart(12, '0')}`,
      { status: 'working', autoType: false, ttlMs: 60_000 });
  }
  assert.equal(await page.evaluate(() => window.previousPill.isConnected), false);
  await page.evaluate(() => window.previousPill.click());
  assert.deepEqual(await page.evaluate(() => window.opened), []);
  await page.mouse.move(0, 430);
  await page.clock.fastForward(1500);
  assert.equal(await page.evaluate(() => window.controller.getActiveSessionCount()), 7);
});

test('ordinary recycled nodes never acquire a different Codex navigation identity', async () => {
  await bubble('ordinary-session', { source: 'Claude', status: 'working', autoType: false, ttlMs: 60_000 });
  await page.locator('.agent-bubble').evaluate((el) => { window.previousPill = el; });
  for (let i = 0; i < 7; i++) {
    await bubble(`01a23aef-6827-7303-8dd6-${(i + 60).toString(16).padStart(12, '0')}`,
      { status: 'working', autoType: false, ttlMs: 60_000 });
  }
  assert.equal(await page.evaluate(() => window.previousPill.isConnected), false);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 7);
  assert.equal(await page.evaluate(() => window.previousPill.dataset.threadId), undefined);
});

test('leaving Codex pills lose mouse and keyboard navigation immediately', async () => {
  await bubble();
  await page.locator(`[data-thread-id="${ID}"]`).evaluate((el) => { window.previousPill = el; });
  await bubble(SECOND);
  await page.locator(`[data-thread-id="${ID}"]`).click();
  assert.equal(await page.evaluate(() => window.previousPill.hasAttribute('data-thread-id')), false);
  assert.equal(await page.evaluate(() => window.previousPill.hasAttribute('tabindex')), false);
  await page.evaluate(() => {
    window.previousPill.click();
    window.previousPill.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await page.locator(`[data-thread-id="${SECOND}"]`).count(), 1);
});

test('bubble anchors clear progressively taller headwear across breeds and edge modes', async () => {
  const results = await page.evaluate(() => {
    const rows = [];
    for (const catBreed of ['black', 'dafeiyu', 'naiwa']) {
      for (const is3D of [false, true]) {
        for (const peekEdge of ['none', 'left', 'right']) {
          rows.push(['none', 'crown', 'hat', 'tall'].map((headwear) => window.computeAnchor({
            stageHeight: 440, peekEdge, is3D, keyboardLayout: '98',
            headphonesOn: false, catBreed, headwear,
          })));
        }
      }
    }
    return rows;
  });
  for (const row of results) {
    for (let i = 1; i < row.length; i++) {
      assert.ok(row[i].desiredBottomPx > row[i - 1].desiredBottomPx);
      assert.ok(row[i].builtInHeadroomPx < row[i - 1].builtInHeadroomPx);
    }
  }
});

test('a tall hat on Naiwa requests room above the original stage instead of clipping', async () => {
  const anchor = await page.evaluate(() => window.computeAnchor({
    stageHeight: 440, peekEdge: 'none', is3D: true, keyboardLayout: '65',
    headphonesOn: false, catBreed: 'naiwa', headwear: 'tall',
  }));
  assert.ok(anchor.builtInHeadroomPx < 0);
  assert.ok(anchor.desiredBottomPx > 440);
});

test('usage metadata remains inside the clickable completion and opens the correct chat', async () => {
  await bubble(ID, { cost: 0.12, currency: 'USD', inputTokens: 1200, outputTokens: 300 });
  const pill = page.locator(`[data-thread-id="${ID}"]`);
  const meta = pill.locator('.agent-bubble-meta');
  await meta.waitFor({ state: 'visible', timeout: 3000 });
  assert.match(await meta.innerText(), /\$0\.12.*1\.5k tok/);
  const outer = await pill.boundingBox();
  const inner = await meta.boundingBox();
  assert.ok(inner.y >= outer.y && inner.y + inner.height <= outer.y + outer.height);
  await page.mouse.move(0, 430);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await meta.click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
  assert.equal(await pill.count(), 0);
});

test('usage changes and clearing keep the same Codex identity and resize the pill', async () => {
  await bubble(ID, { status: 'thinking', autoType: false });
  const pill = page.locator(`[data-thread-id="${ID}"]`);
  await pill.evaluate((el) => { window.previousPill = el; });
  const single = await pill.boundingBox();
  await bubble(ID, { status: 'thinking', inputTokens: 1200, outputTokens: 300 });
  await pill.locator('.agent-bubble-meta').waitFor({ state: 'visible', timeout: 3000 });
  const double = await pill.boundingBox();
  assert.ok(double.height > single.height);
  await bubble(ID, { status: 'thinking' });
  assert.equal(await pill.evaluate((el) => el === window.previousPill), true);
  assert.equal(await pill.locator('.agent-bubble-meta').innerText(), '');
  assert.ok((await pill.boundingBox()).height < double.height);
  await bubble(ID, { cost: 0.25, currency: 'USD' });
  await pill.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
});

test('ordinary same-text bubbles with different usage do not collapse into one group', async () => {
  await bubble('sess_aaaa', { source: 'Claude', cost: 0.1, currency: 'USD' });
  await bubble('sess_bbbb', { source: 'Claude', cost: 0.2, currency: 'USD' });
  assert.equal(await page.locator('.agent-bubble').count(), 2);
  assert.deepEqual((await page.locator('.agent-bubble-meta').allTextContents()).sort(), ['$0.10', '$0.20']);
  assert.equal(await page.locator('.agent-bubble[data-thread-id]').count(), 0);
});

test('usage is retained for action and idle messages without losing navigation', async () => {
  await bubble(ID, { kind: 'action', action: 'happy', cost: 0.1, currency: 'USD' });
  const pill = page.locator(`[data-thread-id="${ID}"]`);
  await pill.locator('.agent-bubble-meta').waitFor({ state: 'visible', timeout: 3000 });
  assert.equal(await pill.locator('.agent-bubble-meta').innerText(), '$0.10');
  await bubble(ID, { status: 'idle', text: '会话待命', cost: 0.2, currency: 'USD' });
  assert.equal(await pill.locator('.agent-bubble-meta').innerText(), '$0.20');
  await pill.click();
  assert.deepEqual(await page.evaluate(() => window.opened), [ID]);
});

async function installThinkingTarget() {
  await page.evaluate(() => {
    window.thinking = false;
    window.target = {
      onKeyDown() {}, onKeyUp() {}, triggerCuriousDemo() {},
      triggerCrossDemo() {}, triggerSleepDemo() {},
      setThinkingMode(active) { window.thinking = active; },
    };
  });
}

test('thinking yields to real input and stops on completion while the reminder persists', async () => {
  await installThinkingTarget();
  await bubble(ID, { status: 'thinking', autoType: false, ttlMs: 60_000 });
  assert.equal(await page.evaluate(() => window.thinking), true);
  await page.evaluate(() => window.controller.notifyRealUserInput());
  assert.equal(await page.evaluate(() => window.thinking), false);
  await page.clock.fastForward(2500);
  assert.equal(await page.evaluate(() => window.thinking), true);
  await bubble(ID, { cost: 0.1 });
  assert.equal(await page.evaluate(() => window.thinking), false);
  await page.clock.fastForward(60_000);
  assert.equal(await page.locator(`[data-thread-id="${ID}"]`).count(), 1);
});

test('privacy, feeding or fishing blockers, renderer switches and disposal reconcile thinking', async () => {
  await installThinkingTarget();
  await bubble(ID, { status: 'thinking', autoType: false, ttlMs: 60_000 });
  await page.evaluate(() => window.controller.setPrivacyMode(true));
  assert.equal(await page.evaluate(() => window.thinking), false);
  await page.evaluate(() => window.controller.setPrivacyMode(false));
  assert.equal(await page.evaluate(() => window.thinking), true);
  await page.evaluate(() => { window.typingBlocked = true; window.controller.syncExternalActivityState(); });
  assert.equal(await page.evaluate(() => window.thinking), false);
  await page.evaluate(() => { window.typingBlocked = false; window.controller.syncExternalActivityState(); });
  assert.equal(await page.evaluate(() => window.thinking), true);
  await page.evaluate(() => {
    window.newThinking = false;
    window.target = { ...window.target, setThinkingMode(active) { window.newThinking = active; } };
    window.controller.syncExternalActivityState();
  });
  assert.deepEqual(await page.evaluate(() => [window.thinking, window.newThinking]), [false, true]);
  await bubble(SECOND, { status: 'working', autoType: true, ttlMs: 60_000 });
  assert.equal(await page.evaluate(() => window.newThinking), false);
  await bubble(SECOND, { status: 'idle', text: undefined });
  assert.equal(await page.evaluate(() => window.newThinking), true);
  await page.evaluate(() => window.controller.dispose());
  assert.equal(await page.evaluate(() => window.newThinking), false);
  assert.equal(await page.locator('.agent-bubble:not(.leaving)').count(), 0);
  await page.clock.fastForward(200);
  assert.equal(await page.locator('.agent-bubble').count(), 0);
});
