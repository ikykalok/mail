import type { CalendarEventRow, Env, FolderRow, TaskRow } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';
import { seedDefaultFolders } from '../lib/activity';

const FREE_STORAGE_LIMIT_BYTES = 52_428_800; // 50 MB

export async function handleWorkspaceRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // --- FOLDERS ---
  if (path === '/api/v1/folders') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    if (method === 'GET') {
      let rows = await env.DB.prepare(
        'SELECT * FROM folders WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC',
      )
        .bind(auth.user.id)
        .all<FolderRow>();

      if (!rows.results || rows.results.length === 0) {
        await seedDefaultFolders(env.DB, auth.user.id, Math.floor(Date.now() / 1000));
        rows = await env.DB.prepare(
          'SELECT * FROM folders WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC',
        )
          .bind(auth.user.id)
          .all<FolderRow>();
      }

      const countsRes = await env.DB.prepare(
        'SELECT folder, COUNT(*) AS cnt FROM emails WHERE user_id = ? GROUP BY folder',
      )
        .bind(auth.user.id)
        .all<{ folder: string; cnt: number }>();

      const countMap = new Map<string, number>();
      for (const c of countsRes.results || []) {
        countMap.set(c.folder, c.cnt);
      }

      return jsonResponse(
        {
          folders: (rows.results || []).map((f) => ({
            id: f.id,
            name: f.name,
            icon: f.icon,
            sortOrder: f.sort_order,
            count: countMap.get(f.id) || countMap.get(f.name.toLowerCase()) || 0,
          })),
        },
        200,
        request,
        env,
      );
    }

    if (method === 'POST') {
      let body: { name?: string; icon?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }
      const name = (body.name || '').trim().slice(0, 32);
      if (!name) return errorResponse('Folder name is required.', 400, request, env);
      const icon = (body.icon || 'folder').trim().slice(0, 24);
      const id = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);

      await env.DB.prepare(
        'INSERT INTO folders (id, user_id, name, icon, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(id, auth.user.id, name, icon, 10, now)
        .run();

      return jsonResponse(
        { folder: { id, name, icon, sortOrder: 10, count: 0 } },
        201,
        request,
        env,
      );
    }
  }

  const folderMatch = path.match(/^\/api\/v1\/folders\/([a-zA-Z0-9-]+)$/);
  if (method === 'DELETE' && folderMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);
    await env.DB.batch([
      env.DB.prepare("UPDATE emails SET folder = 'inbox' WHERE user_id = ? AND folder = ?").bind(
        auth.user.id,
        folderMatch[1],
      ),
      env.DB.prepare('DELETE FROM folders WHERE id = ? AND user_id = ?').bind(folderMatch[1], auth.user.id),
    ]);
    return jsonResponse({ ok: true }, 200, request, env);
  }

  // --- TASKS ---
  if (path === '/api/v1/tasks') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    if (method === 'GET') {
      const rows = await env.DB.prepare(
        'SELECT * FROM tasks WHERE user_id = ? ORDER BY is_completed ASC, created_at DESC LIMIT 100',
      )
        .bind(auth.user.id)
        .all<TaskRow>();

      return jsonResponse(
        {
          tasks: (rows.results || []).map((t) => ({
            id: t.id,
            title: t.title,
            notes: t.notes,
            dueDate: t.due_date,
            isCompleted: t.is_completed === 1,
            priority: t.priority,
            linkedEmailId: t.linked_email_id,
            createdAt: t.created_at,
          })),
        },
        200,
        request,
        env,
      );
    }

    if (method === 'POST') {
      let body: { title?: string; notes?: string; dueDate?: string; priority?: string; linkedEmailId?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }
      const title = (body.title || '').trim().slice(0, 180);
      if (!title) return errorResponse('Task title is required.', 400, request, env);
      const id = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);
      const priority = body.priority === 'high' ? 'high' : 'normal';

      await env.DB.prepare(
        `INSERT INTO tasks (id, user_id, title, notes, due_date, is_completed, priority, linked_email_id, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      )
        .bind(id, auth.user.id, title, body.notes?.slice(0, 500) || null, body.dueDate || null, priority, body.linkedEmailId || null, now)
        .run();

      return jsonResponse(
        {
          task: {
            id,
            title,
            notes: body.notes || null,
            dueDate: body.dueDate || null,
            isCompleted: false,
            priority,
            linkedEmailId: body.linkedEmailId || null,
            createdAt: now,
          },
        },
        201,
        request,
        env,
      );
    }
  }

  const taskMatch = path.match(/^\/api\/v1\/tasks\/([a-zA-Z0-9-]+)$/);
  if (taskMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);
    const id = taskMatch[1];

    if (method === 'PATCH') {
      let body: { isCompleted?: boolean; title?: string; priority?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }
      const existing = await env.DB.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
        .bind(id, auth.user.id)
        .first<TaskRow>();
      if (!existing) return errorResponse('Task not found.', 404, request, env);

      const nextCompleted = typeof body.isCompleted === 'boolean' ? (body.isCompleted ? 1 : 0) : existing.is_completed;
      const nextTitle = body.title?.trim().slice(0, 180) || existing.title;
      const nextPriority = body.priority === 'high' || body.priority === 'normal' ? body.priority : existing.priority;

      await env.DB.prepare('UPDATE tasks SET is_completed = ?, title = ?, priority = ? WHERE id = ? AND user_id = ?')
        .bind(nextCompleted, nextTitle, nextPriority, id, auth.user.id)
        .run();

      return jsonResponse(
        {
          task: {
            id,
            title: nextTitle,
            notes: existing.notes,
            dueDate: existing.due_date,
            isCompleted: nextCompleted === 1,
            priority: nextPriority,
            linkedEmailId: existing.linked_email_id,
            createdAt: existing.created_at,
          },
        },
        200,
        request,
        env,
      );
    }

    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').bind(id, auth.user.id).run();
      return jsonResponse({ ok: true, id }, 200, request, env);
    }
  }

  // --- CALENDAR ---
  if (path === '/api/v1/calendar') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    if (method === 'GET') {
      const rows = await env.DB.prepare(
        'SELECT * FROM calendar_events WHERE user_id = ? ORDER BY start_at ASC LIMIT 150',
      )
        .bind(auth.user.id)
        .all<CalendarEventRow>();

      return jsonResponse(
        {
          events: (rows.results || []).map((e) => ({
            id: e.id,
            title: e.title,
            description: e.description,
            startAt: e.start_at,
            endAt: e.end_at,
            location: e.location,
            color: e.color,
            linkedEmailId: e.linked_email_id,
            createdAt: e.created_at,
          })),
        },
        200,
        request,
        env,
      );
    }

    if (method === 'POST') {
      let body: {
        title?: string;
        description?: string;
        startAt?: number;
        endAt?: number;
        location?: string;
        color?: string;
        linkedEmailId?: string;
      };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }
      const title = (body.title || '').trim().slice(0, 160);
      if (!title) return errorResponse('Event title is required.', 400, request, env);

      const now = Math.floor(Date.now() / 1000);
      const startAt = Number(body.startAt || now + 3600);
      const endAt = Number(body.endAt || startAt + 3600);
      const id = crypto.randomUUID();
      const color = body.color || '#DBEAFE';

      await env.DB.prepare(
        `INSERT INTO calendar_events (id, user_id, title, description, start_at, end_at, location, color, linked_email_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(id, auth.user.id, title, body.description?.slice(0, 500) || null, startAt, endAt, body.location?.slice(0, 160) || null, color, body.linkedEmailId || null, now)
        .run();

      return jsonResponse(
        {
          event: {
            id,
            title,
            description: body.description || null,
            startAt,
            endAt,
            location: body.location || null,
            color,
            linkedEmailId: body.linkedEmailId || null,
            createdAt: now,
          },
        },
        201,
        request,
        env,
      );
    }
  }

  const calMatch = path.match(/^\/api\/v1\/calendar\/([a-zA-Z0-9-]+)$/);
  if (calMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);
    const id = calMatch[1];

    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM calendar_events WHERE id = ? AND user_id = ?').bind(id, auth.user.id).run();
      return jsonResponse({ ok: true, id }, 200, request, env);
    }
  }

  // --- STORAGE ---
  if (method === 'GET' && path === '/api/v1/storage') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    const [emailBytesRow, attBytesRow] = await Promise.all([
      env.DB.prepare(
        'SELECT COALESCE(SUM(LENGTH(text_body) + LENGTH(COALESCE(html_body, ""))), 0) AS bytes FROM emails WHERE user_id = ?',
      )
        .bind(auth.user.id)
        .first<{ bytes: number }>(),
      env.DB.prepare('SELECT COALESCE(SUM(size_bytes), 0) AS bytes FROM attachments WHERE user_id = ?')
        .bind(auth.user.id)
        .first<{ bytes: number }>(),
    ]);

    const usedBytes = (emailBytesRow?.bytes ?? 0) + (attBytesRow?.bytes ?? 0);
    return jsonResponse(
      {
        usedBytes,
        limitBytes: FREE_STORAGE_LIMIT_BYTES,
        plan: 'free',
      },
      200,
      request,
      env,
    );
  }

  return null;
}
