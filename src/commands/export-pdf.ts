import * as vscode from "vscode";
import { BiteWordPreviewManager } from "../preview";

export function registerExportPdf(previewManager: BiteWordPreviewManager): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.exportPdf", () => {
    previewManager.printActive();
  });
}
