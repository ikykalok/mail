-- Permanent mailboxes & Unlimited Gmail OAuth 2.0 accounts
CREATE TABLE IF NOT EXISTS gmail_accounts (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  google_sub TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL,
  token_expires_at INTEGER NOT NULL,
  history_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gmail_accounts_email ON gmail_accounts(email);
CREATE INDEX IF NOT EXISTS idx_gmail_accounts_owner ON gmail_accounts(owner_user_id);

CREATE TABLE IF NOT EXISTS gmail_oauth_codes (
  code TEXT PRIMARY KEY,
  gmail_account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gmail_otps (
  id TEXT PRIMARY KEY,
  gmail_account_id TEXT NOT NULL,
  email_id TEXT NOT NULL,
  code TEXT NOT NULL,
  verification_url TEXT,
  sender_name TEXT NOT NULL,
  sender_address TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (gmail_account_id) REFERENCES gmail_accounts(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gmail_otps_unique ON gmail_otps(gmail_account_id, email_id, code);
CREATE INDEX IF NOT EXISTS idx_gmail_otps_created ON gmail_otps(gmail_account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gmail_tasks (
  id TEXT PRIMARY KEY,
  gmail_account_id TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  due_date TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'normal',
  linked_email_id TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (gmail_account_id) REFERENCES gmail_accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gmail_calendar_events (
  id TEXT PRIMARY KEY,
  gmail_account_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  location TEXT,
  color TEXT NOT NULL DEFAULT 'blue',
  linked_email_id TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (gmail_account_id) REFERENCES gmail_accounts(id) ON DELETE CASCADE
);

-- High-speed query indexes
CREATE INDEX IF NOT EXISTS idx_emails_user_folder_received ON emails(user_id, folder, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_emails_user_unread ON emails(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_attachments_email_id ON attachments(email_id);
CREATE INDEX IF NOT EXISTS idx_otps_user_created ON otps(user_id, created_at DESC);
