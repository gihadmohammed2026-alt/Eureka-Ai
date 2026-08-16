import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { saveGeneratedImage } from '@/lib/auth/generated-images';

export const runtime = 'nodejs';

const requestSchema = z.object({
  prompt: z.string().min(1).max(4_000),
});

const IMAGE_MODEL = 'google/gemini-2.5-flash-image';

export async function POST(request: Request) {
  const authorization = await authorize('image.generate');
  if (authorization.response) return authorization.response;
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Invalid image request' }, { status: 400 });
  }

  let upstream: Response;
  let attempt = 0;
  const maxAttempts = 3;

  while (true) {
    attempt += 1;
    try {
      upstream = await fetch('https://openrouter.ai/api/v1/images', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
          'X-OpenRouter-Title': 'Reeka AI',
        },
        body: JSON.stringify({
          model: IMAGE_MODEL,
          prompt: parsed.data.prompt,
          n: 1,
          output_format: 'png',
        }),
      });
    } catch {
      return Response.json(
        { error: 'Unable to connect to OpenRouter. Check your network and try again.' },
        { status: 502 }
      );
    }

    if (!upstream.ok) {
      const rawDetails = await upstream.text().catch(() => '');
      let upstreamMessage = rawDetails;
      try { upstreamMessage = (JSON.parse(rawDetails) as { error?: { message?: string } }).error?.message ?? rawDetails; }
      catch { /* Keep the provider response text for diagnostics. */ }
      if (upstream.status === 402 || /insufficient credits|never purchased credits/i.test(upstreamMessage)) {
        return Response.json(
          {
            code: 'insufficient_credits',
            error: 'Image generation requires OpenRouter credits for the account linked to this API key.',
            creditsUrl: 'https://openrouter.ai/settings/credits',
          },
          { status: 402 }
        );
      }
      // Gemini occasionally completes normally (finish_reason: STOP) without
      // actually emitting image data, often for prompts naming a real person.
      // This is intermittent, so a retry frequently succeeds.
      const isEmptyGeneration = /no image data|finish_reason/i.test(upstreamMessage);
      console.error('OpenRouter image request failed', { status: upstream.status, attempt, isEmptyGeneration, message: upstreamMessage });
      if (isEmptyGeneration && attempt < maxAttempts) continue;
      return Response.json(
        {
          code: 'provider_error',
          error: isEmptyGeneration
            ? 'The image model declined to generate this image after several attempts. This often happens when the prompt names a real or specific person — try describing a fictional or generic character instead.'
            : upstreamMessage || `Image generation failed (${upstream.status})`,
        },
        { status: upstream.status || 502 }
      );
    }

    const body = await upstream.json().catch(() => null) as {
      data?: Array<{ b64_json?: string; media_type?: string }>;
      usage?: { cost?: number };
    } | null;

    const generated = (body?.data ?? [])
      .filter((item): item is { b64_json: string; media_type?: string } => Boolean(item.b64_json))
      .map((item) => ({ base64: item.b64_json, mimeType: item.media_type ?? 'image/png' }));

    if (!generated.length) {
      if (attempt < maxAttempts) continue;
      return Response.json(
        { error: 'The image model declined to generate this image after several attempts. Try rephrasing your description.' },
        { status: 502 }
      );
    }

    try {
      const images = generated.map((item) => {
        const stored = saveGeneratedImage(authorization.user.email, item.base64, item.mimeType);
        return `/api/generated-images?id=${encodeURIComponent(stored.id)}`;
      });
      return Response.json({ images, cost: body?.usage?.cost ?? 0, model: IMAGE_MODEL });
    } catch (error) {
      console.error('Could not persist generated image', error);
      return Response.json({ error: 'The image was generated but could not be saved on the server.' }, { status: 507 });
    }
  }
}
