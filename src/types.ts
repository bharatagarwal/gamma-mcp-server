export interface GenerationResult {
  generationId: string;
  status: "pending" | "inProgress" | "completed" | "failed";
  gammaUrl?: string;
  exports?: {
    pdf?: { url: string };
    pptx?: { url: string };
  };
  creditsUsed?: number;
  creditsRemaining?: number;
  error?: string;
}

export interface Theme {
  id: string;
  name: string;
  type?: string;
  [key: string]: unknown;
}

export interface Folder {
  id: string;
  name: string;
  [key: string]: unknown;
}

export interface PaginatedResponse<T> {
  data: T[];
  hasMore: boolean;
  nextCursor?: string;
}
