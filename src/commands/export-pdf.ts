import * as vscode from "vscode";
import { getActiveBitewordPanel } from "../preview";

export function registerExportPdf(): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.exportPdf", async () => {
    const panel = getActiveBitewordPanel();
    if (!panel) {
      vscode.window.showWarningMessage("Open a BiteWord document first.");
      return;
    }
    panel.webview.postMessage({ type: "command", name: "print" });
  });
}
