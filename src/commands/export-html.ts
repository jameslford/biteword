import * as vscode from "vscode";
import { BiteWordPreviewManager } from "../preview";

export function registerExportHtml(previewManager: BiteWordPreviewManager): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.exportHtml", async () => {
    await previewManager.exportActiveHtml();
  });
}
