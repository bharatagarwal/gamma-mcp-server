# gamma-mcp-server

An MCP server that connects [Claude Code](https://claude.ai/code) to [Gamma's](https://gamma.app) presentation API. Generate presentations, documents, webpages, and social posts without leaving the terminal.

Built because Gamma has a REST API but no public MCP server. Their docs mention MCP and point to a Slack channel for access — the invite link is dead.

## Architecture

Single-process Node.js HTTP server on port 24748. Uses the [Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) with `StreamableHTTPServerTransport`.

Each incoming connection gets its own MCP session (UUID-keyed). A shared `GammaClient` singleton handles all Gamma API calls. Sessions are stored in an in-memory `Map<string, StreamableHTTPServerTransport>` and cleaned up on disconnect.

```
Claude Code ──POST /mcp──▶ HTTP Server ──▶ Session Router
                                              │
                          ┌───────────────────┤
                          ▼                   ▼
                     Session A           Session B
                     (McpServer)         (McpServer)
                          │                   │
                          └───────┬───────────┘
                                  ▼
                            GammaClient
                                  │
                                  ▼
                     https://public-api.gamma.app/v1.0
```

### Transport evolution

The server went through three transport stages:

1. **stdio** — MCP's default. Claude Code spawns the server as a child process. Simple but limited: one client, dies with the session.
2. **HTTP** — `StreamableHTTPServerTransport` on port 24748. Multiple clients, survives terminal closures. Session management via `mcp-session-id` header.
3. **launchd** — macOS launch agent for persistence. Starts on login, restarts on crash.

## Tools

| Tool | Description |
|------|-------------|
| `generate-gamma` | Generate a new presentation, document, webpage, or social post from text |
| `generate-from-template` | Remix an existing Gamma template with a new prompt |
| `list-themes` | Browse available visual themes |
| `list-folders` | Browse workspace folders |
| `check-generation-status` | One-shot status check for a generation ID |

Gamma's API is asynchronous — `generate-gamma` and `generate-from-template` poll every 10 seconds with a 5-minute timeout. If the timeout hits, the error includes the generation ID for manual checking via `check-generation-status`.

## Setup

```bash
npm install
npm run build
```

Set your Gamma API key:

```bash
export GAMMA_API_KEY="your-key-here"
```

Get your API key from [gamma.app/settings](https://gamma.app/settings).

### Run directly

```bash
npm start
# Server runs at http://127.0.0.1:24748/mcp
```

### Claude Code configuration

Add to your Claude Code MCP config:

```json
{
  "mcpServers": {
    "gamma": {
      "url": "http://127.0.0.1:24748/mcp"
    }
  }
}
```

### macOS launchd (optional)

Create `~/Library/LaunchAgents/dev.bharatagarwal.gamma-mcp.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>dev.bharatagarwal.gamma-mcp</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/local/bin/node</string>
    <string>/path/to/gamma-mcp-server/dist/index.js</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>GAMMA_API_KEY</key>
    <string>your-key-here</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
</dict>
</plist>
```

```bash
launchctl load ~/Library/LaunchAgents/dev.bharatagarwal.gamma-mcp.plist
```

## Status

Alpha. The server works but:

- No automated tests
- Hardcoded port (24748)
- No auth beyond the API key
- Output quality depends entirely on Gamma's generation engine

~400 lines of TypeScript across 8 files.

## Builder's log

Full write-up: [An MCP Server Gamma Should Have Built](https://bharatagarwal.dev/gamma-mcp.html)

## License

MIT
