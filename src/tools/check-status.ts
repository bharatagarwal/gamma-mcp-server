import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GammaClient } from "../gamma-client.js";

export function registerCheckStatusTool(server: McpServer, client: GammaClient) {
  server.tool(
    "check-generation-status",
    "Check the status of a Gamma generation (useful if polling timed out or to check progress)",
    {
      generationId: z.string().describe(
        "The generation ID returned from generate-gamma or generate-from-template"
      ),
    },
    async (args) => {
      try {
        const result = await client.getGenerationStatus(args.generationId);

        let response = `Generation ${args.generationId}\n`;
        response += `Status: ${result.status}\n`;

        if (result.status === "completed") {
          response += `\nGamma URL: ${result.gammaUrl}\n`;
          if (result.exports?.pptx?.url) {
            response += `PPTX Download: ${result.exports.pptx.url} (temporary link)\n`;
          }
          if (result.exports?.pdf?.url) {
            response += `PDF Download: ${result.exports.pdf.url} (temporary link)\n`;
          }
        }

        if (result.status === "failed") {
          response += `Error: ${result.error ?? "Unknown error"}\n`;
        }

        if (result.creditsUsed != null || result.creditsRemaining != null) {
          response += `\nCredits used: ${result.creditsUsed ?? "?"} | Remaining: ${result.creditsRemaining ?? "?"}`;
        }

        return { content: [{ type: "text" as const, text: response }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text" as const, text: `Failed to check status: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
