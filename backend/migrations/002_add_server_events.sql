-- Append-only engagement events for the server analytics dashboard.
-- Safe to run more than once.
CREATE TABLE IF NOT EXISTS server_events (
    id          bigserial PRIMARY KEY,
    server_id   uuid NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    event_type  text NOT NULL CHECK (event_type IN (
        'view',
        'card_click',
        'ip_copy',
        'discord_click',
        'website_click',
        'youtube_click'
    )),
    -- HMAC-SHA256 of IP + user-agent. Raw IPs are never stored.
    visitor_hash text NOT NULL,
    created_at  timestamp with time zone NOT NULL DEFAULT now()
);

-- Range scans for one server / all of an owner's servers.
CREATE INDEX IF NOT EXISTS server_events_server_created_idx
    ON server_events (server_id, created_at DESC);

-- Per-type aggregation and short-window dedupe.
CREATE INDEX IF NOT EXISTS server_events_server_type_visitor_created_idx
    ON server_events (server_id, event_type, visitor_hash, created_at DESC);
