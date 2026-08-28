import * as vscode from "vscode";
const TEMPLATE = `# Untitled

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
    const document = await vscode.workspace.openTextDocument(target);
    await vscode.window.showTextDocument(document);
  });
}
