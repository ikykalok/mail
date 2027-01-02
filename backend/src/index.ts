import type { Env } from './types';
import { corsHeaders, errorResponse, jsonResponse } from './lib/validation';
import { handleAuthRoutes } from './routes/auth';
import { handleGmailRoutes } from './routes/gmail';
import { handleInboxRoutes } from './routes/inbox';
import { handleOtpRoutes } from './routes/otps';
import { handlePushRoutes } from './routes/push';
import { handleComposeRoutes } from './routes/compose';
import { handleAiRoutes } from './routes/ai';
import { handleWorkspaceRoutes } from './routes/workspace';
import { handleIncomingEmail } from './emailHandler';
import { runScheduledCleanup } from './cronCleanup';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request, env),
      });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method.toUpperCase() === 'GET' && (path === '/api/v1/health' || path === '/health')) {
      try {
        const row = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
        return jsonResponse(
          {
            ok: row?.ok === 1,
            d1: 'connected',
            service: 'my-mail-api',
            domain: env.EMAIL_DOMAIN,
            version: '1.0.1',
            retentionPolicy: 'permanent',
            resendConfigured: Boolean(env.RESEND_API_KEY),
            googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
            timestamp: Math.floor(Date.now() / 1000),
          },
          200,
          request,
          env,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'D1 error';
        return jsonResponse(
          {
            ok: false,
            d1: 'error',
            error: msg,
            service: 'my-mail-api',
          },
          500,
          request,
          env,
        );
      }
    }

    try {
      const authResp = await handleAuthRoutes(request, env, path);
      if (authResp) return authResp;

      const gmailResp = await handleGmailRoutes(request, env, path);
      if (gmailResp) return gmailResp;

      const composeResp = await handleComposeRoutes(request, env, path);
      if (composeResp) return composeResp;

      const inboxResp = await handleInboxRoutes(request, env, path);
      if (inboxResp) return inboxResp;

      const otpResp = await handleOtpRoutes(request, env, path);
      if (otpResp) return otpResp;

      const pushResp = await handlePushRoutes(request, env, path);
      if (pushResp) return pushResp;

      const aiResp = await handleAiRoutes(request, env, path);
      if (aiResp) return aiResp;

      const wsResp = await handleWorkspaceRoutes(request, env, path);
      if (wsResp) return wsResp;

      return errorResponse('Route not found.', 404, request, env);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal server error';
      console.error(JSON.stringify({ event: 'api_error', path, error: msg }));
      return errorResponse('Internal server error.', 500, request, env);
    }
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    await handleIncomingEmail(message, env);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduledCleanup(env));
  },
} satisfies ExportedHandler<Env>;
