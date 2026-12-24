import { POST as analyze } from '../analyze/route';
import { premium, settings, status } from '@/lib/premium.mjs';

export const dynamic = 'force-dynamic';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const LOCAL_IP = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/;
const fail = (error: string, code: number) => Response.json({ error }, { status: code });

// Panggilan ini memakai saldo pemilik key, jadi hanya untuk komputer ini.
function local(request: Request) {
  const ip = request.headers.get('x-forwarded-for');
  return (
    LOCAL.test(request.headers.get('host') ?? '') &&
    (!ip || ip.split(',').every((v) => LOCAL_IP.test(v.trim())))
  );
}

export async function GET(request: Request) {
  if (!local(request))
    return Response.json({
      enabled: false,
      hidden: true,
      reason: 'Analisis DeepSeek hanya aktif saat dibuka lewat localhost.',
      limit: 0,
      used: 0,
    });
  return Response.json(await status());
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!local(request) || origin !== 'http://' + request.headers.get('host'))
    return fail('Analisis DeepSeek hanya aktif saat dibuka lewat localhost.', 403);
  const config = settings();
  if (!config.enabled) return fail(config.reason!, 409);
  // Angka dihitung ulang di server. Isi dari browser hanya ID laga.
  const response = await analyze(request);
  if (!response.ok) return response;
  const data = await response.json();
  try {
    const result = await premium(data);
    return Response.json({ ...data, premium: { ...result, ...(await status()) } });
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Analisis DeepSeek gagal.', 502);
  }
}
