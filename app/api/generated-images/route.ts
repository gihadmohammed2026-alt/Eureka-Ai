import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { getGeneratedImage } from '@/lib/auth/generated-images';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const authorization = await authorize('files.upload');
  if (authorization.response) return authorization.response;
  const parsed = z.string().uuid().safeParse(new URL(request.url).searchParams.get('id'));
  if (!parsed.success) return Response.json({ error: 'Invalid image ID.' }, { status: 400 });
  const image = getGeneratedImage(authorization.user.email, parsed.data);
  if (!image) return Response.json({ error: 'Image not found.' }, { status: 404 });
  return new Response(image.data, {
    headers: {
      'Content-Type': image.mimeType,
      'Content-Length': String(image.bytes),
      'Content-Disposition': `inline; filename="reeka-image-${image.id}.${image.extension}"`,
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
