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

export async function streamExplanation(
  systemInstruction: string,
  userMessage: string,
  signal?: AbortSignal
): Promise<ReadableStream<Uint8Array>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiError("GEMINI_API_KEY is not configured", {
      code: "MISSING_API_KEY",
    });
  }

  const model = getGeminiChatModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

  const timeoutSignal = AbortSignal.timeout(25_000);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 600,
        },
      }),
      signal: combinedSignal,
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    throw new GeminiError(
      isTimeout ? "Gemini explanation request timed out" : "Gemini network error",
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

  if (!res.body) {
    throw new GeminiError("Gemini response has no body", {
      code: "INVALID_RESPONSE",
    });
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";

      function emitSseLine(rawLine: string) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) return;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        try {
          const parsed = JSON.parse(payload) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ text?: string }>;
              };
            }>;
          };
          const parts = parsed.candidates?.[0]?.content?.parts;
          if (!Array.isArray(parts)) return;
          for (const part of parts) {
            if (typeof part.text === "string" && part.text.length > 0) {
              controller.enqueue(encoder.encode(part.text));
            }
          }
        } catch {
          // Ignore malformed SSE JSON chunks
        }
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            emitSseLine(line);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          emitSseLine(buffer);
        }
        controller.close();
      } catch (err) {
        if (signal?.aborted) {
          controller.close();
          return;
        }
        controller.error(err);
      } finally {
        reader.releaseLock();
      }
    },
    cancel() {
      reader.cancel().catch(() => undefined);
    },
  });
}
