import * as vscode from "vscode";
import { getNonce } from "./utils";
import { BiteWordPreviewProvider } from "./preview";
import { DocSettingsPartial } from "./theme";

interface SidebarMessage {
  type: "ready" | "command" | "applySettings" | "format";
  command?: "biteword.newDocument" | "biteword.exportPdf" | "biteword.exportHtml";
  patch?: DocSettingsPartial;
  action?: string;
  value?: string | number;
}

export class BiteWordSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "biteword.sidebar";

  private view: vscode.WebviewView | undefined;

  constructor(private readonly previewProvider: BiteWordPreviewProvider) {}

  public resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true };
    view.webview.html = this.getHtml(view.webview);

    const activeDocumentSub = this.previewProvider.onDidChangeActiveDocument(() => {
      this.sendState();
    });
    view.onDidDispose(() => {
      activeDocumentSub.dispose();
      if (this.view === view) this.view = undefined;
    });
    view.webview.onDidReceiveMessage(async (message: SidebarMessage) => {
      if (message.type === "ready") {
        this.sendState();
      } else if (message.type === "command" && message.command) {
        await vscode.commands.executeCommand(message.command);
      } else if (message.type === "applySettings" && message.patch) {
        await this.previewProvider.applySettingsToActiveDocument(
          sanitizeSettingsPatch(message.patch)
        );
      } else if (message.type === "format" && message.action) {
        this.previewProvider.applyTextFormatToActiveDocument(message.action, message.value);
      }
    });
  }

  private sendState(): void {
    const settings = this.previewProvider.getActiveDocumentSettings();
    this.view?.webview.postMessage({ type: "state", settings });
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = getNonce();
    const csp = [
      `default-src 'none'`,
      `style-src 'nonce-${nonce}'`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style nonce="${nonce}">
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px 14px 20px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }
    button, input, select { font: inherit; }
    button {
      width: 100%;
      min-height: 28px;
      padding: 4px 10px;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      border: 1px solid transparent;
      cursor: pointer;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    .section {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--vscode-sideBarSectionHeader-border, var(--vscode-widget-border));
    }
    h2 {
      margin: 0 0 10px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }
    fieldset { margin: 0; padding: 0; border: 0; }
    .field { margin-bottom: 10px; }
    label { display: block; margin-bottom: 4px; }
    input, select {
      width: 100%;
      height: 26px;
      padding: 2px 6px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      border: 1px solid var(--vscode-input-border, transparent);
      outline: none;
    }
    input:focus, select:focus { border-color: var(--vscode-focusBorder); }
    fieldset:disabled { opacity: 0.55; }
    #status {
      margin: 0 0 12px;
      color: var(--vscode-descriptionForeground);
      line-height: 1.4;
    }
    #apply { margin-top: 4px; }
    .command-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
    .command-row button {
      color: var(--vscode-button-secondaryForeground);
      background: var(--vscode-button-secondaryBackground);
    }
    .command-row button:hover { background: var(--vscode-button-secondaryHoverBackground); }
    .format-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-bottom: 8px; }
    .format-row button {
      min-width: 0;
      padding: 3px;
      color: var(--vscode-foreground);
      background: var(--vscode-button-secondaryBackground);
    }
    .format-row button:hover { background: var(--vscode-button-secondaryHoverBackground); }
    .format-row .bold { font-weight: 700; }
    .format-row .italic { font-style: italic; }
    .format-row .underline { text-decoration: underline; }
    .format-row .strike { text-decoration: line-through; }
    .color-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    input[type="color"] { padding: 2px; }
  </style>
