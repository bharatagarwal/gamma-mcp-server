import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GammaClient } from "../gamma-client.js";

export function registerGenerateTool(server: McpServer, client: GammaClient) {
  server.tool(
    "generate-gamma",
    "Generate a new Gamma presentation, document, webpage, or social post from text content",
    {
      inputText: z.string().describe(
        "Content to generate from. Can include \\n---\\n to force slide breaks. Can also include image URLs inline."
      ),
      textMode: z.enum(["generate", "condense", "preserve"]).describe(
        "'generate' expands from topic, 'condense' summarizes long content, 'preserve' keeps exact wording"
      ),
      format: z.enum(["presentation", "document", "social", "webpage"]).optional().describe(
        "Output format. Defaults to 'presentation'"
      ),
      numCards: z.number().int().min(1).max(60).optional().describe(
        "Number of slides/cards. Pro: 1-60, Ultra: 1-75"
      ),
      cardSplit: z.enum(["auto", "inputTextBreaks"]).optional().describe(
        "'auto' divides by numCards, 'inputTextBreaks' uses \\n---\\n markers in inputText. Defaults to 'auto'"
      ),
      themeId: z.string().optional().describe(
        "Theme ID from list-themes tool. Determines colors, fonts, overall look."
      ),
      additionalInstructions: z.string().optional().describe(
        "Extra instructions for Gamma, e.g. 'Make titles catchy', 'Use a dark theme'"
      ),
      exportAs: z.enum(["pdf", "pptx"]).optional().describe(
        "Also export as PDF or PPTX. Defaults to 'pptx'"
      ),
      textOptions: z.object({
        amount: z.enum(["brief", "medium", "detailed", "extensive"]).optional(),
        tone: z.string().optional().describe("e.g. 'professional, inspiring'"),
        audience: z.string().optional().describe("e.g. 'executive leadership'"),
        language: z.string().optional().describe("Language code, e.g. 'en'"),
      }).optional(),
      imageOptions: z.object({
        source: z.enum(["aiGenerated", "webSearch", "pictographic", "gifs", "placeholders", "none"])
          .optional()
          .describe("Image source. Use 'pictographic' for vector icons, 'none' for no images"),
        model: z.string().optional().describe("e.g. 'imagen-4-pro'"),
        style: z.string().optional().describe("e.g. 'photorealistic', 'minimal', 'illustrated'"),
      }).optional(),
      cardOptions: z.object({
        dimensions: z.string().optional().describe(
          "Presentation: 'fluid','16x9','4x3'. Document: 'fluid','pageless','letter','a4'. Social: '1x1','4x5','9x16'"
        ),
      }).optional(),
      folderIds: z.array(z.string()).optional().describe("Folder IDs to save the gamma into"),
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
        const format = args.format ?? "presentation";

        const body: Record<string, unknown> = {
          inputText: args.inputText,
          textMode: args.textMode,
          format,
          cardSplit: args.cardSplit ?? "auto",
          exportAs: args.exportAs ?? "pptx",
          textOptions: {
            amount: args.textOptions?.amount ?? "medium",
            tone: args.textOptions?.tone ?? "professional",
            language: args.textOptions?.language ?? "en",
            ...(args.textOptions?.audience && { audience: args.textOptions.audience }),
          },
          imageOptions: {
            source: args.imageOptions?.source ?? "pictographic",
            ...(args.imageOptions?.model && { model: args.imageOptions.model }),
            ...(args.imageOptions?.style && { style: args.imageOptions.style }),
          },
        };

        const dimensions = args.cardOptions?.dimensions ?? (format === "presentation" ? "16x9" : undefined);
        if (dimensions) {
          body.cardOptions = { dimensions };
        }

        if (args.numCards) body.numCards = args.numCards;
        if (args.themeId) body.themeId = args.themeId;
        if (args.additionalInstructions) body.additionalInstructions = args.additionalInstructions;
        if (args.folderIds) body.folderIds = args.folderIds;
        if (args.sharingOptions) body.sharingOptions = args.sharingOptions;

        const { generationId } = await client.generate(body);
        const result = await client.pollGeneration(generationId);

        if (result.status === "failed") {
          return {
            content: [{ type: "text" as const, text: `Generation failed: ${result.error ?? "Unknown error"}` }],
            isError: true,
          };
        }

        const label = format.charAt(0).toUpperCase() + format.slice(1);
        let response = `${label} generated successfully!\n\n`;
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
