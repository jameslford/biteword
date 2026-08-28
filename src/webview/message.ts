export interface HostRender {
  type: "render";
  html: string;
  css: string;
}
export interface HostError {
  type: "error";
  message: string;
}
export interface HostCommand {
  type: "command";
  name: string;
}

export type HostMessage = HostRender | HostError | HostCommand;

export interface WvReady    { type: "ready"; }
export interface WvLog      { type: "log"; level: "log" | "warn" | "error"; msg: string; }
export type WebviewMessage = WvReady | WvLog;

interface VsCodeApi {
  postMessage(msg: WebviewMessage): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

let api: VsCodeApi | null = null;
export function vscodeApi(): VsCodeApi {
  if (!api) api = acquireVsCodeApi();
  return api;
}

export function post(msg: WebviewMessage): void {
  vscodeApi().postMessage(msg);
}

export function log(level: "log" | "warn" | "error", ...args: unknown[]): void {
  const msg = args.map(a => typeof a === "string" ? a : safeStringify(a)).join(" ");
  post({ type: "log", level, msg });
  // eslint-disable-next-line no-console
  (console as any)[level]?.(msg);
}

function safeStringify(v: unknown): string {
  try { return JSON.stringify(v); } catch { return String(v); }
}

export function onHostMessage(handler: (m: HostMessage) => void): void {
  window.addEventListener("message", (e) => {
    handler(e.data as HostMessage);
  });
}
