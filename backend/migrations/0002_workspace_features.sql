-- Phase 3 Workspace Migration: Folders, Attachments, Tasks, Calendar & AI fields
PRAGMA foreign_keys = ON;

ALTER TABLE emails ADD COLUMN folder TEXT NOT NULL DEFAULT 'inbox';
ALTER TABLE emails ADD COLUMN to_addresses TEXT;
ALTER TABLE emails ADD COLUMN cc_addresses TEXT;
ALTER TABLE emails ADD COLUMN bcc_addresses TEXT;
ALTER TABLE emails ADD COLUMN is_important INTEGER NOT NULL DEFAULT 0;
ALTER TABLE emails ADD COLUMN ai_summary TEXT;
ALTER TABLE emails ADD COLUMN has_attachments INTEGER NOT NULL DEFAULT 0;
ALTER TABLE emails ADD COLUMN in_reply_to TEXT;
ALTER TABLE emails ADD COLUMN thread_id TEXT;
ALTER TABLE emails ADD COLUMN sender_verified INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_emails_user_folder ON emails(user_id, folder, received_at DESC);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  email_id TEXT NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content_base64 TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'folder',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  due_date TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'normal',
  linked_email_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  location TEXT,
  color TEXT NOT NULL DEFAULT '#ECE6FF',
  linked_email_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attachments_email ON attachments(email_id);
CREATE INDEX IF NOT EXISTS idx_attachments_user ON attachments(user_id);
CREATE INDEX IF NOT EXISTS idx_folders_user ON folders(user_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, is_completed, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calendar_user ON calendar_events(user_id, start_at ASC);
