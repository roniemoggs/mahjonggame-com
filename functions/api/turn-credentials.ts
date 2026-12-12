/**
 * Cloudflare Pages Function: Short-lived WebRTC ICE/TURN Credentials
 *
 * Calls Cloudflare Realtime TURN (`rtc.live.cloudflare.com`) when
 * `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` are bound in the Pages environment.
 * Falls back cleanly to public STUN servers when TURN secrets are not set.
 */

export interface TurnEnv {
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
  CLOUDFLARE_TURN_KEY_ID?: string;
  CLOUDFLARE_TURN_API_TOKEN?: string;
}

const DEFAULT_STUN_SERVERS = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function generateTurnIceServers(
  env?: TurnEnv,
  fetchImpl: typeof fetch = fetch
): Promise<{ iceServers: any[]; provider: 'cloudflare-turn' | 'stun-fallback' }> {
  const keyId = env?.TURN_KEY_ID || env?.CLOUDFLARE_TURN_KEY_ID;
  const apiToken = env?.TURN_KEY_API_TOKEN || env?.CLOUDFLARE_TURN_API_TOKEN;

  if (!keyId || !apiToken) {
    return { iceServers: DEFAULT_STUN_SERVERS, provider: 'stun-fallback' };
  }

  try {
    const endpoint = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`;
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: 86400 }),
    });

    if (!res.ok) {
      console.warn(`[turn-credentials] Cloudflare TURN API returned ${res.status}, using STUN fallback.`);
      return { iceServers: DEFAULT_STUN_SERVERS, provider: 'stun-fallback' };
    }

    const data = (await res.json()) as { iceServers?: any[] };
    if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
      return { iceServers: data.iceServers, provider: 'cloudflare-turn' };
    }
  } catch (err) {
    console.warn('[turn-credentials] Failed to fetch Cloudflare TURN credentials, using STUN fallback:', err);
  }

  return { iceServers: DEFAULT_STUN_SERVERS, provider: 'stun-fallback' };
}

export async function onRequestPost(context: { env?: TurnEnv }): Promise<Response> {
  const result = await generateTurnIceServers(context.env);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: CORS_HEADERS,
  });
}

export async function onRequestGet(context: { env?: TurnEnv }): Promise<Response> {
  const result = await generateTurnIceServers(context.env);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: CORS_HEADERS,
  });
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
