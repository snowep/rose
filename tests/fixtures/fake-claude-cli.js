#!/usr/bin/env node
/**
 * fake-claude-cli.js — Deterministic fake Claude Code CLI fixture for Rose tests.
 *
 * Mimics the `claude` CLI surface used by ClaudeCodeRuntimeAdapter:
 *   `claude --version`        -> prints version, exits 0   (checkAvailability)
 *   `claude -p <prompt>`      -> main invocation (invoke)
 *
 * Behavior is controlled exclusively by environment variables so tests stay
 * deterministic and never need real Claude Code credentials:
 *
 *   FAKE_CLAUDE_MODE          - succeed (default) | fail | auth | exit-nonzero |
 *                               timeout | slow-succeed
 *   FAKE_CLAUDE_DELAY_MS      - artificial delay before replying (default 0;
 *                               slow-succeed defaults to 2000ms)
 *   FAKE_CLAUDE_CALL_LOG      - append one JSON line per invocation (call count
 *                               assertions in integration tests)
 *   FAKE_CLAUDE_ECHO_ENV      - if "1", print every env var to stdout and exit 0
 *                               (env-leakage assertions)
 *
 * Exit codes / streams mirror real CLI behavior so the adapter's error
 * classification (unavailable/auth/permission/timeout/execution/cancelled) is
 * exercised faithfully:
 *   succeed      -> stdout response, exit 0
 *   fail         -> stderr generic error, exit 1  -> "execution"
 *   auth         -> stderr "Authentication failed...", exit 1 -> "auth"
 *   exit-nonzero -> stderr "boom", exit 3         -> "execution"
 *   timeout      -> never exits on its own        -> adapter kills it -> "timeout"
 *   slow-succeed -> waits DELAY then stdout, exit 0 (cancellation target)
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);

// Read config file via FAKE_CLAUDE_CONFIG_PATH env var (most reliable on CI).
// Falls back to local config file and project root config for local dev.
const configPath = process.env.FAKE_CLAUDE_CONFIG_PATH;
const config = {};
if (configPath) {
  try {
    const content = fs.readFileSync(configPath, "utf8");
    for (const line of content.split("\n")) {
      const eq = line.indexOf("=");
      if (eq > 0) {
        config[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
      }
    }
  } catch {
    // Config file not found; fall back to local config
  }
}
// Fallback: local config file next to fixture
if (Object.keys(config).length === 0) {
  const localConfigPath = path.join(__dirname, "fake-cli.config.txt");
  try {
    const content = fs.readFileSync(localConfigPath, "utf8");
    for (const line of content.split("\n")) {
      const eq = line.indexOf("=");
      if (eq > 0) {
        config[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
      }
    }
  } catch {
    // No local config
  }
}
// Fallback: project root config
if (Object.keys(config).length === 0) {
  const rootConfigPath = path.join(process.cwd(), "fake-cli.config.txt");
  try {
    const content = fs.readFileSync(rootConfigPath, "utf8");
    for (const line of content.split("\n")) {
      const eq = line.indexOf("=");
      if (eq > 0) {
        config[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
      }
    }
  } catch {
    // No root config
  }
}

function appendLog(entry) {
  const logPath = process.env.FAKE_CLAUDE_CALL_LOG;
  if (!logPath) return;
  try {
    fs.appendFileSync(logPath, JSON.stringify(entry) + "\n");
  } catch {
    // Best-effort only; call logging must never break the fixture.
  }
}

const startTime = Date.now();
const promptIndex = args.indexOf("-p");
const prompt = promptIndex >= 0 ? args.slice(promptIndex + 1).join(" ") : "";
const mode = process.env.FAKE_CLAUDE_MODE || config.mode || "succeed";
const output = process.env.FAKE_CLAUDE_OUTPUT || config.output || "fake response";
const delayMs =
  mode === "slow-succeed"
    ? Number(process.env.FAKE_CLAUDE_DELAY_MS || config.delay_ms || "2000")
    : Number(process.env.FAKE_CLAUDE_DELAY_MS || config.delay_ms || "0");
const echoEnv = process.env.FAKE_CLAUDE_ECHO_ENV === "1" || config.echo_env === "1";
const version = process.env.FAKE_CLAUDE_VERSION || config.version || "0.0.0";

let exited = false;

function exit(code) {
  if (exited) return;
  exited = true;
  appendLog({
    mode,
    promptLength: prompt.length,
    exitCode: code,
    durationMs: Date.now() - startTime,
  });
  process.exit(code);
}

if (args.includes("--version")) {
  process.stdout.write(`${process.env.FAKE_CLAUDE_VERSION ?? "0.0.0"}\n`);
  exit(0);
}

if (args.includes("auth") && args.includes("status")) {
  if (mode === "auth") {
    process.stderr.write("authentication failed: credentials not found\n");
    exit(1);
    return;
  }
  process.stdout.write('{"authenticated":true,"plan":"pro"}\n');
  exit(0);
  return;
}

function respond() {
  if (echoEnv) {
    for (const [key, value] of Object.entries(process.env)) {
      process.stdout.write(`${key}=${value}\n`);
    }
    exit(0);
    return;
  }

  if (mode === "auth") {
    process.stderr.write("authentication failed: credentials not found\n");
    exit(1);
    return;
  }

  if (mode === "permission") {
    process.stderr.write("permission denied: access denied\n");
    exit(1);
    return;
  }

  if (mode === "fail") {
    process.stderr.write("Execution failed: simulated runtime error\n");
    exit(1);
    return;
  }

  if (mode === "exit-nonzero") {
    process.stderr.write("boom\n");
    exit(3);
    return;
  }

  // "succeed" and "slow-succeed"
  process.stdout.write(`${output}\n`);
  exit(0);
}

if (mode === "timeout") {
  // "timeout" mode intentionally never exits: the adapter's own
  // timeout kills the child, producing the "timeout" error path.
  // Keep the event loop alive indefinitely.
  setInterval(() => {}, 1000);
  return;
}

const handle = setTimeout(respond, delayMs);
// Keep the process alive until respond() runs and exits.
handle.ref();
