import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSettingsStore, DEFAULT_SETTINGS, LOCKED_DISABLED_SETTINGS, normalizeSettings } from '../lib/settings.mjs';
import { createQuotaRefreshController, formatRelativeQuotaTime } from '../lib/quota.mjs';

test('custom minimal build locks all removed features off in defaults, normalizeSettings, and settings store', () => {
  for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
    assert.equal(DEFAULT_SETTINGS[key], lockedVal, `DEFAULT_SETTINGS.${key} should be locked`);
  }
  const normalized = normalizeSettings({
    multiAccount: true,
    accountSwitcher: true,
    autoSwitchAccount: true,
    autoCheckUpdates: true,
    autoInstallUpdates: true,
    proxyEnabled: true,
    proxyUrl: 'http://127.0.0.1:7890',
    proxyForceHttp1: true,
    externalSubagents: true,
    externalWorkerTarget: 'openai::gpt-4o',
    webdavEnabled: true,
    syncEnabled: true,
    syncDir: '/tmp/sync',
    syncSshHosts: 'host1',
    betaThinkingTranslate: true,
    betaActivityTranslate: true,
    betaSidebarTitleTranslate: true,
    betaPromptEnhance: true,
    // Kept features must stay mutable
    progressOrb: true,
    composerWorkingBeam: true,
    sidebarRunningBeam: true,
    betaComposerPredict: true
  });
  for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
    assert.equal(normalized[key], lockedVal, `normalizeSettings must force ${key}=${JSON.stringify(lockedVal)}`);
  }
  assert.equal(normalized.progressOrb, true);
  assert.equal(normalized.composerWorkingBeam, true);
  assert.equal(normalized.sidebarRunningBeam, true);
  assert.equal(normalized.betaComposerPredict, true);

  const dir = mkdtempSync(join(tmpdir(), 'agy-custom-settings-'));
  try {
    const store = createSettingsStore(dir);
    const updated = store.set({
      multiAccount: true,
      autoCheckUpdates: true,
      proxyEnabled: true,
      externalSubagents: true,
      webdavEnabled: true,
      syncEnabled: true,
      betaThinkingTranslate: true,
      betaPromptEnhance: true,
      betaComposerPredict: true,
      composerWorkingBeam: true,
      sidebarRunningBeam: true,
      progressOrb: false
    });
    for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
      assert.equal(updated[key], lockedVal);
    }
    assert.equal(updated.betaComposerPredict, true);
    assert.equal(updated.composerWorkingBeam, true);
    assert.equal(updated.sidebarRunningBeam, true);
    assert.equal(updated.progressOrb, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('hooks.json and mcp_config.json unregister external subagent hooks and MCP servers', () => {
  const hooks = JSON.parse(readFileSync(new URL('../hooks.json', import.meta.url), 'utf8'));
  assert.equal(hooks['agy-powertools/external-wakeup']?.enabled, false);
  assert.deepEqual(hooks['agy-powertools/external-wakeup']?.PreToolUse, []);

  const mcp = JSON.parse(readFileSync(new URL('../mcp_config.json', import.meta.url), 'utf8'));
  assert.deepEqual(mcp.mcpServers, {});
});

test('native-ui.js defines Sci-Fi HUD ComposerTokenBar, model chip + thinking bars, HUD model dropdown, and dual HUD Quota Pods', () => {
  const src = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function ComposerTokenBar('));
  assert.ok(src.includes("'data-testid': 'agy-composer-token-bar'"));
  assert.ok(!src.includes('backdrop-filter:blur(12px)'));
  assert.ok(src.includes('backdrop-filter:blur(16px)'));
  assert.ok(src.includes('setInterval(periodicRefresh, 6000)'));
  assert.ok(src.includes('--agy-hud-accent:#0284C7'));
  assert.ok(src.includes('--agy-hud-accent:#00E5FF'));
  assert.ok(src.includes('@keyframes agy-hud-shimmer'));
  assert.ok(src.includes('@keyframes agy-hud-breathe'));
  assert.ok(src.includes('@keyframes agy-hud-wave'));
  assert.ok(src.includes('repeating-linear-gradient(90deg'));
  assert.ok(src.includes('prefers-reduced-motion:reduce'));
  assert.ok(src.includes("'data-testid': 'agy-token-bar-toggle'"));
  assert.ok(src.includes('agy-powertools-hud-collapsed'));
  assert.ok(src.includes("'data-testid': 'agy-hud-cache-led'"));
  assert.ok(src.includes('function SpeedWaveIcon('));
  assert.ok(src.includes("'data-testid': 'agy-token-bar-compact-btn'"));
  assert.ok(src.includes("triggerCompactInCard(card)"));
  assert.ok(src.includes("'/compact'"));
  assert.ok(!src.includes('agy-composer-quota-line'));
  assert.ok(!src.includes('agy-quota-bottom-line'));
  assert.ok(!src.includes('agy-quota-inline-bar'));
  // Model selector chip + 1-4 thinking energy bars + HUD dropdown panel
  assert.ok(src.includes('data-agy-model-family'));
  assert.ok(src.includes('data-agy-model-depth'));
  assert.ok(src.includes('[data-testid="model-selector-trigger"][data-agy-model-depth="4"]::after'));
  assert.ok(src.includes('[data-testid="model-selector-panel"], .agy-hud-model-panel'));
  assert.ok(src.includes('agy-hud-model-panel'));
  // Dual HUD Quota Pods
  assert.ok(src.includes("'data-testid': 'agy-composer-quota-strip'"));
  assert.ok(src.includes('agy-quota-pod'));
  assert.ok(src.includes('agy-quota-pod-bar'));
  assert.ok(src.includes('agy-quota-pod-fill'));
  assert.ok(src.includes('function QuotaBrandIcon('));
  assert.ok(src.includes("'data-testid': 'agy-quota-icon-antigravity'"));
  assert.ok(src.includes("'data-testid': 'agy-quota-icon-claude'"));
  assert.ok(src.includes('.agy-composer-footer > [data-agy-powertools-root="ring"]{margin-left:auto;margin-right:6px;flex-shrink:0}'));
  assert.ok(src.includes('actualTokenBars >= expectedTokenBars') || src.includes('actualTokenBars>=expectedTokenBars'));
  assert.ok(!src.includes("const actualRings = document.querySelectorAll('[data-testid=\"agy-context-ring-trigger\"]').length;"));
  assert.ok(src.includes('tabular-nums'));
  assert.ok(src.includes('[data-testid="agy-composer-quota-popover"]'));
  assert.ok(src.includes("'data-testid': 'agy-composer-quota-updated-at'"));
  assert.ok(src.includes('--agy-q-high:#00F5A0'));
  assert.ok(src.includes('function requestQuotaRefresh('));
  assert.ok(src.includes('function scheduleTurnFinishQuotaRefresh('));
  assert.ok(src.includes('const autoUpdateEnabled = () => false;'));
  assert.ok(src.includes('const switcherActive = false;'));
});

test('formatRelativeQuotaTime formats <10s, <60s, and >=60s accurately in zh and en', () => {
  const base = 1_700_000_000_000;
  assert.equal(formatRelativeQuotaTime(base, base + 4_000, 'zh-CN'), '刚刚');
  assert.equal(formatRelativeQuotaTime(base, base + 9_999, 'zh-CN'), '刚刚');
  assert.equal(formatRelativeQuotaTime(base, base + 10_000, 'zh-CN'), '10s前');
  assert.equal(formatRelativeQuotaTime(base, base + 59_000, 'zh-CN'), '59s前');
  assert.equal(formatRelativeQuotaTime(base, base + 60_000, 'zh-CN'), '1m前');
  assert.equal(formatRelativeQuotaTime(base, base + 185_000, 'zh-CN'), '3m前');
  assert.equal(formatRelativeQuotaTime(base, base + 3_600_000, 'zh-CN'), '1h前');
  assert.equal(formatRelativeQuotaTime(base, base + 5_000, 'en'), 'just now');
  assert.equal(formatRelativeQuotaTime(base, base + 25_000, 'en'), '25s ago');
  assert.equal(formatRelativeQuotaTime(base, base + 120_000, 'en'), '2m ago');
});

test('createQuotaRefreshController enforces single-flight lock, 12s auto cooldown, hover/focus staleness, manual priority, and turn-finish 1.5s + 4s single retry', async () => {
  let clock = 100_000;
  let calls = [];
  let pendingResolve = null;
  let fingerprint = 'gemini:5h=0.9000';
  const timers = new Map();
  let nextTimerId = 1;
  const setTimer = (fn, ms) => {
    const id = nextTimerId++;
    timers.set(id, { fn, runAt: clock + ms });
    return id;
  };
  const clearTimer = id => { timers.delete(id); };
  const flushTimers = async advanceMs => {
    clock += advanceMs;
    for (const [id, entry] of [...timers.entries()]) {
      if (entry.runAt <= clock) {
        timers.delete(id);
        entry.fn();
      }
    }
    await new Promise(r => setImmediate(r));
  };

  const ctrl = createQuotaRefreshController({
    now: () => clock,
    setTimer,
    clearTimer,
    getFingerprint: () => fingerprint,
    fetcher: ({ reason, force, bypassCooldown }) => {
      calls.push({ reason, force, bypassCooldown, at: clock });
      if (reason === 'hold') {
        return new Promise(resolve => { pendingResolve = resolve; });
      }
      if (reason === 'fail-test') {
        return Promise.reject(new Error('network down'));
      }
      return Promise.resolve({ ok: true });
    }
  });

  // 1. Single-flight lock: concurrent requests coalesce to the exact same in-flight promise
  const p1 = ctrl.request('hold');
  const p2 = ctrl.request('manual');
  assert.equal(p1, p2);
  assert.equal(ctrl.getState().refreshing, true);
  await Promise.resolve();
  assert.equal(calls.length, 1);
  pendingResolve({ ok: true });
  await p1;
  assert.equal(ctrl.getState().refreshing, false);
  assert.equal(ctrl.getState().lastSuccessAt, 100_000);

  // 2. Auto cooldown (12s): auto trigger within 12s is skipped
  clock += 5_000;
  const skippedCooldown = await ctrl.request('poll');
  assert.equal(skippedCooldown.skipped, true);
  assert.equal(skippedCooldown.reason, 'cooldown');
  assert.equal(calls.length, 1);

  // 3. Manual refresh skips 12s cooldown immediately
  const manualRes = await ctrl.request('manual');
  assert.equal(manualRes.ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls.at(-1).bypassCooldown, true);
  assert.equal(ctrl.getState().lastSuccessAt, 105_000);

  // 4. Hover stale check (20s): skipped at +15s, runs at +21s
  clock += 15_000; // 120_000 (15s since lastSuccessAt 105_000)
  const hoverEarly = await ctrl.request('hover');
  assert.equal(hoverEarly.skipped, true);
  assert.equal(hoverEarly.reason, 'fresh');
  clock += 6_000; // 126_000 (21s since 105_000)
  const hoverDue = await ctrl.request('hover');
  assert.equal(hoverDue.ok, true);
  assert.equal(calls.length, 3);

  // 5. Focus stale check (30s): skipped at +20s, runs at +31s
  clock += 20_000; // 146_000
  const focusEarly = await ctrl.request('focus');
  assert.equal(focusEarly.skipped, true);
  clock += 11_000; // 157_000 (31s since 126_000)
  const focusDue = await ctrl.request('focus');
  assert.equal(focusDue.ok, true);
  assert.equal(calls.length, 4);

  // 6. Failure preserves previous lastSuccessAt and records lastError
  clock += 15_000; // 172_000
  const failRes = await ctrl.request('fail-test');
  assert.equal(failRes.ok, false);
  assert.equal(ctrl.getState().lastSuccessAt, 157_000);
  assert.equal(ctrl.getState().lastError, 'network down');

  // 7. Turn finish: 1500ms delay + 4000ms single retry when fingerprint unchanged
  clock += 15_000; // 187_000 (clear of 12s cooldown)
  const beforeCalls = calls.length;
  ctrl.onTurnFinished();
  await flushTimers(1_400);
  assert.equal(calls.length, beforeCalls); // not fired yet
  await flushTimers(100); // 1500ms reached
  assert.equal(calls.length, beforeCalls + 1);
  assert.equal(calls.at(-1).reason, 'turn-finish');
  // Fingerprint unchanged -> single retry fires at +4000ms
  await flushTimers(3_900);
  assert.equal(calls.length, beforeCalls + 1);
  await flushTimers(100); // 4000ms reached
  assert.equal(calls.length, beforeCalls + 2);
  assert.equal(calls.at(-1).reason, 'turn-retry');
  // No second retry even after waiting another 10s
  await flushTimers(10_000);
  assert.equal(calls.length, beforeCalls + 2);

  ctrl.dispose();
});
