import * as vscode from "vscode";
import { getNonce } from "./utils";

interface SidebarMessage {
  type: "command";
  command: string;
}

export class BiteWordSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "biteword.sidebar";

  public resolveWebviewView(view: vscode.WebviewView): void {
    view.webview.options = { enableScripts: true };
    view.webview.html = this.getHtml();
    view.webview.onDidReceiveMessage(async (message: SidebarMessage) => {
      if (message.type === "command") await vscode.commands.executeCommand(message.command);
    });
  }

  private getHtml(): string {
    const nonce = getNonce();
    const csp = `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'`;
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0"><style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;padding:12px 14px 20px;color:var(--vscode-foreground);background:var(--vscode-sideBar-background);font-family:var(--vscode-font-family);font-size:var(--vscode-font-size)}
h2{margin:0 0 8px;font-size:11px;font-weight:600;text-transform:uppercase}.section{margin-top:16px;padding-top:14px;border-top:1px solid var(--vscode-sideBarSectionHeader-border,var(--vscode-widget-border))}
button{display:block;width:100%;min-height:28px;margin:0 0 6px;padding:4px 10px;color:var(--vscode-button-foreground);background:var(--vscode-button-background);border:1px solid transparent;font:inherit;text-align:left;cursor:pointer}
button:hover{background:var(--vscode-button-hoverBackground)}button.secondary{color:var(--vscode-button-secondaryForeground);background:var(--vscode-button-secondaryBackground)}button.secondary:hover{background:var(--vscode-button-secondaryHoverBackground)}
p{margin:0;color:var(--vscode-descriptionForeground);line-height:1.45}
</style></head><body>
<h2>Write</h2>
<button data-command="biteword.newDocument">New Markdown Document</button>
<button class="secondary" data-command="biteword.newBook">New Book</button>
<p>Edit in VS Code with the standard Markdown language features.</p>
<section class="section"><h2>View</h2>
<button class="secondary" data-command="biteword.openTextEditor">Text Editor</button>
<button data-command="biteword.previewCurrent">BiteWord Preview</button>
<button class="secondary" data-command="biteword.openMarkdownPreview">Markdown Preview</button>
<button class="secondary" data-command="biteword.previewBook">Book Preview</button>
</section>
<section class="section"><h2>Project</h2>
<button class="secondary" data-command="biteword.openTheme">Open Theme</button>
</section>
<section class="section"><h2>Export</h2>
<button class="secondary" data-command="biteword.exportPdf">Print / Export PDF</button>
<button class="secondary" data-command="biteword.exportHtml">Export HTML</button>
</section>
<script nonce="${nonce}">const vscode=acquireVsCodeApi();document.querySelectorAll("[data-command]").forEach(button=>button.addEventListener("click",()=>vscode.postMessage({type:"command",command:button.dataset.command})));</script>
</body></html>`;
  }
}