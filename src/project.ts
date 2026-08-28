import * as path from "node:path";
import * as vscode from "vscode";
import { load } from "js-yaml";
import { THEME_FILE } from "./theme-config";

export const MANIFEST_FILE = "biteword.yml";

export interface BiteWordManifest {
  version: 1;
  title: string;
  theme: string;
  sources: string[];
}

export interface BiteWordProject {
  manifestUri: vscode.Uri;
  manifest: BiteWordManifest;
  themeUri: vscode.Uri;
  sourceUris: vscode.Uri[];
}

export function parseManifest(source: string): BiteWordManifest {
  const value = load(source);
  if (!isRecord(value)) throw new Error("biteword.yml must contain a YAML object.");
  if (value.version !== undefined && value.version !== 1) {
    throw new Error("Only BiteWord manifest version 1 is supported.");
  }
  if (!Array.isArray(value.sources) || value.sources.length === 0 || !value.sources.every(item => typeof item === "string")) {
    throw new Error("biteword.yml must define a non-empty sources list.");
  }
  return {
    version: 1,
    title: typeof value.title === "string" && value.title.trim() ? value.title.trim() : "BiteWord Book",
    theme: typeof value.theme === "string" && value.theme.trim() ? value.theme : THEME_FILE,
    sources: value.sources,
  };
}

export async function loadProject(manifestUri: vscode.Uri): Promise<BiteWordProject> {
  const manifest = await readManifest(manifestUri);
  const root = vscode.Uri.file(path.dirname(manifestUri.fsPath));
  const sourceUris: vscode.Uri[] = [];
  const seen = new Set<string>();

  for (const entry of manifest.sources) {
    const entryUri = vscode.Uri.file(path.resolve(root.fsPath, entry));
    for (const sourceUri of await expandSource(entryUri)) {
      const key = sourceUri.fsPath;
      if (!seen.has(key)) {
        seen.add(key);
        sourceUris.push(sourceUri);
      }
    }
  }

  if (sourceUris.length === 0) throw new Error("The BiteWord project contains no .bw or .md source files.");
  return {
    manifestUri,
    manifest,
    themeUri: vscode.Uri.file(path.resolve(root.fsPath, manifest.theme)),
    sourceUris,
  };
}

export async function findProjectManifest(startUri?: vscode.Uri): Promise<vscode.Uri | undefined> {
  const workspaceFolder = startUri
    ? vscode.workspace.getWorkspaceFolder(startUri)
    : vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) return undefined;
  let directory = startUri && startUri.scheme === "file"
    ? path.dirname(startUri.fsPath)
    : workspaceFolder.uri.fsPath;
  const root = workspaceFolder.uri.fsPath;

  while (directory.startsWith(root)) {
    const candidate = vscode.Uri.file(path.join(directory, MANIFEST_FILE));
    if (await exists(candidate)) return candidate;
    if (directory === root) break;
    const parent = path.dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  return undefined;
}

export async function findTheme(startUri?: vscode.Uri): Promise<vscode.Uri | undefined> {
  const manifestUri = await findProjectManifest(startUri);
  if (manifestUri) {
    const manifest = await readManifest(manifestUri);
    return vscode.Uri.file(path.resolve(path.dirname(manifestUri.fsPath), manifest.theme));
  }
  const folder = startUri ? vscode.workspace.getWorkspaceFolder(startUri) : vscode.workspace.workspaceFolders?.[0];
  if (!folder) return undefined;
  const candidate = vscode.Uri.joinPath(folder.uri, THEME_FILE);
  return await exists(candidate) ? candidate : undefined;
}

async function readManifest(uri: vscode.Uri): Promise<BiteWordManifest> {
  const bytes = await vscode.workspace.fs.readFile(uri);
  return parseManifest(new TextDecoder().decode(bytes));
}

async function expandSource(uri: vscode.Uri): Promise<vscode.Uri[]> {
  let stat: vscode.FileStat;
  try {
    stat = await vscode.workspace.fs.stat(uri);
  } catch {
    throw new Error(`Manifest source does not exist: ${uri.fsPath}`);
  }
  if (stat.type & vscode.FileType.File) {
    return isMarkdownSource(uri) ? [uri] : [];
  }
  if (!(stat.type & vscode.FileType.Directory)) return [];

  const output: vscode.Uri[] = [];
  const entries = (await vscode.workspace.fs.readDirectory(uri))
    .filter(([name]) => !name.startsWith("."))
    .sort(([left], [right]) => left.localeCompare(right, undefined, { numeric: true }));
  for (const [name] of entries) {
    output.push(...await expandSource(vscode.Uri.joinPath(uri, name)));
  }
  return output;
}

export function isMarkdownSource(uri: vscode.Uri): boolean {
  return /\.(bw|md)$/i.test(uri.path);
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}