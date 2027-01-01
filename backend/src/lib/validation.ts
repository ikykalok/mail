import type { Env } from '../types';

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'support',
  'postmaster',
  'abuse',
  'security',
  'noreply',
  'no-reply',
  'mail',
  'hostmaster',
  'webmaster',
  'root',
  'system',
  'help',
  'info',
  'billing',
  'api',
  'www',
  'ftp',
  'smtp',
  'imap',
  'pop',
  'dns',
  'mailer-daemon',
  'privacy',
  'legal',
  'contact',
  'team',
  'staff',
  'official',
]);

const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/;

export function normalizeUsername(raw: string): string {
  let clean = raw.trim().toLowerCase();
  if (clean.includes('@')) {
    clean = clean.split('@')[0];
  }
  return clean;
}

export function validateUsername(raw: string): { valid: boolean; username: string; reason?: string } {
  const username = normalizeUsername(raw);
  if (username.length < 3 || username.length > 30) {
    return { valid: false, username, reason: 'Username must be 3 to 30 characters.' };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      username,
      reason: 'Use lowercase letters, numbers, dots, underscores, or hyphens (start/end with letter or number).',
    };
  }
  if (username.includes('..') || username.includes('--') || username.includes('__')) {
    return { valid: false, username, reason: 'Consecutive special characters are not allowed.' };
  }
  if (RESERVED_USERNAMES.has(username)) {
    return { valid: false, username, reason: 'This handle is reserved.' };
  }
  return { valid: true, username };
}

export function corsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get('Origin') || '';
  const allowedOrigin =
    origin === env.WEB_ORIGIN ||
    origin === 'https://itsalok.in' ||
    origin === 'https://my-mail-web.pages.dev' ||
    /^https:\/\/[a-z0-9-]+\.my-mail-web\.pages\.dev$/.test(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
      ? origin
      : env.WEB_ORIGIN || 'https://mail.itsalok.in';

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Device-Name',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function jsonResponse(
  data: unknown,
  status: number,
  request: Request,
  env: Env,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request, env),
      ...(extraHeaders ?? {}),
    },
  });
}

export function errorResponse(
  message: string,
  status: number,
  request: Request,
  env: Env,
  code?: string,
): Response {
  return jsonResponse({ error: message, ...(code ? { code } : {}) }, status, request, env);
}
