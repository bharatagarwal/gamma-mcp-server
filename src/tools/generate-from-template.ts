import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GammaClient } from "../gamma-client.js";

export function registerGenerateFromTemplateTool(server: McpServer, client: GammaClient) {
  server.tool(
    "generate-from-template",
    "Generate content based on an existing Gamma template",
    {
      gammaId: z.string().describe(
        "ID of the template gamma (find in Gamma app URL, format: g_xxxxxxxxxxxx)"
      ),
      prompt: z.string().describe(
        "Instructions for how to rework the template, e.g. 'Rework this pitch deck for a non-technical audience'"
      ),
      themeId: z.string().optional().describe("Theme ID from list-themes tool"),
      folderIds: z.array(z.string()).optional().describe("Folder IDs to save the gamma into"),
      exportAs: z.enum(["pdf", "pptx"]).optional().describe("Export format. Defaults to 'pptx'"),
      imageOptions: z.object({
        model: z.string().optional().describe("e.g. 'imagen-4-pro'"),
        style: z.string().optional().describe("e.g. 'photorealistic', 'minimal', 'illustrated'"),
      }).optional(),
      sharingOptions: z.object({
        workspaceAccess: z.enum(["noAccess", "view", "comment", "edit", "fullAccess"]).optional(),
        externalAccess: z.enum(["noAccess", "view", "comment", "edit", "fullAccess"]).optional(),
        emailOptions: z.object({
          recipients: z.array(z.string()).optional(),
          access: z.enum(["view", "comment", "edit"]).optional(),
        }).optional(),
      }).optional(),
    },
    async (args) => {
      try {
        const body: Record<string, unknown> = {
          gammaId: args.gammaId,
          prompt: args.prompt,
          exportAs: args.exportAs ?? "pptx",
        };

        if (args.themeId) body.themeId = args.themeId;
        if (args.folderIds) body.folderIds = args.folderIds;
        if (args.imageOptions) body.imageOptions = args.imageOptions;
        if (args.sharingOptions) body.sharingOptions = args.sharingOptions;

        const { generationId } = await client.generateFromTemplate(body);
        const result = await client.pollGeneration(generationId);

        if (result.status === "failed") {
          return {
            content: [{ type: "text" as const, text: `Generation failed: ${result.error ?? "Unknown error"}` }],
            isError: true,
          };
        }

        let response = `Template-based generation completed!\n\n`;
        response += `Gamma URL: ${result.gammaUrl}\n`;

        if (result.exports?.pptx?.url) {
          response += `PPTX Download: ${result.exports.pptx.url} (temporary link)\n`;
        }
        if (result.exports?.pdf?.url) {
          response += `PDF Download: ${result.exports.pdf.url} (temporary link)\n`;
        }

        if (result.creditsUsed != null || result.creditsRemaining != null) {
          response += `\nCredits used: ${result.creditsUsed ?? "?"} | Remaining: ${result.creditsRemaining ?? "?"}`;
        }

        return { content: [{ type: "text" as const, text: response }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text" as const, text: `Generation failed: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
