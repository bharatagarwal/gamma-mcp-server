import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GammaClient } from "../gamma-client.js";

export function registerListThemesTool(server: McpServer, client: GammaClient) {
  server.tool(
    "list-themes",
    "List available Gamma themes for styling presentations and documents",
    {
      search: z.string().optional().describe("Search themes by name"),
      limit: z.number().int().min(1).max(100).optional().describe("Max results to return. Defaults to 25"),
    },
    async (args) => {
      try {
        const themes = await client.listThemes(args.search, args.limit ?? 25);

        if (themes.length === 0) {
          return {
            content: [{ type: "text" as const, text: args.search
              ? `No themes found matching "${args.search}".`
              : "No themes available."
            }],
          };
        }

        let response = `Available themes (${themes.length}):\n\n`;
        for (let i = 0; i < themes.length; i++) {
          const theme = themes[i];
          response += `${i + 1}. ${theme.name}${theme.type ? ` (${theme.type})` : ""} — ID: ${theme.id}\n`;
        }
        response += `\nUse the theme ID in the generate-gamma tool's themeId parameter.`;

        return { content: [{ type: "text" as const, text: response }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text" as const, text: `Failed to list themes: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
