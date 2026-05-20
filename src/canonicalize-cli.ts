#!/usr/bin/env node
import * as fs from "node:fs";
import { canonicalize } from "./format/canonicalize";

function main() {
  const arg = process.argv[2];
  let source: string;
  if (arg && arg !== "-") {
    source = fs.readFileSync(arg, "utf8");
  } else {
    source = fs.readFileSync(0, "utf8");
  }
  process.stdout.write(canonicalize(source));
}

main();
