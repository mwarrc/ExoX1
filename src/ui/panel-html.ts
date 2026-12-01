/** Options required to render the control panel document. */
export interface PanelHtmlOptions {
  /** Nonce that authorizes the panel's single inline script. */
  readonly nonce: string;
  /** Origin supplied by VS Code for local webview resources. */
  readonly cspSource: string;
}

/**
 * Renders the activity-bar control panel.
 *
 * The document is static apart from the nonce; all run state and settings are
 * posted from the extension host so user-provided values never enter the HTML.
 */
export function renderPanelHtml(options: PanelHtmlOptions): string {
  const { nonce, cspSource } = options;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Exo1X</title>
    <style>
      :root {
        color-scheme: light dark;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        padding: 12px;
        color: var(--vscode-foreground);
        background: var(--vscode-sideBar-background);
        font-family: var(--vscode-font-family);
        font-size: var(--vscode-font-size);
      }

      .header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
      }

      h1 {
        margin: 0;
        font-size: 1.15em;
        font-weight: 600;
      }

      h2 {
        margin: 0 0 8px;
        font-size: 0.95em;
        font-weight: 600;
      }

      .subtitle {
        margin: 2px 0 0;
        opacity: 0.75;
        font-size: 0.9em;
      }

      .status {
        flex: none;
        margin-top: 2px;
        padding: 2px 8px;
        border-radius: 10px;
        background: var(--vscode-badge-background);
        color: var(--vscode-badge-foreground);
        font-size: 0.8em;
        white-space: nowrap;
      }

      .status[data-state='running'] {
        background: var(--vscode-charts-green, #388a34);
        color: var(--vscode-editor-background, #fff);
      }

      .status[data-state='paused'] {
        background: var(--vscode-charts-yellow, #b89500);
        color: var(--vscode-editor-background, #fff);
      }

      .card {
        margin-bottom: 12px;
        padding: 10px;
        border: 1px solid var(--vscode-widget-border, transparent);
        border-radius: 4px;
        background: var(--vscode-editorWidget-background);
      }

      .progress {
        min-height: 1.2em;
        margin-bottom: 8px;
        opacity: 0.8;
        font-size: 0.85em;
      }

      .button-row {
        display: flex;
        gap: 6px;
        margin-top: 6px;
      }

      .button-row button {
        flex: 1;
      }

      button {
        padding: 6px 10px;
        border: 1px solid transparent;
        border-radius: 2px;
        background: var(--vscode-button-background);
        color: var(--vscode-button-foreground);
        font-family: inherit;
        font-size: inherit;
        cursor: pointer;
      }

      button:hover:not(:disabled) {
        background: var(--vscode-button-hoverBackground);
      }

      button.secondary {
        background: var(--vscode-button-secondaryBackground);
        color: var(--vscode-button-secondaryForeground);
      }

      button.secondary:hover:not(:disabled) {
        background: var(--vscode-button-secondaryHoverBackground);
      }

      button.danger {
        background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
        color: var(--vscode-foreground);
        border-color: var(--vscode-inputValidation-errorBorder, transparent);
      }

      button:disabled {
        opacity: 0.5;
        cursor: default;
      }

      form {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      label {
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-size: 0.9em;
      }

      input,
      select {
        width: 100%;
        padding: 4px 6px;
        border: 1px solid var(--vscode-input-border, transparent);
        border-radius: 2px;
        background: var(--vscode-input-background);
        color: var(--vscode-input-foreground);
        font-family: inherit;
        font-size: inherit;
      }

      input:focus,
      select:focus {
        outline: 1px solid var(--vscode-focusBorder);
        outline-offset: -1px;
      }

      input[type='range'] {
        padding: 0;
        border: none;
        background: transparent;
        accent-color: var(--vscode-button-background);
      }

      .range-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .range-row input {
        flex: 1;
      }

      .range-row output {
        flex: none;
        min-width: 3.2em;
        text-align: right;
        font-variant-numeric: tabular-nums;
        opacity: 0.85;
      }

      .hint {
        margin: 0;
        opacity: 0.7;
        font-size: 0.8em;
      }

      .future {
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .future li {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 3px 0;
        font-size: 0.9em;
        opacity: 0.75;
      }

      .future span {
        flex: none;
        opacity: 0.8;
        font-size: 0.85em;
      }

      .section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }

      .section-head h2 {
        margin: 0;
      }

      button.link {
        flex: none;
        padding: 0;
        border: none;
        background: transparent;
        color: var(--vscode-textLink-foreground);
        font-size: 0.85em;
      }

      button.link:hover:not(:disabled) {
        background: transparent;
        text-decoration: underline;
      }

      .recent {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .recent button {
        width: 100%;
        padding: 5px 6px;
        border: 1px solid transparent;
        border-radius: 2px;
        background: transparent;
        color: var(--vscode-foreground);
        text-align: left;
      }

      .recent button:hover:not(:disabled) {
        background: var(--vscode-list-hoverBackground);
      }

      .recent-name,
      .recent-folder {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .recent-name {
        font-size: 0.9em;
      }

      .recent-folder {
        opacity: 0.65;
        font-size: 0.78em;
      }

      .notice {
        min-height: 1.2em;
        margin: 0;
        font-size: 0.85em;
      }

      .notice:empty {
        display: none;
      }

      .notice[data-level='error'] {
        color: var(--vscode-errorForeground);
      }
    </style>
  </head>
  <body data-state="stopped">
    <header class="header">
      <div>
        <h1>Exo1X</h1>
        <p class="subtitle">Human-like coding demos</p>
      </div>
      <span id="status" class="status" data-state="stopped" aria-live="polite">Ready</span>
    </header>

    <section class="card">
      <div id="progress" class="progress" aria-live="polite"></div>
      <div class="button-row">
        <button id="runScript" type="button">Run Script</button>
        <button id="runSelection" type="button" class="secondary">Run Selection</button>
      </div>
      <div class="button-row">
        <button id="pauseResume" type="button" class="secondary" disabled>Pause</button>
        <button id="stop" type="button" class="danger" disabled>Stop</button>
      </div>
      <p class="hint">Run Selection uses the text selected in the active or last focused editor.</p>
    </section>

    <section class="card">
      <div class="section-head">
        <h2>Recent scripts</h2>
        <button id="clearRecent" class="link" type="button" disabled>Clear</button>
      </div>
      <ul id="recentList" class="recent"></ul>
      <p id="recentEmpty" class="hint">No recent scripts yet. Use Run Script to choose one.</p>
    </section>

    <section class="card">
      <h2>Settings</h2>
      <form id="settingsForm">
        <label>
          Persona
          <select id="persona">
            <option value="careful">Careful</option>
            <option value="fast-sloppy">Fast and sloppy</option>
            <option value="live-coding-demo">Live-coding demo</option>
          </select>
        </label>
        <label>
          Seed
          <input id="seed" type="number" min="0" max="4294967295" step="1" required />
        </label>
        <label>
          Speed
          <span class="range-row">
            <input id="speed" type="range" min="0.1" max="5" step="0.05" />
            <output id="speedValue">1.00&times;</output>
          </span>
        </label>
        <button type="submit">Save Settings</button>
        <p class="hint">Saved to <span id="target">user settings</span>.</p>
      </form>
    </section>

    <section class="card">
      <h2>Coming later</h2>
      <ul class="future">
        <li>Terminal policy <span>M4</span></li>
        <li>Planning sources <span>M5</span></li>
        <li>Native input bridge <span>M6</span></li>
        <li>Recorder <span>M7</span></li>
      </ul>
    </section>

    <p id="notice" class="notice" role="status" aria-live="polite"></p>

    <script nonce="${nonce}">
      (function () {
        const vscode = acquireVsCodeApi();
        const byId = function (id) {
          return document.getElementById(id);
        };
        let currentState = 'stopped';
        let recentSignature = '';

        function setState(state) {
          currentState = state;
          const active = state === 'running' || state === 'paused';
          byId('pauseResume').disabled = !active;
          byId('stop').disabled = !active;
          byId('pauseResume').textContent = state === 'paused' ? 'Resume' : 'Pause';
          byId('status').dataset.state = state;
        }

        function showNotice(text, level) {
          const notice = byId('notice');
          notice.textContent = text;
          notice.dataset.level = level || 'info';
          window.setTimeout(function () {
            if (notice.textContent === text) {
              notice.textContent = '';
            }
          }, 4000);
        }

        function renderRecent(items) {
          const signature = items
            .map(function (item) {
              return item.uri + '\\n' + item.name + '\\n' + item.folder;
            })
            .join('\\n');
          if (signature === recentSignature) {
            return;
          }
          recentSignature = signature;

          const list = byId('recentList');
          list.textContent = '';
          byId('recentEmpty').style.display = items.length > 0 ? 'none' : '';
          byId('clearRecent').disabled = items.length === 0;

          items.forEach(function (item) {
            const li = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.title = item.uri;
            button.addEventListener('click', function () {
              vscode.postMessage({ type: 'runRecentScript', uri: item.uri });
            });

            const name = document.createElement('span');
            name.className = 'recent-name';
            name.textContent = item.name;

            const folder = document.createElement('span');
            folder.className = 'recent-folder';
            folder.textContent = item.folder;

            button.appendChild(name);
            button.appendChild(folder);
            li.appendChild(button);
            list.appendChild(li);
          });
        }

        function applyState(message) {
          byId('status').textContent = message.statusText;
          const active = message.state === 'running' || message.state === 'paused';
          byId('progress').textContent =
            active && message.totalSteps > 0
              ? message.completedSteps + ' / ' + message.totalSteps + ' steps'
              : '';

          renderRecent(Array.isArray(message.recentScripts) ? message.recentScripts : []);

          const settings = message.settings;
          if (document.activeElement !== byId('persona')) {
            byId('persona').value = settings.persona;
          }
          if (document.activeElement !== byId('seed')) {
            byId('seed').value = String(settings.seed);
          }
          if (document.activeElement !== byId('speed')) {
            byId('speed').value = String(settings.speedMultiplier);
            byId('speedValue').textContent = Number(settings.speedMultiplier).toFixed(2) + '\u00d7';
          }
          byId('target').textContent = message.targetLabel;
          setState(message.state);
        }

        byId('runScript').addEventListener('click', function () {
          vscode.postMessage({ type: 'runScript' });
        });

        byId('runSelection').addEventListener('click', function () {
          vscode.postMessage({ type: 'runSelection' });
        });

        byId('clearRecent').addEventListener('click', function () {
          vscode.postMessage({ type: 'clearRecentScripts' });
        });

        byId('pauseResume').addEventListener('click', function () {
          vscode.postMessage({ type: currentState === 'paused' ? 'resume' : 'pause' });
        });

        byId('stop').addEventListener('click', function () {
          vscode.postMessage({ type: 'stop' });
        });

        byId('speed').addEventListener('input', function () {
          byId('speedValue').textContent = Number(byId('speed').value).toFixed(2) + '\u00d7';
        });

        byId('settingsForm').addEventListener('submit', function (event) {
          event.preventDefault();
          vscode.postMessage({
            type: 'saveSettings',
            settings: {
              persona: byId('persona').value,
              seed: Number(byId('seed').value),
              speedMultiplier: Number(byId('speed').value),
            },
          });
        });

        window.addEventListener('message', function (event) {
          const message = event.data;
          if (message.type === 'state') {
            applyState(message);
          } else if (message.type === 'notice') {
            showNotice(message.text, message.level);
          }
        });

        vscode.postMessage({ type: 'ready' });
      })();
    </script>
  </body>
</html>`;
}
