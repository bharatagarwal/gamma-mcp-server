import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GammaClient } from "../gamma-client.js";

export function registerListFoldersTool(server: McpServer, client: GammaClient) {
  server.tool(
    "list-folders",
    "List workspace folders in Gamma for organizing generated content",
    {
      search: z.string().optional().describe("Search folders by name"),
      limit: z.number().int().min(1).max(100).optional().describe("Max results to return. Defaults to 25"),
    },
    async (args) => {
      try {
        const folders = await client.listFolders(args.search, args.limit ?? 25);

        if (folders.length === 0) {
          return {
            content: [{ type: "text" as const, text: args.search
              ? `No folders found matching "${args.search}".`
              : "No folders available."
            }],
          };
        }

        let response = `Workspace folders (${folders.length}):\n\n`;
        for (let i = 0; i < folders.length; i++) {
          const folder = folders[i];
          response += `${i + 1}. ${folder.name} — ID: ${folder.id}\n`;
        }
        response += `\nUse folder IDs in the generate-gamma tool's folderIds parameter.`;

        return { content: [{ type: "text" as const, text: response }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text" as const, text: `Failed to list folders: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
