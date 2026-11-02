-- Adds Discord OAuth support to the users table.
-- Safe to run more than once.
ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_id character varying;

-- A Discord account can only be linked to one Connect MC user.
CREATE UNIQUE INDEX IF NOT EXISTS users_discord_id_key
    ON users (discord_id)
    WHERE discord_id IS NOT NULL;
