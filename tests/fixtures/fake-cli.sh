#!/bin/sh
# Cross-platform wrapper: runs the Node.js fake CLI fixture.
# Used on Linux/macOS CI where .exe PE binaries cannot execute.
exec node "$(dirname "$0")/fake-claude-cli.js" "$@"
