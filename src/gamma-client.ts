import type { GenerationResult, Theme, Folder, PaginatedResponse } from "./types.js";

const BASE_URL = "https://public-api.gamma.app/v1.0";
const POLL_INTERVAL_MS = 10_000;
const POLL_TIMEOUT_MS = 300_000;

export class GammaClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${BASE_URL}${path}`;
    const headers: Record<string, string> = {
      "X-API-KEY": this.apiKey,
      "Content-Type": "application/json",
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new Error(`Network error calling Gamma API: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      if (response.status === 401) {
        throw new Error("Invalid or expired Gamma API key. Check your GAMMA_API_KEY.");
      }
      if (response.status === 402) {
        throw new Error("Insufficient Gamma credits. Purchase more at gamma.app/settings.");
      }
      if (response.status === 429) {
        throw new Error("Rate limited by Gamma API. Wait and retry.");
      }
      throw new Error(`Gamma API error (${response.status}): ${text}`);
    }

    return response.json() as Promise<T>;
  }

  async generate(params: Record<string, unknown>): Promise<{ generationId: string }> {
    return this.request<{ generationId: string }>("POST", "/generations", params);
  }

  async generateFromTemplate(params: Record<string, unknown>): Promise<{ generationId: string }> {
    return this.request<{ generationId: string }>("POST", "/generations/from-template", params);
  }

  async getGenerationStatus(generationId: string): Promise<GenerationResult> {
    return this.request<GenerationResult>("GET", `/generations/${encodeURIComponent(generationId)}`);
  }

  async pollGeneration(generationId: string): Promise<GenerationResult> {
    const startTime = Date.now();

    while (Date.now() - startTime < POLL_TIMEOUT_MS) {
      const status = await this.getGenerationStatus(generationId);

      if (status.status === "completed" || status.status === "failed") {
        return status;
      }

      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }

    throw new Error(
      `Generation timed out after 5 minutes. Check manually with generation ID: ${generationId}`
    );
  }

  private async fetchPaginated<T>(
    endpoint: string,
    params: Record<string, string> = {},
    limit: number = 25
  ): Promise<T[]> {
    const results: T[] = [];
    let cursor: string | undefined;

    while (results.length < limit) {
      const queryParams = new URLSearchParams({
        ...params,
        limit: String(Math.min(limit - results.length, 100)),
      });
      if (cursor) {
        queryParams.set("cursor", cursor);
      }

      const response = await this.request<PaginatedResponse<T>>(
        "GET",
        `${endpoint}?${queryParams.toString()}`
      );

      results.push(...response.data);

      if (!response.hasMore || !response.nextCursor) {
        break;
      }
      cursor = response.nextCursor;
    }

    return results.slice(0, limit);
  }

  async listThemes(search?: string, limit: number = 25): Promise<Theme[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    return this.fetchPaginated<Theme>("/themes", params, limit);
  }

  async listFolders(search?: string, limit: number = 25): Promise<Folder[]> {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    return this.fetchPaginated<Folder>("/folders", params, limit);
  }
}
