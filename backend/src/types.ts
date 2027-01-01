export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  EMAIL_DOMAIN: string;
  WEB_ORIGIN: string;
  INACTIVITY_TTL_SECONDS: string;
  OTP_TTL_SECONDS: string;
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

export interface EmailRow {
  id: string;
  user_id: string;
  from_name: string;
  from_address: string;
  to_address: string;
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
  received_at: number;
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

export interface AuthContext {
  user: UserRow;
  sessionId: string;
}
