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

test('native-ui.js defines flat ComposerTokenBar and ComposerQuotaLeft with fixed min-widths', () => {
  const src = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function ComposerTokenBar('));
  assert.ok(src.includes("'data-testid': 'agy-composer-token-bar'"));
  assert.ok(src.includes("'data-testid': 'agy-token-bar-cache-row'"));
  assert.ok(src.includes('.agy-token-bar-used{'));
  assert.ok(src.includes('.agy-token-bar-ctok{color:var(--muted-foreground);min-width:34px;text-align:right}'));
  assert.ok(src.includes('.agy-token-bar-cpct{color:var(--foreground);min-width:34px;text-align:right}'));
  assert.ok(src.includes('function ComposerQuotaLeft('));
  assert.ok(src.includes("'data-testid': 'agy-composer-quota-left'"));
  assert.ok(src.includes('.agy-quota-left-label{display:inline-flex;align-items:center;gap:3px;min-width:78px;justify-content:flex-start}'));
  assert.ok(src.includes('resolveComposerQuotaItems(label, \'both\')'));
  assert.ok(src.includes('tabular-nums'));
  // Original footer icons retained
  assert.ok(src.includes("'data-testid': 'agy-context-ring-trigger'"));
  assert.ok(src.includes("'data-testid': 'agy-speed-stats-trigger'"));
  // Disabled auto update & account switcher
  assert.ok(src.includes('const autoUpdateEnabled = () => false;'));
  assert.ok(src.includes('const switcherActive = false;'));
});
