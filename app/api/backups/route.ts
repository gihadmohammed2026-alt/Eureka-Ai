import { authorize } from '@/lib/auth/authorize';
import { recordAuditEvent } from '@/lib/auth/audit';
import { createBackupPayload, saveServerBackup } from '@/lib/auth/system';

export const runtime = 'nodejs';

export async function GET() {
  const authorization = await authorize('users.delete');
  if (authorization.response) return authorization.response;
  const payload = JSON.stringify(createBackupPayload(), null, 2);
  try { recordAuditEvent(authorization.user.email, 'backup.downloaded', null, 'Downloaded a data backup'); }
  catch (error) { console.error('Could not record backup download', error); }
  return new Response(payload, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="reeka-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST() {
  const authorization = await authorize('users.delete');
  if (authorization.response) return authorization.response;
  try {
    const backup = saveServerBackup();
    try { recordAuditEvent(authorization.user.email, 'backup.created', backup.name, `bytes=${backup.bytes}`); }
    catch (error) { console.error('Could not record backup creation', error); }
    return Response.json({ backup }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Could not create backup.' }, { status: 500 });
  }
}
