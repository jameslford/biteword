import * as vscode from "vscode";
import { MANIFEST_FILE } from "../project";
import { DEFAULT_THEME_SOURCE, THEME_FILE } from "../theme-config";

const MANIFEST_TEMPLATE = `version: 1
title: Untitled Book
theme: ${THEME_FILE}
sources:
  - manuscript
`;

const CHAPTER_TEMPLATE = `# Chapter 1

Start writing here.
`;

const MARKDOWNLINT_FILE = ".markdownlint-cli2.jsonc";
const MARKDOWNLINT_TEMPLATE = `{
  "overrides": [
    {
      "filter": ["*.bw", "**/*.bw"],
      "config": { "MD012": false },
      "combine": "merge"
    }
  ]
}
`;

export function registerNewBook(): vscode.Disposable {
  return vscode.commands.registerCommand("biteword.newBook", async () => {
    const defaultUri = vscode.workspace.workspaceFolders?.[0]?.uri;
    const selection = await vscode.window.showOpenDialog({
      defaultUri,
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: "Create Book Here",
    });
    const root = selection?.[0];
    if (!root) return;

    const manifestUri = vscode.Uri.joinPath(root, MANIFEST_FILE);
    const manuscriptUri = vscode.Uri.joinPath(root, "manuscript");
    const themeUri = vscode.Uri.joinPath(root, THEME_FILE);
    if (await exists(manifestUri) || await exists(themeUri) || await exists(manuscriptUri)) {
      vscode.window.showWarningMessage("That folder already contains BiteWord project files.");
      return;
    }

    const chapterUri = vscode.Uri.joinPath(manuscriptUri, "01-chapter.bw");
    const markdownlintUri = vscode.Uri.joinPath(root, MARKDOWNLINT_FILE);
    await vscode.workspace.fs.createDirectory(manuscriptUri);
    const writes = [
      writeText(manifestUri, MANIFEST_TEMPLATE),
      writeText(themeUri, DEFAULT_THEME_SOURCE),
      writeText(chapterUri, CHAPTER_TEMPLATE),
    ];
    if (!await exists(markdownlintUri)) writes.push(writeText(markdownlintUri, MARKDOWNLINT_TEMPLATE));
    await Promise.all(writes);
    const document = await vscode.workspace.openTextDocument(chapterUri);
    await vscode.window.showTextDocument(document);
  });
}

async function writeText(uri: vscode.Uri, value: string): Promise<void> {
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(value));
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}