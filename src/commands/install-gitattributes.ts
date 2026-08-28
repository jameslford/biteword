import * as vscode from "vscode";
import * as path from "node:path";
import * as fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const pexec = promisify(execFile);
const ATTR_LINE = "*.bw diff=biteword";

export function registerInstallGitattributes(): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.installGitattributes", async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      vscode.window.showWarningMessage("Open a workspace folder first.");
      return;
    }
    const root = folder.uri.fsPath;
    const gaPath = path.join(root, ".gitattributes");
    let existing = "";
    try { existing = await fs.readFile(gaPath, "utf8"); } catch { /* missing is fine */ }
    if (!existing.split(/\r?\n/).some(l => l.trim() === ATTR_LINE)) {
      const sep = existing.length && !existing.endsWith("\n") ? "\n" : "";
      await fs.writeFile(gaPath, existing + sep + ATTR_LINE + "\n", "utf8");
    }
    // Locate the canonicalize CLI inside the installed extension.
    const ext = vscode.extensions.getExtension("biteword.biteword");
    const extPath = ext?.extensionPath || path.resolve(__dirname, "..");
    const cliPath = path.join(extPath, "out", "canonicalize-cli.js");
    try {
      await pexec("git", ["config", "diff.biteword.textconv", `node ${cliPath}`], { cwd: root });
      vscode.window.showInformationMessage("BiteWord diff driver installed for this repo.");
    } catch (err: any) {
      vscode.window.showErrorMessage(`Failed to configure git diff driver: ${err.message || err}`);
    }
  });
}
