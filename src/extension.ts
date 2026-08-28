import * as vscode from "vscode";
import { BiteWordPreviewManager } from "./preview";
import { registerNewDocument } from "./commands/new-document";
import { registerExportPdf } from "./commands/export-pdf";
import { registerExportHtml } from "./commands/export-html";
import { registerInstallGitattributes } from "./commands/install-gitattributes";
import { BiteWordSidebarProvider } from "./sidebar";
import { registerNewBook } from "./commands/new-book";

let output: vscode.OutputChannel;

export function getOutput(): vscode.OutputChannel {
  if (!output) output = vscode.window.createOutputChannel("BiteWord");
  return output;
}

export function activate(context: vscode.ExtensionContext) {
  const output = getOutput();
  output.appendLine("Activating BiteWord");
  context.subscriptions.push(output);
  const previewManager = new BiteWordPreviewManager(context, output);
  context.subscriptions.push(previewManager, previewManager.register());
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      BiteWordSidebarProvider.viewType,
      new BiteWordSidebarProvider()
    )
  );
  context.subscriptions.push(registerNewDocument());
  context.subscriptions.push(registerNewBook());
  context.subscriptions.push(registerExportPdf(previewManager));
  context.subscriptions.push(registerExportHtml(previewManager));
  context.subscriptions.push(registerInstallGitattributes());
  context.subscriptions.push(vscode.window.registerFileDecorationProvider({
    provideFileDecoration(uri) {
      return uri.path.toLowerCase().endsWith(".bw")
        ? new vscode.FileDecoration("BW", "BiteWord document", new vscode.ThemeColor("charts.blue"))
        : undefined;
    },
  }));
  output.appendLine("BiteWord activated");
}

export function deactivate() {}