</head>
<body>
  <button id="new-document" type="button">New Document</button>
  <div class="command-row">
    <button class="document-command" id="export-pdf" type="button" disabled>Export PDF</button>
    <button class="document-command" id="export-html" type="button" disabled>Export HTML</button>
  </div>
  <section class="section">
    <h2>Text Formatting</h2>
    <fieldset id="formatting" disabled>
      <div class="field"><label for="textFont">Font</label><select id="textFont"><option>Georgia</option><option>Times New Roman</option><option>Arial</option><option>Helvetica</option><option>Verdana</option><option>Courier New</option><option>Cambria</option><option>Calibri</option></select></div>
      <div class="field"><label for="textSize">Size (pt)</label><select id="textSize"><option>8</option><option>9</option><option>10</option><option>11</option><option selected>12</option><option>14</option><option>16</option><option>18</option><option>20</option><option>24</option><option>28</option><option>32</option><option>36</option><option>48</option><option>72</option></select></div>
      <div class="format-row">
        <button type="button" class="bold" data-action="bold" title="Bold">B</button>
        <button type="button" class="italic" data-action="italic" title="Italic">I</button>
        <button type="button" class="underline" data-action="underline" title="Underline">U</button>
        <button type="button" class="strike" data-action="strike" title="Strikethrough">S</button>
      </div>
      <div class="color-row">
        <div class="field"><label for="textColor">Text</label><input id="textColor" type="color" value="#000000"></div>
        <div class="field"><label for="highlightColor">Highlight</label><input id="highlightColor" type="color" value="#ffff00"></div>
      </div>
      <div class="format-row">
        <button type="button" data-action="align" data-value="left" title="Align left">&#8676;</button>
        <button type="button" data-action="align" data-value="center" title="Align center">&#8801;</button>
        <button type="button" data-action="align" data-value="right" title="Align right">&#8677;</button>
        <button type="button" data-action="align" data-value="justify" title="Justify">&#9776;</button>
      </div>
    </fieldset>
  </section>
  <section class="section">
    <h2>Document Settings</h2>
    <p id="status">Open a BiteWord document to edit its settings.</p>
    <form id="settings-form">
      <fieldset id="settings" disabled>
        <div class="field"><label for="pageSize">Page size</label><select id="pageSize"><option>A4</option><option>A5</option><option>Letter</option><option>Legal</option></select></div>
        <div class="field"><label for="marginTB">Top / bottom margin</label><input id="marginTB" type="text" placeholder="72 or 1in"></div>
        <div class="field"><label for="marginLR">Left / right margin</label><input id="marginLR" type="text" placeholder="72 or 1in"></div>
        <div class="field"><label for="bodyFont">Body font</label><select id="bodyFont"><option>Georgia</option><option>Times New Roman</option><option>Arial</option><option>Helvetica</option><option>Verdana</option><option>Courier New</option><option>Cambria</option><option>Calibri</option></select></div>
        <div class="field"><label for="headerFont">Header font</label><select id="headerFont"><option>Georgia</option><option>Times New Roman</option><option>Arial</option><option>Helvetica</option><option>Verdana</option><option>Courier New</option><option>Cambria</option><option>Calibri</option></select></div>
        <div class="field"><label for="bodyFontSize">Body size (pt)</label><input id="bodyFontSize" type="number" min="6" max="72" step="0.5"></div>
        <div class="field"><label for="headerFontSize">Header size (pt)</label><input id="headerFontSize" type="number" min="6" max="144" step="0.5"></div>
        <div class="field"><label for="lineHeightFactor">Line height</label><input id="lineHeightFactor" type="number" min="1" max="3" step="0.05"></div>
        <div class="field"><label for="paragraphIndent">Paragraph indent (em)</label><input id="paragraphIndent" type="number" min="0" max="5" step="0.25"></div>
        <button id="apply" type="submit">Apply Settings</button>
      </fieldset>
    </form>
  </section>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const fieldIds = ["pageSize", "marginTB", "marginLR", "bodyFont", "headerFont", "bodyFontSize", "headerFontSize", "lineHeightFactor", "paragraphIndent"];
    const numericFields = new Set(["bodyFontSize", "headerFontSize", "lineHeightFactor", "paragraphIndent"]);
    const field = (id) => document.getElementById(id);
    const parseLength = (value) => /^-?\\d+(\\.\\d+)?$/.test(value.trim()) ? Number(value) : value.trim();
    const format = (action, value) => vscode.postMessage({ type: "format", action, value });

    field("new-document").addEventListener("click", () => vscode.postMessage({ type: "command", command: "biteword.newDocument" }));
    field("export-pdf").addEventListener("click", () => vscode.postMessage({ type: "command", command: "biteword.exportPdf" }));
    field("export-html").addEventListener("click", () => vscode.postMessage({ type: "command", command: "biteword.exportHtml" }));
    field("textFont").addEventListener("change", (event) => format("font", event.target.value));
    field("textSize").addEventListener("change", (event) => format("size", Number(event.target.value)));
    field("textColor").addEventListener("change", (event) => format("color", event.target.value));
    field("highlightColor").addEventListener("change", (event) => format("bgcolor", event.target.value));
    document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => format(button.dataset.action, button.dataset.value)));
    field("settings-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const patch = {};
      for (const id of fieldIds) {
        const value = field(id).value;
        patch[id] = numericFields.has(id) ? Number(value) : (id.startsWith("margin") ? parseLength(value) : value);
      }
      vscode.postMessage({ type: "applySettings", patch });
    });
    window.addEventListener("message", (event) => {
      if (event.data.type !== "state") return;
      const settings = event.data.settings;
      field("settings").disabled = !settings;
      field("formatting").disabled = !settings;
      document.querySelectorAll(".document-command").forEach((button) => button.disabled = !settings);
      field("status").textContent = settings ? "Settings for the active BiteWord document." : "Open a BiteWord document to edit its settings.";
      if (!settings) return;
      for (const id of fieldIds) field(id).value = String(settings[id]);
    });
    vscode.postMessage({ type: "ready" });
  </script>
</body>
</html>`;
  }
}

function sanitizeSettingsPatch(patch: DocSettingsPartial): DocSettingsPartial {
  return {
    pageSize: patch.pageSize,
    marginTB: patch.marginTB,
    marginLR: patch.marginLR,
    bodyFont: patch.bodyFont,
    headerFont: patch.headerFont,
    bodyFontSize: finiteNumber(patch.bodyFontSize),
    headerFontSize: finiteNumber(patch.headerFontSize),
    lineHeightFactor: finiteNumber(patch.lineHeightFactor),
    paragraphIndent: finiteNumber(patch.paragraphIndent),
  };
}

function finiteNumber(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}