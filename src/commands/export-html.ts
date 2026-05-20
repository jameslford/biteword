import * as vscode from "vscode";
import { parseSource } from "../format/parse";
import { settingsToCss } from "../theme";

export function registerExportHtml(): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.exportHtml", async () => {
    const doc = vscode.window.activeTextEditor?.document || findActiveBwDocument();
    if (!doc || !doc.fileName.endsWith(".bw")) {
      vscode.window.showWarningMessage("Open a .bw document first.");
      return;
    }
    const parsed = parseSource(doc.getText());
    const css = settingsToCss(parsed.settings);
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(baseName(doc.fileName))}</title>
<style>${css}
body{margin:0;font-family:var(--bw-body-font);font-size:var(--bw-body-font-size);line-height:var(--bw-line-height);max-width:var(--bw-page-inner-width);padding:var(--bw-margin-tb) var(--bw-margin-lr);margin:auto;}
h1,h2,h3,h4,h5,h6{font-family:var(--bw-header-font);}
</style></head><body>${parsed.html}</body></html>`;
    const target = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(doc.fileName.replace(/\.bw$/, ".html")),
      filters: { HTML: ["html"] },
    });
    if (!target) return;
    await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(html));
    vscode.window.showInformationMessage(`Exported to ${target.fsPath}`);
  });
}

function findActiveBwDocument(): vscode.TextDocument | undefined {
  return vscode.workspace.textDocuments.find(d => d.fileName.endsWith(".bw"));
}

function baseName(p: string): string { return p.split(/[/\\]/).pop() || p; }

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));
}
