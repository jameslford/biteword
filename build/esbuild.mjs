// @ts-check
import esbuild from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const watch = process.argv.includes("--watch");

/** @type {import('esbuild').BuildOptions} */
const extensionConfig = {
  entryPoints: [path.join(root, "src/extension.ts")],
  bundle: true,
  platform: "node",
  target: "node16",
  format: "cjs",
  external: ["vscode"],
  outfile: path.join(root, "out/extension.js"),
  sourcemap: true,
  logLevel: "info",
};

/** @type {import('esbuild').BuildOptions} */
const webviewConfig = {
  entryPoints: [path.join(root, "src/webview/main.ts")],
  bundle: true,
  platform: "browser",
  target: "es2020",
  format: "iife",
  outfile: path.join(root, "assets/editor.bundle.js"),
  sourcemap: true,
  logLevel: "info",
};

/** @type {import('esbuild').BuildOptions} */
const cliConfig = {
  entryPoints: [path.join(root, "src/canonicalize-cli.ts")],
  bundle: true,
  platform: "node",
  target: "node16",
  format: "cjs",
  outfile: path.join(root, "out/canonicalize-cli.js"),
  banner: { js: "#!/usr/bin/env node" },
  sourcemap: true,
  logLevel: "info",
};

if (watch) {
  const extCtx = await esbuild.context(extensionConfig);
  const webCtx = await esbuild.context(webviewConfig);
  const cliCtx = await esbuild.context(cliConfig);
  await Promise.all([extCtx.watch(), webCtx.watch(), cliCtx.watch()]);
  console.log("[esbuild] watching…");
} else {
  await esbuild.build(extensionConfig);
  await esbuild.build(webviewConfig);
  await esbuild.build(cliConfig);
}
