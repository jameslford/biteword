import * as vscode from "vscode";
import { BiteWordPreviewProvider } from "./preview";
import { registerNewDocument } from "./commands/new-document";
import { registerExportPdf } from "./commands/export-pdf";
import { registerExportHtml } from "./commands/export-html";
import { registerInstallGitattributes } from "./commands/install-gitattributes";
import { BiteWordSidebarProvider } from "./sidebar";

let output: vscode.OutputChannel;

export function getOutput(): vscode.OutputChannel {
  if (!output) output = vscode.window.createOutputChannel("BiteWord");
  return output;
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(getOutput());
  const previewProvider = new BiteWordPreviewProvider(context);
  context.subscriptions.push(previewProvider.register());
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      BiteWordSidebarProvider.viewType,
      new BiteWordSidebarProvider(previewProvider)
    )
  );
  context.subscriptions.push(registerNewDocument());
  context.subscriptions.push(registerExportPdf());
  context.subscriptions.push(registerExportHtml());
  context.subscriptions.push(registerInstallGitattributes());
}

export function deactivate() {}
