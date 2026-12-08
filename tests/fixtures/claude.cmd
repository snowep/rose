@echo off
REM Windows shim so `spawn("claude", ["-p", prompt])` resolves the fake CLI fixture.
REM PATHEXT resolution finds `claude.cmd` for extension-less `claude` on Windows.
node "%~dp0fake-claude-cli.js" %*
