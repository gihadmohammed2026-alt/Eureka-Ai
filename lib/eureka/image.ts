const IMAGE_NOUN = /\b(image|picture|photo|illustration|drawing|artwork|wallpaper|logo|icon|avatar|graphic)\b/i;
const GENERATION_VERB = /\b(generate|create|draw|make|design|paint|render)\b/i;
const GIVE_ME_PHRASE = /\b(give|show)\s+me\b/i;

export function looksLikeImageGenerationRequest(text: string): boolean {
  if (!IMAGE_NOUN.test(text)) return false;
  return GENERATION_VERB.test(text) || GIVE_ME_PHRASE.test(text);
}

export interface GenerateImageResult {
  images: string[];
  cost: number;
  model: string;
}

export class ImageGenerationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly creditsUrl?: string
  ) {
    super(message);
    this.name = 'ImageGenerationError';
  }
}

export async function generateImage(prompt: string): Promise<GenerateImageResult> {
  const response = await fetch('/api/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const body = await response.json().catch(() => null) as
    | { images?: string[]; cost?: number; model?: string; error?: string; code?: string; creditsUrl?: string }
    | null;

  if (!response.ok || !body?.images?.length) {
    throw new ImageGenerationError(
      body?.error ?? `Image generation failed (${response.status})`,
      body?.code ?? 'unknown',
      body?.creditsUrl
    );
  }

  return { images: body.images, cost: body.cost ?? 0, model: body.model ?? 'google/gemini-2.5-flash-image' };
}
