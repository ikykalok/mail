export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  EMAIL_DOMAIN: string;
  WEB_ORIGIN: string;
  INACTIVITY_TTL_SECONDS?: string;
  OTP_TTL_SECONDS?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TOKEN_ENCRYPTION_KEY?: string;
}

export interface UserRow {
  id: string;
  full_name: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: number;
  last_active_at: number;
  total_received: number;
  trackers_blocked: number;
}

export interface GmailAccountRow {
  id: string;
  owner_user_id: string | null;
  google_sub: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  encrypted_access_token: string;
  encrypted_refresh_token: string;
  token_expires_at: number;
  history_id: string | null;
  created_at: number;
  updated_at: number;
}

export interface EmailRow {
  id: string;
  user_id: string;
  from_name: string;
  from_address: string;
  to_address: string;
  to_addresses: string | null;
  cc_addresses: string | null;
  bcc_addresses: string | null;
  subject: string;
  snippet: string;
  text_body: string;
  html_body: string | null;
  otp_code: string | null;
  verification_url: string | null;
  otp_expires_at: number | null;
  trackers_blocked: number;
  has_external_images: number;
  is_read: number;
  is_starred: number;
  folder: string;
  is_important: number;
  ai_summary: string | null;
  has_attachments: number;
  in_reply_to: string | null;
  thread_id: string | null;
  sender_verified: number;
  received_at: number;
}

export interface AttachmentMetaRow {
  id: string;
  email_id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
}

export interface AttachmentFullRow extends AttachmentMetaRow {
  user_id: string;
  content_base64: string;
  created_at: number;
}

export interface FolderRow {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  sort_order: number;
  created_at: number;
}

export interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  is_completed: number;
  priority: string;
  linked_email_id: string | null;
  created_at: number;
}

export interface CalendarEventRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  start_at: number;
  end_at: number;
  location: string | null;
  color: string;
  linked_email_id: string | null;
  created_at: number;
}

export interface OtpRow {
  id: string;
  email_id: string;
  user_id: string;
  code: string;
  verification_url: string | null;
  sender_name: string;
  sender_address: string;
  subject: string;
  created_at: number;
  expires_at: number;
}
