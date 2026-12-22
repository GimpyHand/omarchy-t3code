import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const relay = join(root, "scripts", "ndjson-line-relay");

// Quickshell parks every request (including auth.login) until it receives
// `bridge.ready`, so the relay must forward each line as soon as it arrives
// instead of waiting for a full read chunk or for the bridge to exit.
test("ndjson-line-relay forwards a short line before its input closes", async (t) => {
  const child = spawn("python3", [relay], { stdio: ["pipe", "pipe", "ignore"] });
  t.after(() => {
    child.kill("SIGKILL");
  });
  const line = '{"protocolVersion":1,"type":"event","event":"bridge.ready","payload":{}}\n';
  const received = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("relay did not forward the line while stdin was still open")),
      3_000,
    );
    child.stdout.setEncoding("utf8");
    child.stdout.once("data", (chunk: string) => {
      clearTimeout(timer);
      resolve(chunk);
    });
  });
  child.stdin.write(line);
  assert.equal(await received, line);
});
