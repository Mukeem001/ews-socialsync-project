export const runtime = "nodejs";
export const maxDuration = 150;

const maxRequestBytes = 5 * 1024 * 1024;
const maxFrameCharacters = 900_000;
const maxFrames = 3;
const platforms = ["Instagram", "Facebook", "LinkedIn", "Threads"] as const;
const platformEmojis: Record<(typeof platforms)[number], string> = {
  Instagram: "✨",
  Facebook: "🌟",
  LinkedIn: "💡",
  Threads: "💬",
};

type GeneratedContent = {
  title: string;
  description: string;
  hashtags: string[];
  platformCaptions: Record<(typeof platforms)[number], string>;
};

type MediaFrame = {
  timestamp: string;
  image: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMediaFrame(value: unknown): value is MediaFrame {
  return (
    typeof value === "object" &&
    value !== null &&
    "timestamp" in value &&
    typeof value.timestamp === "string" &&
    value.timestamp.length <= 24 &&
    "image" in value &&
    typeof value.image === "string" &&
    value.image.length <= maxFrameCharacters &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value.image)
  );
}

function isGeneratedContent(value: unknown): value is GeneratedContent {
  if (!isRecord(value) || !isRecord(value.platformCaptions)) return false;
  const captions = value.platformCaptions;
  return (
    platforms.every((platform) => typeof captions[platform] === "string") &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    Array.isArray(value.hashtags) &&
    value.hashtags.every((tag) => typeof tag === "string")
  );
}

function cleanCaption(caption: string) {
  return caption
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function formatCaption(
  caption: string,
  platform: (typeof platforms)[number],
  hashtags: string[],
) {
  const cleaned = cleanCaption(caption);
  const withEmoji =
    cleaned && !/\p{Extended_Pictographic}/u.test(cleaned)
      ? `${cleaned} ${platformEmojis[platform]}`
      : cleaned;
  const hashtagLine = hashtags.map((tag) => `#${tag}`).join(" ");
  return [withEmoji, hashtagLine].filter(Boolean).join("\n\n");
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxRequestBytes) {
    return Response.json(
      { error: "The media preview is too large to analyze. Try a smaller file." },
      { status: 413 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid analysis request." }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("frames" in payload) ||
    !Array.isArray(payload.frames) ||
    payload.frames.length < 1 ||
    payload.frames.length > maxFrames ||
    !payload.frames.every(isMediaFrame) ||
    payload.frames.reduce(
      (total, frame) => total + frame.image.length,
      0,
    ) > maxRequestBytes
  ) {
    return Response.json(
      { error: "The media frames are invalid or exceed the analysis limit." },
      { status: 400 },
    );
  }

  let variation = 0;
  if (isRecord(payload) && "variation" in payload) {
    if (
      typeof payload.variation !== "number" ||
      !Number.isInteger(payload.variation) ||
      payload.variation < 0 ||
      payload.variation > 20
    ) {
      return Response.json(
        { error: "The caption variation number is invalid." },
        { status: 400 },
      );
    }
    variation = payload.variation;
  }

  const model = process.env.OLLAMA_MODEL ?? "gemma3:4b";
  const ollamaBaseUrl = (
    process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434"
  ).replace(/\/+$/, "");
  const frameList = payload.frames
    .map((frame, index) => `${index + 1}. ${frame.timestamp}`)
    .join("\n");
  const message = {
    role: "user",
    content: [
      "Analyze the attached media. The images are ordered video frames from first to last; use their timestamps to understand the sequence. If there is only one image, analyze that image.",
      `Frame timestamps:\n${frameList}`,
      "Write natural English social media content based only on what is visibly supported. Do not invent names, locations, events, or claims. Return a concise title, a descriptive summary, 3 to 6 relevant hashtags without # symbols, and distinct captions for Instagram, Facebook, LinkedIn, and Threads. Each platform caption must be ready to paste, use an appropriate emoji, and have a concise hook followed by a blank line and the hashtags. Keep the platform tone distinct.",
      variation > 0
        ? `Create alternative ${variation}: make the hooks and wording noticeably different from a standard first suggestion, while keeping every claim grounded in the media.`
        : "Create the strongest first caption option.",
    ].join("\n\n"),
    images: payload.frames.map((frame) => frame.image),
  };

  const format = {
    type: "object",
    additionalProperties: false,
    properties: {
      title: { type: "string" },
      description: { type: "string" },
      hashtags: {
        type: "array",
        items: { type: "string" },
      },
      platformCaptions: {
        type: "object",
        additionalProperties: false,
        properties: Object.fromEntries(
          platforms.map((platform) => [platform, { type: "string" }]),
        ),
        required: [...platforms],
      },
    },
    required: ["title", "description", "hashtags", "platformCaptions"],
  };

  let ollamaResponse: Response;
  try {
    ollamaResponse = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [message],
        format,
        stream: false,
        options: { temperature: variation > 0 ? 0.85 : 0.7 },
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    const message =
      error instanceof DOMException && error.name === "TimeoutError"
        ? "Ollama took too long to analyze this media. Try again with a shorter video."
        : "Could not connect to Ollama. Make sure Ollama is running on this Mac.";
    return Response.json({ error: message }, { status: 503 });
  }

  if (!ollamaResponse.ok) {
    if (ollamaResponse.status === 404) {
      return Response.json(
        {
          error: `Ollama model "${model}" was not found. Run: ollama pull ${model}`,
        },
        { status: 503 },
      );
    }
    const details = await ollamaResponse.text();
    return Response.json(
      {
        error: `Ollama could not analyze this media (${ollamaResponse.status}). ${details.slice(0, 300)}`,
      },
      { status: 502 },
    );
  }

  let result: unknown;
  try {
    result = await ollamaResponse.json();
  } catch {
    return Response.json(
      { error: "Ollama returned an unreadable response." },
      { status: 502 },
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    !("message" in result) ||
    typeof result.message !== "object" ||
    result.message === null ||
    !("content" in result.message) ||
    typeof result.message.content !== "string"
  ) {
    return Response.json(
      { error: "Ollama returned an incomplete response." },
      { status: 502 },
    );
  }

  let content: unknown;
  try {
    content = JSON.parse(result.message.content);
  } catch {
    return Response.json(
      { error: "Ollama did not return valid caption suggestions. Try again." },
      { status: 502 },
    );
  }

  if (!isGeneratedContent(content)) {
    return Response.json(
      { error: "Ollama returned incomplete caption suggestions. Try again." },
      { status: 502 },
    );
  }

  const hashtags = [
    ...new Map(
      content.hashtags
        .map((tag) => tag.trim().replace(/^#+/, "").replace(/\s+/g, ""))
        .map((tag) => tag.replace(/[^\p{L}\p{N}_]/gu, ""))
        .filter(Boolean)
        .map((tag) => [tag.toLowerCase(), tag]),
    ).values(),
  ].slice(0, 6);
  const platformCaptions = Object.fromEntries(
    platforms.map((platform) => [
      platform,
      formatCaption(content.platformCaptions[platform], platform, hashtags),
    ]),
  );
  return Response.json({
    content: {
      ...content,
      hashtags,
      platformCaptions,
    },
  });
}
