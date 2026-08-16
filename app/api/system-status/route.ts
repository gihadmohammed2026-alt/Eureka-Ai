import { authorize } from '@/lib/auth/authorize';
import { canWriteDataDirectory, getDataFileStatus, listServerBackups } from '@/lib/auth/system';

export const runtime = 'nodejs';

export async function GET() {
  const authorization = await authorize('providers.manage');
  if (authorization.response) return authorization.response;
  const files = getDataFileStatus();
  const writable = canWriteDataDirectory();
  return Response.json({
    status: writable && files.every((file) => !file.exists || file.records !== null) ? 'healthy' : 'degraded',
    storage: { writable, files },
    backups: listServerBackups(),
    timestamp: new Date().toISOString(),
  });
}
