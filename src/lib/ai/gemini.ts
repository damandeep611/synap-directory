export class GeminiError extends Error {
  status?: number;
  code?: string;

  constructor(
    message: string,
    options?: { status?: number; code?: string; cause?: unknown }
  ) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = "GeminiError";
    this.status = options?.status;
    this.code = options?.code;
  }
}

export function getGeminiEmbedModel(): string {
  return process.env.GEMINI_EMBED_MODEL?.trim() || "gemini-embedding-2";
}

export function getGeminiChatModel(): string {
  return process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.5-flash-lite";
}

function l2Normalize(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0 || !Number.isFinite(norm)) return vec;
  return vec.map((v) => v / norm);
}

export async function embed(
  text: string,
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"
): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiError("GEMINI_API_KEY is not configured", {
      code: "MISSING_API_KEY",
    });
  }

  const trimmed = text.trim();
  if (!trimmed) {
    throw new GeminiError("Cannot embed empty text", {
      code: "EMPTY_TEXT",
    });
  }

  const model = getGeminiEmbedModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        content: { parts: [{ text: trimmed }] },
        taskType,
        outputDimensionality: 768,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    throw new GeminiError(
      isTimeout ? "Gemini embedding request timed out" : "Gemini network error",
      {
        code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
        cause: err,
      }
    );
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {
      detail = "";
    }
    throw new GeminiError(
      `Gemini API error (${res.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      {
        status: res.status,
        code: "HTTP_ERROR",
      }
    );
  }

  let data: { embedding?: { values?: unknown } };
  try {
    data = (await res.json()) as { embedding?: { values?: unknown } };
  } catch (err) {
    throw new GeminiError("Invalid JSON from Gemini API", {
      code: "INVALID_RESPONSE",
      cause: err,
    });
  }

  const values = data.embedding?.values;
  if (!Array.isArray(values) || values.length !== 768) {
    throw new GeminiError(
      `Unexpected embedding dimensions: ${Array.isArray(values) ? values.length : "none"}`,
      { code: "INVALID_DIMENSIONS" }
    );
  }

  const numeric = values.map((v) => Number(v));
  if (numeric.some((v) => !Number.isFinite(v))) {
    throw new GeminiError("Embedding contains non-finite numbers", {
      code: "INVALID_VALUES",
    });
  }

  return l2Normalize(numeric);
}
