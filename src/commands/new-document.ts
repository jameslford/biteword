import * as vscode from "vscode";
import { DEFAULT_SETTINGS } from "../theme";

const TEMPLATE = `---
pageSize: ${DEFAULT_SETTINGS.pageSize}
marginTB: ${DEFAULT_SETTINGS.marginTB}
marginLR: ${DEFAULT_SETTINGS.marginLR}
bodyFont: ${DEFAULT_SETTINGS.bodyFont}
bodyFontSize: ${DEFAULT_SETTINGS.bodyFontSize}
---

# Untitled

Start writing here.
`;

export function registerNewDocument(): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.newDocument", async () => {
    const folders = vscode.workspace.workspaceFolders;
    const defaultUri = folders && folders[0]
      ? vscode.Uri.joinPath(folders[0].uri, "untitled.bw")
      : undefined;
    const target = await vscode.window.showSaveDialog({
      defaultUri,
      filters: { "BiteWord": ["bw"] },
      saveLabel: "Create",
    });
    if (!target) return;
    await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(TEMPLATE));
    await vscode.commands.executeCommand("vscode.openWith", target, "biteword.preview");
  });
}
