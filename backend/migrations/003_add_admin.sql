-- Admin dashboard: roles, moderation fields, 2FA, sessions and audit log.
-- Safe to run more than once.

-- ─── Users ────────────────────────────────────────────────────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at timestamp with time zone;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_reason text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamp with time zone;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT users_role_check
            CHECK (role IN ('user', 'admin'));
    END IF;
END $$;

-- ─── Servers ──────────────────────────────────────────────────────────────────
-- Soft delete keeps votes, analytics and the owner's history intact.
ALTER TABLE servers ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS admin_note text;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS last_synced_at timestamp with time zone;

CREATE INDEX IF NOT EXISTS servers_user_id_idx ON servers (user_id);
CREATE INDEX IF NOT EXISTS servers_deleted_at_idx ON servers (deleted_at);
CREATE INDEX IF NOT EXISTS server_votes_created_at_idx ON server_votes (created_at DESC);
CREATE INDEX IF NOT EXISTS server_events_created_at_idx ON server_events (created_at DESC);

-- ─── Admin 2FA ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_totp (
    user_id          uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret_enc       text NOT NULL,
    enabled_at       timestamp with time zone,
    last_used_step   bigint,
    failed_attempts  integer NOT NULL DEFAULT 0,
    locked_until     timestamp with time zone,
    recovery_codes   jsonb NOT NULL DEFAULT '[]'::jsonb,
    updated_at       timestamp with time zone NOT NULL DEFAULT now()
);

-- ─── Admin sessions (short-lived, DB-backed so they can be revoked) ──────────
CREATE TABLE IF NOT EXISTS admin_sessions (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash    text NOT NULL UNIQUE,
    created_at    timestamp with time zone NOT NULL DEFAULT now(),
    expires_at    timestamp with time zone NOT NULL,
    last_used_at  timestamp with time zone NOT NULL DEFAULT now(),
    ip_hash       text,
    user_agent    text,
    revoked_at    timestamp with time zone
);

CREATE INDEX IF NOT EXISTS admin_sessions_user_id_idx ON admin_sessions (user_id);
CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx ON admin_sessions (expires_at);

-- ─── Audit log (append-only through the API) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_audit_log (
    id             bigserial PRIMARY KEY,
    admin_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
    action         text NOT NULL,
    target_type    text,
    target_id      text,
    before         jsonb,
    after          jsonb,
    ip_hash        text,
    user_agent     text,
    created_at     timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_log_created_at_idx ON admin_audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_log_admin_user_id_idx ON admin_audit_log (admin_user_id);

-- ─── First admin ──────────────────────────────────────────────────────────────
-- No account is promoted automatically. After signing up and verifying your
-- email, promote the first admin manually:
--   UPDATE users SET role = 'admin'
--   WHERE lower(email) = lower('you@example.com') AND email_verified = true;
