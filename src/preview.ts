import * as vscode from "vscode";
import { getNonce } from "./utils";
import { parseSource } from "./format/parse";
import { parseFrontMatter, stringifyFrontMatter } from "./format/frontmatter";
import { settingsToCss } from "./theme";
import { getOutput } from "./extension";

interface HostMessage {
  type: "init" | "update" | "settings" | "command";
  text?: string;
  html?: string;
  css?: string;
  origin?: "external" | "initial";
  name?: string;
}

interface WebviewMessage {
  type: "ready" | "edit" | "command" | "log" | "settings";
  text?: string;
  name?: string;
  level?: "log" | "warn" | "error";
  msg?: string;
  patch?: Record<string, unknown>;
}

/** Per-editor active webview registry, used by commands (export, etc.). */
const activeWebviews = new Set<vscode.WebviewPanel>();

export function getActiveBitewordPanel(): vscode.WebviewPanel | undefined {
  for (const p of activeWebviews) {
    if (p.active) return p;
  }
  return undefined;
}

export class BiteWordPreviewProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = "biteword.preview";

  public static register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new BiteWordPreviewProvider(context);
    return vscode.window.registerCustomEditorProvider(
      BiteWordPreviewProvider.viewType,
      provider,
      {
        webviewOptions: {
          enableFindWidget: true,
          retainContextWhenHidden: true,
        },
      }
    );
  }

  constructor(private readonly context: vscode.ExtensionContext) {}

  public async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): Promise<void> {
    activeWebviews.add(webviewPanel);
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, "assets"),
      ],
    };
    webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

    /** Track last text we pushed into the document via webview edit, so we
     *  can ignore the resulting onDidChangeTextDocument event and avoid an
     *  echo loop. */
    let lastTextFromWebview: string | undefined;

    const post = (msg: HostMessage) => {
      webviewPanel.webview.postMessage(msg).then(undefined, (err) => {
        getOutput().appendLine(`postMessage failed: ${err}`);
      });
    };

    const sendDocument = (origin: "external" | "initial") => {
      const source = document.getText();
      let html = "";
      let css = "";
      try {
        const parsed = parseSource(source);
        html = parsed.html;
        css = settingsToCss(parsed.settings);
      } catch (err) {
        getOutput().appendLine(`parse error: ${err}`);
        html = `<p style="color:#c00">Parse error: ${escapeHtml(String(err))}</p>`;
      }
      post({ type: origin === "initial" ? "init" : "update", text: source, html, css, origin });
    };

    const changeSub = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() !== document.uri.toString()) return;
      const current = e.document.getText();
      if (lastTextFromWebview !== undefined && current === lastTextFromWebview) {
        // This is the echo of our own edit; drop it.
        return;
      }
      sendDocument("external");
    });

    webviewPanel.onDidDispose(() => {
      activeWebviews.delete(webviewPanel);
      changeSub.dispose();
    });

    webviewPanel.webview.onDidReceiveMessage((msg: WebviewMessage) => {
      switch (msg.type) {
        case "ready":
          sendDocument("initial");
          return;
        case "edit": {
          if (typeof msg.text !== "string") return;
          // The webview only knows the body; preserve front matter from the source.
          const current = document.getText();
          const fm = parseFrontMatter(current);
          const newBody = msg.text;
          const newText = fm.hadFrontMatter
            ? stringifyFrontMatter(fm.data, newBody)
            : newBody;
          if (newText === current) return;
          lastTextFromWebview = newText;
          this.updateTextDocument(document, newText);
          return;
        }
        case "log":
          getOutput().appendLine(`[webview ${msg.level}] ${msg.msg}`);
          return;
        case "settings": {
          if (!msg.patch) return;
          const current = document.getText();
          const fm = parseFrontMatter(current);
          const data: Record<string, unknown> = { ...(fm.data || {}), ...msg.patch };
          // Drop undefined/null keys to keep FM tidy.
          for (const k of Object.keys(data)) {
            if (data[k] === undefined || data[k] === null || data[k] === "") delete data[k];
          }
          const newText = stringifyFrontMatter(data, fm.body);
          if (newText === current) return;
          lastTextFromWebview = newText;
          this.updateTextDocument(document, newText);
          return;
        }
        case "command":
          // Forwarded for export pipeline (Phase 6).
          return;
      }
    });
  }

  private updateTextDocument(document: vscode.TextDocument, text: string): Thenable<boolean> {
    const edit = new vscode.WorkspaceEdit();
    const fullRange = new vscode.Range(
      document.positionAt(0),
      document.positionAt(document.getText().length)
    );
    edit.replace(document.uri, fullRange, text);
    return vscode.workspace.applyEdit(edit);
  }

  private getHtmlForWebview(webview: vscode.Webview): string {
    const asset = (...p: string[]) =>
      webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "assets", ...p));
    const scriptUri = asset("editor.bundle.js");
    const resetUri = asset("reset.css");
    const vscodeUri = asset("vscode.css");
    const editorUri = asset("editor.css");
    const nonce = getNonce();
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} https: data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource} https: data:`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link href="${resetUri}" rel="stylesheet">
  <link href="${vscodeUri}" rel="stylesheet">
  <link href="${editorUri}" rel="stylesheet">
  <title>BiteWord</title>
  <style id="bw-doc-style"></style>
</head>
<body>
  <div id="toolbar"></div>
  <div id="pages"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c] as string));
}
