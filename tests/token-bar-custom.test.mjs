import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSettingsStore, DEFAULT_SETTINGS, LOCKED_DISABLED_SETTINGS, normalizeSettings } from '../lib/settings.mjs';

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
  assert.ok(src.includes('backdrop-filter:blur(12px)'));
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
  assert.ok(src.includes('const autoUpdateEnabled = () => false;'));
  assert.ok(src.includes('const switcherActive = false;'));
});
