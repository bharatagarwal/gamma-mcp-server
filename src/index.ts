import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { GammaClient } from "./gamma-client.js";
import { registerGenerateTool } from "./tools/generate.js";
import { registerGenerateFromTemplateTool } from "./tools/generate-from-template.js";
import { registerListThemesTool } from "./tools/list-themes.js";
import { registerListFoldersTool } from "./tools/list-folders.js";
import { registerCheckStatusTool } from "./tools/check-status.js";

const PORT = 24748;

const apiKey = process.env.GAMMA_API_KEY;
if (!apiKey) {
  console.error("FATAL: GAMMA_API_KEY environment variable is required.");
  console.error("Get your API key from: https://gamma.app/settings");
  process.exit(1);
}

const gammaClient = new GammaClient(apiKey);

function createMcpServer(): McpServer {
  const server = new McpServer({ name: "gamma", version: "1.0.0" });
  registerGenerateTool(server, gammaClient);
  registerGenerateFromTemplateTool(server, gammaClient);
  registerListThemesTool(server, gammaClient);
  registerListFoldersTool(server, gammaClient);
  registerCheckStatusTool(server, gammaClient);
  return server;
}

const sessions = new Map<string, StreamableHTTPServerTransport>();

const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, mcp-session-id, mcp-protocol-version");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname !== "/mcp") {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  // Route to existing session
  if (sessionId && sessions.has(sessionId)) {
    const transport = sessions.get(sessionId)!;
    await transport.handleRequest(req, res);
    return;
  }

  // Reject unknown session IDs (not a new connection)
  if (sessionId) {
    res.writeHead(404);
    res.end("Session not found");
    return;
  }

  // New session
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    onsessioninitialized: (newSessionId: string) => {
      sessions.set(newSessionId, transport);
    },
    onsessionclosed: (closedSessionId: string) => {
      sessions.delete(closedSessionId);
    },
  });

  transport.onclose = () => {
    if (transport.sessionId) {
      sessions.delete(transport.sessionId);
    }
  };

  const mcpServer = createMcpServer();
  await mcpServer.connect(transport);
  await transport.handleRequest(req, res);
});

httpServer.listen(PORT, "127.0.0.1", () => {
  console.error(`Gamma MCP server running at http://127.0.0.1:${PORT}/mcp`);
});
