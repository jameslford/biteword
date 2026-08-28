import * as path from "node:path";
import { pathToFileURL } from "node:url";
import * as vscode from "vscode";
import { findProjectManifest, findTheme, isMarkdownSource, loadProject } from "./project";
import { renderSources, RenderSource } from "./render";
import { DEFAULT_THEME_SOURCE, loadTheme, THEME_FILE } from "./theme-config";
import { getNonce } from "./utils";

type PreviewTarget =
  | { kind: "document"; uri: vscode.Uri }
  | { kind: "book"; manifestUri: vscode.Uri };

interface ResolvedPreview {
  title: string;
  sources: RenderSource[];
  themeUri?: vscode.Uri;
}

interface WebviewMessage {
  type: "ready" | "log";
  level?: "log" | "warn" | "error";
  msg?: string;
}

export class BiteWordPreviewManager implements vscode.CustomTextEditorProvider, vscode.Disposable {
  public static readonly viewType = "biteword.preview";

  private readonly panels = new Map<string, vscode.WebviewPanel>();
  private readonly targets = new Map<vscode.WebviewPanel, PreviewTarget>();
  private readonly renderVersions = new Map<vscode.WebviewPanel, number>();
  private readonly disposables: vscode.Disposable[] = [];
  private lastTarget: PreviewTarget | undefined;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly output: vscode.OutputChannel
  ) {
    this.disposables.push(
      vscode.workspace.onDidChangeTextDocument(event => this.refreshForUri(event.document.uri)),
      vscode.workspace.onDidSaveTextDocument(document => this.refreshForUri(document.uri))
    );
    const watcher = vscode.workspace.createFileSystemWatcher("**/*.{bw,md,yml}");
    this.disposables.push(
      watcher,
      watcher.onDidChange(uri => this.refreshForUri(uri)),
      watcher.onDidCreate(uri => this.refreshForUri(uri)),
      watcher.onDidDelete(uri => this.refreshForUri(uri))
    );
  }

  public register(): vscode.Disposable {
    return vscode.Disposable.from(
      vscode.window.registerCustomEditorProvider(
        BiteWordPreviewManager.viewType,
        this,
        { webviewOptions: { enableFindWidget: true, retainContextWhenHidden: true } }
      ),
      vscode.commands.registerCommand("biteword.previewCurrent", () => this.previewCurrent()),
      vscode.commands.registerCommand("biteword.openTextEditor", () => this.openTextEditor()),
      vscode.commands.registerCommand("biteword.openMarkdownPreview", () => this.openMarkdownPreview()),
      vscode.commands.registerCommand("biteword.previewBook", () => this.previewBook()),
      vscode.commands.registerCommand("biteword.openTheme", () => this.openTheme())
    );
  }

  public async previewCurrent(): Promise<void> {
    this.output.appendLine("Preview Current File requested");
    const uri = this.activeSourceUri();
    if (!uri) {
      vscode.window.showWarningMessage("Open a Markdown or BiteWord source file first.");
      return;
    }
    await this.openPreview({ kind: "document", uri }, path.basename(uri.fsPath));
  }

  public async openTextEditor(): Promise<void> {
    const uri = this.currentDocumentUri();
    if (!uri) {
      vscode.window.showWarningMessage("Open a BiteWord source or preview first.");
      return;
    }
    await vscode.commands.executeCommand("vscode.openWith", uri, "default");
  }

  public async openMarkdownPreview(): Promise<void> {
    const uri = this.currentDocumentUri();
    if (!uri) {
      vscode.window.showWarningMessage("Open a BiteWord source or preview first.");
      return;
    }
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document, { preview: false });
    await vscode.commands.executeCommand("markdown.showPreviewToSide");
  }

  public resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): void {
    const target: PreviewTarget = { kind: "document", uri: document.uri };
    this.output.appendLine(`Opening BiteWord Preview for ${document.uri.fsPath}`);
    this.initializePanel(webviewPanel, target, document.uri.toString());
  }

  public async previewBook(): Promise<void> {
    try {
      const manifestUri = await findProjectManifest(this.activeSourceUri());
      if (!manifestUri) {
        vscode.window.showWarningMessage("No biteword.yml was found in this workspace.");
        return;
      }
      const project = await loadProject(manifestUri);
      await this.openPreview({ kind: "book", manifestUri }, project.manifest.title);
    } catch (error) {
      this.showError(error);
    }
  }

  public printActive(): void {
    const panel = this.activeOrLastPanel();
    if (!panel) {
      vscode.window.showWarningMessage("Open a BiteWord preview first.");
      return;
    }
    panel.webview.postMessage({ type: "command", name: "print" });
  }

  public async exportActiveHtml(): Promise<void> {
    const target = this.lastTarget || this.targetFromActiveEditor();
    if (!target) {
      vscode.window.showWarningMessage("Open a Markdown source or BiteWord preview first.");
      return;
    }
    try {
      const resolved = await this.resolveTarget(target);
      const theme = await loadTheme(resolved.themeUri);
      const rendered = renderSources(resolved.sources, theme, (sourceUri, href) => {
        if (isExternalResource(href)) return href;
        return pathToFileURL(path.resolve(path.dirname(sourceUri.fsPath), href)).toString();
      });
      const html = exportDocument(resolved.title, rendered.html, rendered.css);
      const defaultDirectory = target.kind === "book"
        ? path.dirname(target.manifestUri.fsPath)
        : path.dirname(target.uri.fsPath);
      const targetUri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(path.join(defaultDirectory, `${safeFileName(resolved.title)}.html`)),
        filters: { HTML: ["html"] },
        saveLabel: "Export",
      });
      if (!targetUri) return;
      await vscode.workspace.fs.writeFile(targetUri, new TextEncoder().encode(html));
      vscode.window.showInformationMessage(`Exported to ${targetUri.fsPath}`);
    } catch (error) {
      this.showError(error);
    }
  }

  public async openTheme(): Promise<void> {
    const sourceUri = this.activeSourceUri();
    let themeUri = await findTheme(sourceUri);
    if (!themeUri) {
      const folder = sourceUri
        ? vscode.workspace.getWorkspaceFolder(sourceUri)
        : vscode.workspace.workspaceFolders?.[0];
      if (!folder) {
        vscode.window.showWarningMessage("Open a workspace folder before creating a BiteWord theme.");
        return;
      }
      themeUri = vscode.Uri.joinPath(folder.uri, THEME_FILE);
      await vscode.workspace.fs.writeFile(themeUri, new TextEncoder().encode(DEFAULT_THEME_SOURCE));
    }
    try {
      await vscode.workspace.fs.stat(themeUri);
    } catch {
      vscode.window.showWarningMessage("No biteword-theme.yml was found in this workspace.");
      return;
    }
    await vscode.window.showTextDocument(themeUri);
  }

  public dispose(): void {
    for (const panel of this.panels.values()) panel.dispose();
    vscode.Disposable.from(...this.disposables).dispose();
  }

  private async openPreview(target: PreviewTarget, title: string): Promise<void> {
    const key = target.kind === "document" ? target.uri.toString() : target.manifestUri.toString();
    const existing = this.panels.get(key);
    if (existing) {
      existing.reveal(vscode.ViewColumn.Beside, true);
      this.lastTarget = target;
      await this.renderPanel(existing, target);
      return;
    }

    const roots = [this.context.extensionUri, ...(vscode.workspace.workspaceFolders || []).map(folder => folder.uri)];
    const panel = vscode.window.createWebviewPanel(
      BiteWordPreviewManager.viewType,
      `Preview: ${title}`,
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true, enableFindWidget: true, retainContextWhenHidden: true, localResourceRoots: roots }
    );
    this.initializePanel(panel, target, key);
  }

  private initializePanel(panel: vscode.WebviewPanel, target: PreviewTarget, key: string): void {
    const roots = [this.context.extensionUri, ...(vscode.workspace.workspaceFolders || []).map(folder => folder.uri)];
    panel.webview.options = { enableScripts: true, localResourceRoots: roots };
    panel.webview.html = this.getHtml(panel.webview);
    this.panels.set(key, panel);
    this.targets.set(panel, target);
    this.lastTarget = target;

    panel.onDidDispose(() => {
      if (this.panels.get(key) === panel) this.panels.delete(key);
      this.targets.delete(panel);
      this.renderVersions.delete(panel);
    });
    panel.onDidChangeViewState(event => {
      if (event.webviewPanel.active) this.lastTarget = target;
    });
    panel.webview.onDidReceiveMessage((message: WebviewMessage) => {
      if (message.type === "ready") void this.renderPanel(panel, target);
      else if (message.type === "log") this.output.appendLine(`[preview ${message.level}] ${message.msg}`);
    });
  }

  private async renderPanel(panel: vscode.WebviewPanel, target: PreviewTarget): Promise<void> {
    const version = (this.renderVersions.get(panel) || 0) + 1;
    this.renderVersions.set(panel, version);
    try {
      const resolved = await this.resolveTarget(target);
      const theme = await loadTheme(resolved.themeUri);
      const rendered = renderSources(resolved.sources, theme, (sourceUri, href) => {
        if (isExternalResource(href)) return href;
        const resource = vscode.Uri.file(path.resolve(path.dirname(sourceUri.fsPath), href));
        return panel.webview.asWebviewUri(resource).toString();
      });
      if (this.renderVersions.get(panel) !== version) return;
      panel.title = `Preview: ${resolved.title}`;
      await panel.webview.postMessage({ type: "render", ...rendered });
    } catch (error) {
      if (this.renderVersions.get(panel) !== version) return;
      const message = error instanceof Error ? error.message : String(error);
      this.output.appendLine(`preview error: ${message}`);
      await panel.webview.postMessage({ type: "error", message });
    }
  }

  private async resolveTarget(target: PreviewTarget): Promise<ResolvedPreview> {
    if (target.kind === "document") {
      const document = await vscode.workspace.openTextDocument(target.uri);
      return {
        title: path.basename(target.uri.fsPath, path.extname(target.uri.fsPath)),
        sources: [{ uri: target.uri, text: document.getText() }],
        themeUri: await findTheme(target.uri),
      };
    }
    const project = await loadProject(target.manifestUri);
    const sources = await Promise.all(project.sourceUris.map(async uri => {
      const document = await vscode.workspace.openTextDocument(uri);
      return { uri, text: document.getText() };
    }));
    return { title: project.manifest.title, sources, themeUri: project.themeUri };
  }

  private refreshForUri(_uri: vscode.Uri): void {
    for (const [panel, target] of this.targets) void this.renderPanel(panel, target);
  }

  private activeSourceUri(): vscode.Uri | undefined {
    const uri = vscode.window.activeTextEditor?.document.uri;
    return uri && isMarkdownSource(uri) ? uri : undefined;
  }

  private currentDocumentUri(): vscode.Uri | undefined {
    const activeUri = this.activeSourceUri();
    if (activeUri) return activeUri;
    for (const [panel, target] of this.targets) {
      if (panel.active && target.kind === "document") return target.uri;
    }
    return this.lastTarget?.kind === "document" ? this.lastTarget.uri : undefined;
  }

  private targetFromActiveEditor(): PreviewTarget | undefined {
    const uri = this.activeSourceUri();
    return uri ? { kind: "document", uri } : undefined;
  }

  private activeOrLastPanel(): vscode.WebviewPanel | undefined {
    for (const panel of this.panels.values()) {
      if (panel.active) return panel;
    }
    if (!this.lastTarget) return undefined;
    const key = this.lastTarget.kind === "document"
      ? this.lastTarget.uri.toString()
      : this.lastTarget.manifestUri.toString();
    return this.panels.get(key);
  }

  private showError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.output.appendLine(message);
    vscode.window.showErrorMessage(`BiteWord: ${message}`);
  }

  private getHtml(webview: vscode.Webview): string {
    const asset = (...segments: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, "assets", ...segments));
    const nonce = getNonce();
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} https: data: file:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource} https: data:`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${asset("reset.css")}" rel="stylesheet"><link href="${asset("vscode.css")}" rel="stylesheet"><link href="${asset("editor.css")}" rel="stylesheet">
<title>BiteWord Preview</title><style id="bw-doc-style"></style></head>
<body><div id="error" hidden></div><div id="pages"></div><script nonce="${nonce}" src="${asset("editor.bundle.js")}"></script></body></html>`;
  }
}

function isExternalResource(href: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:|#|\/)/i.test(href);
}

function safeFileName(value: string): string {
  return value.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-|-$/g, "") || "biteword";
}

function exportDocument(title: string, body: string, css: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title><style>${css}
body{margin:0;background:#fff;color:#111}.bw-content{max-width:var(--bw-page-inner-width);margin:0 auto;padding:var(--bw-margin-top) var(--bw-margin-right) var(--bw-margin-bottom) var(--bw-margin-left)}
.bw-spacer{height:1lh}.bw-page-break,.bw-source+.bw-source{break-before:page}@page{size:auto;margin:0}
</style></head><body><main class="bw-content">${body}</main></body></html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character] as string));
}