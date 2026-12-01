import { describe, expect, it } from 'vitest';
import { renderPanelHtml } from '../../../src/ui/panel-html';

const html = renderPanelHtml({ nonce: 'test-nonce', cspSource: 'vscode-webview:' });

describe('renderPanelHtml', () => {
  it('renders a syntactically valid inline script', () => {
    const match = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    expect(() => new Function(match?.[1] ?? '')).not.toThrow();
  });

  it('includes recent-script controls and handlers', () => {
    expect(html).toContain('id="recentList"');
    expect(html).toContain('id="clearRecent"');
    expect(html).toContain("type: 'runRecentScript'");
    expect(html).toContain("type: 'clearRecentScripts'");
  });
});
