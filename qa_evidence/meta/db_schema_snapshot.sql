SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;
CREATE SCHEMA stripe;
ALTER SCHEMA stripe OWNER TO postgres;
CREATE TYPE stripe.invoice_status AS ENUM (
    'draft',
    'open',
    'paid',
    'uncollectible',
    'void',
    'deleted'
);
ALTER TYPE stripe.invoice_status OWNER TO postgres;
CREATE TYPE stripe.pricing_tiers AS ENUM (
    'graduated',
    'volume'
);
ALTER TYPE stripe.pricing_tiers OWNER TO postgres;
CREATE TYPE stripe.pricing_type AS ENUM (
    'one_time',
    'recurring'
);
ALTER TYPE stripe.pricing_type OWNER TO postgres;
CREATE TYPE stripe.subscription_schedule_status AS ENUM (
    'not_started',
    'active',
    'completed',
    'released',
    'canceled'
);
ALTER TYPE stripe.subscription_schedule_status OWNER TO postgres;
CREATE TYPE stripe.subscription_status AS ENUM (
    'trialing',
    'active',
    'canceled',
    'incomplete',
    'incomplete_expired',
    'past_due',
    'unpaid',
    'paused'
);
ALTER TYPE stripe.subscription_status OWNER TO postgres;
CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  new._updated_at = now();
  return NEW;
end;
$$;
ALTER FUNCTION public.set_updated_at() OWNER TO postgres;
CREATE FUNCTION public.set_updated_at_metadata() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  new.updated_at = now();
  return NEW;
end;
$$;
ALTER FUNCTION public.set_updated_at_metadata() OWNER TO postgres;
CREATE FUNCTION public.vv_invariant_check() RETURNS TABLE(check_name text, severity text, failure_count bigint, details text)
    LANGUAGE plpgsql
    AS $$
BEGIN
  -- 1. Inventory: qty < 0
  RETURN QUERY
  SELECT 'inventory_negative_qty'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg('user_id=' || user_id || ' sku_id=' || sku_id || ' qty=' || qty, '; ')::TEXT
  FROM user_inventory WHERE qty < 0;
  -- 2. Inventory: locked_qty < 0
  RETURN QUERY
  SELECT 'inventory_negative_locked_qty'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg('user_id=' || user_id || ' sku_id=' || sku_id || ' locked_qty=' || locked_qty, '; ')::TEXT
  FROM user_inventory WHERE locked_qty < 0;
  -- 3. Inventory: locked_qty > qty
  RETURN QUERY
  SELECT 'inventory_locked_exceeds_qty'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg('user_id=' || user_id || ' sku_id=' || sku_id || ' qty=' || qty || ' locked=' || locked_qty, '; ')::TEXT
  FROM user_inventory WHERE locked_qty > qty;
  -- 4. Duplicate venue_entities for same place_id
  RETURN QUERY
  SELECT 'venue_entities_duplicate_place_id'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg(place_id, '; ')::TEXT
  FROM (
    SELECT place_id FROM venue_entities WHERE place_id IS NOT NULL GROUP BY place_id HAVING COUNT(*) > 1
  ) dupes;
  -- 5. Duplicate venue_entities for same venue_id
  RETURN QUERY
  SELECT 'venue_entities_duplicate_venue_id'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg(venue_id::TEXT, '; ')::TEXT
  FROM (
    SELECT venue_id FROM venue_entities WHERE venue_id IS NOT NULL GROUP BY venue_id HAVING COUNT(*) > 1
  ) dupes;
  -- 6. Duplicate user_inventory rows (same user_id + sku_id)
  RETURN QUERY
  SELECT 'inventory_duplicate_user_sku'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg('user_id=' || user_id || ' sku_id=' || sku_id, '; ')::TEXT
  FROM (
    SELECT user_id, sku_id FROM user_inventory GROUP BY user_id, sku_id HAVING COUNT(*) > 1
  ) dupes;
  -- 7. Exchanges in completed state with mismatched ledger entries
  RETURN QUERY
  SELECT 'exchange_completed_no_ledger'::TEXT, 'WARNING'::TEXT, COUNT(*)::BIGINT,
    string_agg('exchange_id=' || e.id, '; ')::TEXT
  FROM exchanges e
  LEFT JOIN user_inventory_ledger l ON l.ref_id = e.id::TEXT AND l.ref_type = 'exchange'
  WHERE e.status = 'completed' AND l.id IS NULL;
  -- 8. Wallet balance < 0
  RETURN QUERY
  SELECT 'wallet_negative_balance'::TEXT, 'CRITICAL'::TEXT, COUNT(*)::BIGINT,
    string_agg('user_id=' || user_id || ' balance=' || balance, '; ')::TEXT
  FROM wallets WHERE balance < 0;
  -- 9. Duplicate follows (existing follows table)
  RETURN QUERY
  SELECT 'follows_duplicate_pair'::TEXT, 'WARNING'::TEXT, COUNT(*)::BIGINT,
    string_agg('follower=' || follower_id || ' following=' || following_id, '; ')::TEXT
  FROM (
    SELECT follower_id, following_id FROM follows GROUP BY follower_id, following_id HAVING COUNT(*) > 1
  ) dupes;
  -- 10. Duplicate venue_follows
  RETURN QUERY
  SELECT 'venue_follows_duplicate'::TEXT, 'WARNING'::TEXT, COUNT(*)::BIGINT,
    string_agg(follower_type || ':' || follower_id || '->' || followee_type || ':' || followee_id, '; ')::TEXT
  FROM (
    SELECT follower_type, follower_id, followee_type, followee_id
    FROM venue_follows
    GROUP BY follower_type, follower_id, followee_type, followee_id HAVING COUNT(*) > 1
  ) dupes;
  RETURN;
END;
$$;
ALTER FUNCTION public.vv_invariant_check() OWNER TO postgres;
SET default_tablespace = '';
SET default_table_access_method = heap;
CREATE TABLE public.admin_audit_log (
    id integer NOT NULL,
    actor_admin_id integer NOT NULL,
    actor_role text NOT NULL,
    action_type text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    metadata_json text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.admin_audit_log OWNER TO postgres;
CREATE SEQUENCE public.admin_audit_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.admin_audit_log_id_seq OWNER TO postgres;
ALTER SEQUENCE public.admin_audit_log_id_seq OWNED BY public.admin_audit_log.id;
CREATE TABLE public.admin_audit_log_v2 (
    id integer NOT NULL,
    actor_user_id integer NOT NULL,
    actor_role text NOT NULL,
    action text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    reason text NOT NULL,
    metadata text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.admin_audit_log_v2 OWNER TO postgres;
CREATE SEQUENCE public.admin_audit_log_v2_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.admin_audit_log_v2_id_seq OWNER TO postgres;
ALTER SEQUENCE public.admin_audit_log_v2_id_seq OWNED BY public.admin_audit_log_v2.id;
CREATE TABLE public.admin_settings (
    id integer NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    updated_at timestamp without time zone DEFAULT now(),
    updated_by integer
);
ALTER TABLE public.admin_settings OWNER TO postgres;
CREATE SEQUENCE public.admin_settings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.admin_settings_id_seq OWNER TO postgres;
ALTER SEQUENCE public.admin_settings_id_seq OWNED BY public.admin_settings.id;
CREATE TABLE public.analytics_events (
    id integer NOT NULL,
    user_id integer,
    session_id text,
    event_name text NOT NULL,
    properties text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.analytics_events OWNER TO postgres;
CREATE SEQUENCE public.analytics_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.analytics_events_id_seq OWNER TO postgres;
ALTER SEQUENCE public.analytics_events_id_seq OWNED BY public.analytics_events.id;
CREATE TABLE public.announcements (
    id integer NOT NULL,
    venue_id integer,
    user_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.announcements OWNER TO postgres;
CREATE SEQUENCE public.announcements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.announcements_id_seq OWNER TO postgres;
ALTER SEQUENCE public.announcements_id_seq OWNED BY public.announcements.id;
CREATE TABLE public.appeals (
    id integer NOT NULL,
    user_id integer NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    message text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    reviewed_by integer,
    reviewed_at timestamp without time zone
);
ALTER TABLE public.appeals OWNER TO postgres;
CREATE SEQUENCE public.appeals_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.appeals_id_seq OWNER TO postgres;
ALTER SEQUENCE public.appeals_id_seq OWNED BY public.appeals.id;
CREATE TABLE public.badge_catalog (
    id integer NOT NULL,
    slug text NOT NULL,
    display_name text NOT NULL,
    short_name text NOT NULL,
    vendor text,
    category text DEFAULT 'professional'::text NOT NULL,
    icon_key text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.badge_catalog OWNER TO postgres;
CREATE SEQUENCE public.badge_catalog_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.badge_catalog_id_seq OWNER TO postgres;
ALTER SEQUENCE public.badge_catalog_id_seq OWNED BY public.badge_catalog.id;
CREATE TABLE public.beacon_likes (
    id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    mode text NOT NULL,
    action text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.beacon_likes OWNER TO postgres;
CREATE SEQUENCE public.beacon_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.beacon_likes_id_seq OWNER TO postgres;
ALTER SEQUENCE public.beacon_likes_id_seq OWNED BY public.beacon_likes.id;
CREATE TABLE public.blocked_users (
    id integer NOT NULL,
    blocker_id integer NOT NULL,
    blocked_user_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.blocked_users OWNER TO postgres;
CREATE SEQUENCE public.blocked_users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.blocked_users_id_seq OWNER TO postgres;
ALTER SEQUENCE public.blocked_users_id_seq OWNED BY public.blocked_users.id;
CREATE TABLE public.check_ins (
    id integer NOT NULL,
    display_name text NOT NULL,
    status text NOT NULL,
    tag text,
    venue_id integer NOT NULL,
    boosted boolean DEFAULT false,
    boost_expiry timestamp without time zone,
    session_id text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    mode text DEFAULT 'chill'::text
);
ALTER TABLE public.check_ins OWNER TO postgres;
CREATE SEQUENCE public.check_ins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.check_ins_id_seq OWNER TO postgres;
ALTER SEQUENCE public.check_ins_id_seq OWNED BY public.check_ins.id;
CREATE TABLE public.chip_catalog (
    id integer NOT NULL,
    category text NOT NULL,
    value text NOT NULL,
    locale text DEFAULT 'en'::text,
    is_default boolean DEFAULT true
);
ALTER TABLE public.chip_catalog OWNER TO postgres;
CREATE SEQUENCE public.chip_catalog_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.chip_catalog_id_seq OWNER TO postgres;
ALTER SEQUENCE public.chip_catalog_id_seq OWNED BY public.chip_catalog.id;
CREATE TABLE public.cron_job_state (
    job_key text NOT NULL,
    is_paused boolean DEFAULT false,
    last_success_at timestamp without time zone,
    last_failure_at timestamp without time zone,
    failure_count integer DEFAULT 0,
    last_cursor jsonb DEFAULT '{}'::jsonb,
    last_meta jsonb DEFAULT '{}'::jsonb,
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.cron_job_state OWNER TO postgres;
CREATE TABLE public.cron_runs (
    id integer NOT NULL,
    job_key text NOT NULL,
    run_source text NOT NULL,
    status text NOT NULL,
    started_at timestamp without time zone DEFAULT now() NOT NULL,
    finished_at timestamp without time zone,
    duration_ms integer,
    locked boolean DEFAULT false,
    batch_count integer DEFAULT 0,
    rows_affected integer DEFAULT 0,
    meta jsonb DEFAULT '{}'::jsonb,
    error text
);
ALTER TABLE public.cron_runs OWNER TO postgres;
CREATE SEQUENCE public.cron_runs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.cron_runs_id_seq OWNER TO postgres;
ALTER SEQUENCE public.cron_runs_id_seq OWNED BY public.cron_runs.id;
CREATE TABLE public.data_anomalies (
    id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    severity text NOT NULL,
    type text NOT NULL,
    entity_type text NOT NULL,
    entity_id integer,
    details jsonb DEFAULT '{}'::jsonb,
    resolved_at timestamp without time zone
);
ALTER TABLE public.data_anomalies OWNER TO postgres;
CREATE SEQUENCE public.data_anomalies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.data_anomalies_id_seq OWNER TO postgres;
ALTER SEQUENCE public.data_anomalies_id_seq OWNED BY public.data_anomalies.id;
CREATE TABLE public.direct_messages (
    id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    read boolean DEFAULT false,
    reactions text
);
ALTER TABLE public.direct_messages OWNER TO postgres;
CREATE SEQUENCE public.direct_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.direct_messages_id_seq OWNER TO postgres;
ALTER SEQUENCE public.direct_messages_id_seq OWNED BY public.direct_messages.id;
CREATE TABLE public.events (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    image_url text,
    event_date timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.events OWNER TO postgres;
CREATE SEQUENCE public.events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.events_id_seq OWNER TO postgres;
ALTER SEQUENCE public.events_id_seq OWNED BY public.events.id;
CREATE TABLE public.exchange_lines (
    id integer NOT NULL,
    exchange_id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    sku_id integer NOT NULL,
    qty integer NOT NULL,
    unit_type text DEFAULT 'qty'::text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.exchange_lines OWNER TO postgres;
CREATE SEQUENCE public.exchange_lines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exchange_lines_id_seq OWNER TO postgres;
ALTER SEQUENCE public.exchange_lines_id_seq OWNED BY public.exchange_lines.id;
CREATE TABLE public.exchanges (
    id integer NOT NULL,
    kind text NOT NULL,
    sender_id integer NOT NULL,
    recipient_id integer NOT NULL,
    status text NOT NULL,
    message text,
    expires_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.exchanges OWNER TO postgres;
CREATE SEQUENCE public.exchanges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exchanges_id_seq OWNER TO postgres;
ALTER SEQUENCE public.exchanges_id_seq OWNED BY public.exchanges.id;
CREATE TABLE public.feature_flags (
    id integer NOT NULL,
    key text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    description text,
    updated_at timestamp without time zone DEFAULT now(),
    updated_by integer
);
ALTER TABLE public.feature_flags OWNER TO postgres;
CREATE SEQUENCE public.feature_flags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.feature_flags_id_seq OWNER TO postgres;
ALTER SEQUENCE public.feature_flags_id_seq OWNED BY public.feature_flags.id;
CREATE TABLE public.follows (
    id integer NOT NULL,
    follower_id integer NOT NULL,
    following_id integer NOT NULL,
    status text DEFAULT 'approved'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.follows OWNER TO postgres;
CREATE SEQUENCE public.follows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.follows_id_seq OWNER TO postgres;
ALTER SEQUENCE public.follows_id_seq OWNED BY public.follows.id;
CREATE TABLE public.gifts_catalog (
    id integer NOT NULL,
    gift_id text NOT NULL,
    label text NOT NULL,
    cost_credits integer NOT NULL,
    mode_allowlist text[],
    is_enabled boolean DEFAULT true,
    emoji text,
    is_romance boolean DEFAULT false
);
ALTER TABLE public.gifts_catalog OWNER TO postgres;
CREATE SEQUENCE public.gifts_catalog_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.gifts_catalog_id_seq OWNER TO postgres;
ALTER SEQUENCE public.gifts_catalog_id_seq OWNED BY public.gifts_catalog.id;
CREATE TABLE public.gifts_transactions (
    id integer NOT NULL,
    sender_id integer NOT NULL,
    receiver_id integer NOT NULL,
    conversation_id text,
    gift_id text NOT NULL,
    cost_credits integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.gifts_transactions OWNER TO postgres;
CREATE SEQUENCE public.gifts_transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.gifts_transactions_id_seq OWNER TO postgres;
ALTER SEQUENCE public.gifts_transactions_id_seq OWNED BY public.gifts_transactions.id;
CREATE TABLE public.guardian_consents (
    id integer NOT NULL,
    user_id integer NOT NULL,
    guardian_email text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    token_hash text NOT NULL,
    otp_hash text NOT NULL,
    requested_at timestamp without time zone DEFAULT now(),
    responded_at timestamp without time zone,
    risk_level text DEFAULT 'low'::text NOT NULL
);
ALTER TABLE public.guardian_consents OWNER TO postgres;
CREATE SEQUENCE public.guardian_consents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.guardian_consents_id_seq OWNER TO postgres;
ALTER SEQUENCE public.guardian_consents_id_seq OWNED BY public.guardian_consents.id;
CREATE TABLE public.idempotency_keys (
    id integer NOT NULL,
    key text NOT NULL,
    user_id integer NOT NULL,
    route text NOT NULL,
    request_hash text,
    response_json jsonb,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.idempotency_keys OWNER TO postgres;
CREATE SEQUENCE public.idempotency_keys_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.idempotency_keys_id_seq OWNER TO postgres;
ALTER SEQUENCE public.idempotency_keys_id_seq OWNED BY public.idempotency_keys.id;
CREATE TABLE public.match_threads (
    id integer NOT NULL,
    match_id integer NOT NULL,
    user_a integer NOT NULL,
    user_b integer NOT NULL,
    mode text NOT NULL,
    last_message_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.match_threads OWNER TO postgres;
CREATE SEQUENCE public.match_threads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.match_threads_id_seq OWNER TO postgres;
ALTER SEQUENCE public.match_threads_id_seq OWNED BY public.match_threads.id;
CREATE TABLE public.matches (
    id integer NOT NULL,
    user_id_1 integer NOT NULL,
    user_id_2 integer NOT NULL,
    status text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    mode text DEFAULT 'dating'::text,
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.matches OWNER TO postgres;
CREATE SEQUENCE public.matches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.matches_id_seq OWNER TO postgres;
ALTER SEQUENCE public.matches_id_seq OWNED BY public.matches.id;
CREATE TABLE public.media_tags (
    id integer NOT NULL,
    media_id integer NOT NULL,
    tagged_user_id integer NOT NULL,
    tagged_by_user_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.media_tags OWNER TO postgres;
CREATE SEQUENCE public.media_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.media_tags_id_seq OWNER TO postgres;
ALTER SEQUENCE public.media_tags_id_seq OWNED BY public.media_tags.id;
CREATE TABLE public.menu_items (
    id integer NOT NULL,
    menu_section_id integer NOT NULL,
    name text NOT NULL,
    description text,
    price_cents integer NOT NULL,
    currency text DEFAULT 'EUR'::text,
    tags jsonb,
    image_url text,
    is_available boolean DEFAULT true,
    sort_order integer DEFAULT 0
);
ALTER TABLE public.menu_items OWNER TO postgres;
CREATE SEQUENCE public.menu_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.menu_items_id_seq OWNER TO postgres;
ALTER SEQUENCE public.menu_items_id_seq OWNED BY public.menu_items.id;
CREATE TABLE public.menu_sections (
    id integer NOT NULL,
    menu_version_id integer NOT NULL,
    name text NOT NULL,
    sort_order integer DEFAULT 0
);
ALTER TABLE public.menu_sections OWNER TO postgres;
CREATE SEQUENCE public.menu_sections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.menu_sections_id_seq OWNER TO postgres;
ALTER SEQUENCE public.menu_sections_id_seq OWNED BY public.menu_sections.id;
CREATE TABLE public.menu_versions (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    name text DEFAULT 'Main Menu'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    is_published boolean DEFAULT false,
    published_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.menu_versions OWNER TO postgres;
CREATE SEQUENCE public.menu_versions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.menu_versions_id_seq OWNER TO postgres;
ALTER SEQUENCE public.menu_versions_id_seq OWNED BY public.menu_versions.id;
CREATE TABLE public.message_reactions (
    id integer NOT NULL,
    message_id integer NOT NULL,
    user_id integer NOT NULL,
    emoji text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.message_reactions OWNER TO postgres;
CREATE SEQUENCE public.message_reactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.message_reactions_id_seq OWNER TO postgres;
ALTER SEQUENCE public.message_reactions_id_seq OWNED BY public.message_reactions.id;
CREATE TABLE public.message_requests (
    id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.message_requests OWNER TO postgres;
CREATE SEQUENCE public.message_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.message_requests_id_seq OWNER TO postgres;
ALTER SEQUENCE public.message_requests_id_seq OWNED BY public.message_requests.id;
CREATE TABLE public.messages (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    sender_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    reactions text
);
ALTER TABLE public.messages OWNER TO postgres;
CREATE SEQUENCE public.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.messages_id_seq OWNER TO postgres;
ALTER SEQUENCE public.messages_id_seq OWNED BY public.messages.id;
CREATE TABLE public.moderation_actions_v2 (
    id integer NOT NULL,
    actor_type text NOT NULL,
    actor_id integer,
    action text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    before jsonb,
    after jsonb,
    reason text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.moderation_actions_v2 OWNER TO postgres;
CREATE SEQUENCE public.moderation_actions_v2_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.moderation_actions_v2_id_seq OWNER TO postgres;
ALTER SEQUENCE public.moderation_actions_v2_id_seq OWNED BY public.moderation_actions_v2.id;
CREATE TABLE public.moderation_audit (
    id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    admin_user_id integer NOT NULL,
    moderation_item_id integer NOT NULL,
    action text NOT NULL,
    before jsonb,
    after jsonb,
    note text
);
ALTER TABLE public.moderation_audit OWNER TO postgres;
CREATE SEQUENCE public.moderation_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.moderation_audit_id_seq OWNER TO postgres;
ALTER SEQUENCE public.moderation_audit_id_seq OWNED BY public.moderation_audit.id;
CREATE TABLE public.moderation_items (
    id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone,
    source_type text NOT NULL,
    source_id text,
    uploader_user_id integer,
    venue_id integer,
    checkin_id integer,
    beacon_mode text,
    geo_lat double precision,
    geo_lng double precision,
    city text,
    country text,
    status text DEFAULT 'queued'::text NOT NULL,
    severity integer DEFAULT 0,
    reason_tags text[] DEFAULT '{}'::text[],
    report_count integer DEFAULT 0,
    is_venue_owned boolean DEFAULT false,
    is_minor_related boolean DEFAULT false,
    last_reviewed_by integer,
    last_reviewed_at timestamp without time zone,
    decision_note text
);
ALTER TABLE public.moderation_items OWNER TO postgres;
CREATE SEQUENCE public.moderation_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.moderation_items_id_seq OWNER TO postgres;
ALTER SEQUENCE public.moderation_items_id_seq OWNED BY public.moderation_items.id;
CREATE TABLE public.moderation_jobs (
    id integer NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    priority integer DEFAULT 50 NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    provider text,
    created_at timestamp without time zone DEFAULT now(),
    started_at timestamp without time zone,
    finished_at timestamp without time zone,
    error text,
    next_run_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.moderation_jobs OWNER TO postgres;
CREATE SEQUENCE public.moderation_jobs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.moderation_jobs_id_seq OWNER TO postgres;
ALTER SEQUENCE public.moderation_jobs_id_seq OWNED BY public.moderation_jobs.id;
CREATE TABLE public.notifications (
    id integer NOT NULL,
    user_id integer NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    payload text,
    read boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.notifications OWNER TO postgres;
CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.notifications_id_seq OWNER TO postgres;
ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;
CREATE TABLE public.ops_reservations (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    created_by_user_id integer,
    guest_name text NOT NULL,
    guest_user_id integer,
    party_size integer NOT NULL,
    datetime_start timestamp without time zone NOT NULL,
    datetime_end timestamp without time zone NOT NULL,
    status text DEFAULT 'requested'::text NOT NULL,
    notes text,
    contact_phone text,
    contact_email text,
    source text DEFAULT 'user'::text NOT NULL,
    table_id integer,
    assigned_by_user_id integer,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.ops_reservations OWNER TO postgres;
CREATE SEQUENCE public.ops_reservations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.ops_reservations_id_seq OWNER TO postgres;
ALTER SEQUENCE public.ops_reservations_id_seq OWNED BY public.ops_reservations.id;
CREATE TABLE public.ops_service_requests (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    user_id integer,
    table_id integer,
    type text NOT NULL,
    message text,
    status text DEFAULT 'open'::text NOT NULL,
    resolved_by_user_id integer,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.ops_service_requests OWNER TO postgres;
CREATE SEQUENCE public.ops_service_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.ops_service_requests_id_seq OWNER TO postgres;
ALTER SEQUENCE public.ops_service_requests_id_seq OWNED BY public.ops_service_requests.id;
CREATE TABLE public.ops_tables (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    label text NOT NULL,
    capacity integer NOT NULL,
    area text,
    x_coord integer,
    y_coord integer,
    status text DEFAULT 'available'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.ops_tables OWNER TO postgres;
CREATE SEQUENCE public.ops_tables_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.ops_tables_id_seq OWNER TO postgres;
ALTER SEQUENCE public.ops_tables_id_seq OWNED BY public.ops_tables.id;
CREATE TABLE public.ops_venue_events (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    start_at timestamp without time zone NOT NULL,
    end_at timestamp without time zone NOT NULL,
    recurrence_rule text,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.ops_venue_events OWNER TO postgres;
CREATE SEQUENCE public.ops_venue_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.ops_venue_events_id_seq OWNER TO postgres;
ALTER SEQUENCE public.ops_venue_events_id_seq OWNED BY public.ops_venue_events.id;
CREATE TABLE public.order_tickets (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    user_id integer,
    table_id integer,
    items text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.order_tickets OWNER TO postgres;
CREATE SEQUENCE public.order_tickets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.order_tickets_id_seq OWNER TO postgres;
ALTER SEQUENCE public.order_tickets_id_seq OWNED BY public.order_tickets.id;
CREATE TABLE public.password_reset_tokens (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    used_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.password_reset_tokens OWNER TO postgres;
CREATE SEQUENCE public.password_reset_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.password_reset_tokens_id_seq OWNER TO postgres;
ALTER SEQUENCE public.password_reset_tokens_id_seq OWNED BY public.password_reset_tokens.id;
CREATE TABLE public.places (
    id integer NOT NULL,
    place_id text NOT NULL,
    name text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    address text,
    city text,
    country text,
    types text[],
    google_maps_url text,
    phone text,
    website text,
    price_level integer,
    rating double precision,
    user_ratings_total integer,
    photo_reference text,
    business_status text,
    source text DEFAULT 'google_places'::text NOT NULL,
    is_claimed boolean DEFAULT false NOT NULL,
    claimed_venue_id integer,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    last_seen_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.places OWNER TO postgres;
CREATE SEQUENCE public.places_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.places_id_seq OWNER TO postgres;
ALTER SEQUENCE public.places_id_seq OWNED BY public.places.id;
CREATE TABLE public.purchase_caps (
    id integer NOT NULL,
    user_id integer NOT NULL,
    action text NOT NULL,
    count integer DEFAULT 0 NOT NULL,
    period_start timestamp without time zone NOT NULL,
    period_end timestamp without time zone NOT NULL
);
ALTER TABLE public.purchase_caps OWNER TO postgres;
CREATE SEQUENCE public.purchase_caps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.purchase_caps_id_seq OWNER TO postgres;
ALTER SEQUENCE public.purchase_caps_id_seq OWNED BY public.purchase_caps.id;
CREATE TABLE public.reactions (
    id integer NOT NULL,
    from_user_id text NOT NULL,
    to_user_id integer NOT NULL,
    type text NOT NULL,
    venue_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.reactions OWNER TO postgres;
CREATE SEQUENCE public.reactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.reactions_id_seq OWNER TO postgres;
ALTER SEQUENCE public.reactions_id_seq OWNED BY public.reactions.id;
CREATE TABLE public.recently_met (
    id integer NOT NULL,
    user_id integer NOT NULL,
    met_user_id integer NOT NULL,
    venue_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.recently_met OWNER TO postgres;
CREATE SEQUENCE public.recently_met_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.recently_met_id_seq OWNER TO postgres;
ALTER SEQUENCE public.recently_met_id_seq OWNED BY public.recently_met.id;
CREATE TABLE public.regional_bulletins (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    region_key text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    type text NOT NULL,
    media_url text,
    starts_at timestamp without time zone,
    ends_at timestamp without time zone,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.regional_bulletins OWNER TO postgres;
CREATE SEQUENCE public.regional_bulletins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.regional_bulletins_id_seq OWNER TO postgres;
ALTER SEQUENCE public.regional_bulletins_id_seq OWNED BY public.regional_bulletins.id;
CREATE TABLE public.remote_flags (
    id integer NOT NULL,
    key text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    updated_at timestamp without time zone DEFAULT now(),
    updated_by integer
);
ALTER TABLE public.remote_flags OWNER TO postgres;
CREATE SEQUENCE public.remote_flags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.remote_flags_id_seq OWNER TO postgres;
ALTER SEQUENCE public.remote_flags_id_seq OWNED BY public.remote_flags.id;
CREATE TABLE public.reports (
    id integer NOT NULL,
    reporter_id integer NOT NULL,
    reported_user_id integer NOT NULL,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    context_type text DEFAULT 'profile'::text NOT NULL,
    context_ref text,
    details text
);
ALTER TABLE public.reports OWNER TO postgres;
CREATE SEQUENCE public.reports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.reports_id_seq OWNER TO postgres;
ALTER SEQUENCE public.reports_id_seq OWNED BY public.reports.id;
CREATE TABLE public.reservations (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    user_id integer NOT NULL,
    date timestamp without time zone NOT NULL,
    "time" text NOT NULL,
    party_size integer NOT NULL,
    notes text,
    status text DEFAULT 'requested'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.reservations OWNER TO postgres;
CREATE SEQUENCE public.reservations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.reservations_id_seq OWNER TO postgres;
ALTER SEQUENCE public.reservations_id_seq OWNED BY public.reservations.id;
CREATE TABLE public.rollup_daily_revenue (
    id integer NOT NULL,
    day timestamp without time zone NOT NULL,
    gross_sales_cents integer DEFAULT 0,
    net_sales_cents integer DEFAULT 0,
    credits_sold integer DEFAULT 0,
    boosts_sold_count integer DEFAULT 0,
    gifts_sold_count integer DEFAULT 0,
    subs_active_count integer DEFAULT 0,
    refunds_cents integer DEFAULT 0,
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.rollup_daily_revenue OWNER TO postgres;
CREATE SEQUENCE public.rollup_daily_revenue_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.rollup_daily_revenue_id_seq OWNER TO postgres;
ALTER SEQUENCE public.rollup_daily_revenue_id_seq OWNED BY public.rollup_daily_revenue.id;
CREATE TABLE public.rollup_daily_usage (
    id integer NOT NULL,
    day timestamp without time zone NOT NULL,
    dau integer DEFAULT 0,
    new_users integer DEFAULT 0,
    checkins integer DEFAULT 0,
    stories_posted integer DEFAULT 0,
    messages_sent integer DEFAULT 0,
    matches_created integer DEFAULT 0,
    boosts_activated integer DEFAULT 0,
    gifts_count integer DEFAULT 0,
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.rollup_daily_usage OWNER TO postgres;
CREATE SEQUENCE public.rollup_daily_usage_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.rollup_daily_usage_id_seq OWNER TO postgres;
ALTER SEQUENCE public.rollup_daily_usage_id_seq OWNED BY public.rollup_daily_usage.id;
CREATE TABLE public.rsvps (
    id integer NOT NULL,
    event_id integer NOT NULL,
    user_id integer NOT NULL,
    status text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.rsvps OWNER TO postgres;
CREATE SEQUENCE public.rsvps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.rsvps_id_seq OWNER TO postgres;
ALTER SEQUENCE public.rsvps_id_seq OWNED BY public.rsvps.id;
CREATE TABLE public.service_requests (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    table_id integer,
    request_type text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    acknowledged_at timestamp without time zone,
    completed_at timestamp without time zone
);
ALTER TABLE public.service_requests OWNER TO postgres;
CREATE SEQUENCE public.service_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.service_requests_id_seq OWNER TO postgres;
ALTER SEQUENCE public.service_requests_id_seq OWNED BY public.service_requests.id;
CREATE TABLE public.session (
    sid character varying NOT NULL,
    sess json NOT NULL,
    expire timestamp(6) without time zone NOT NULL
);
ALTER TABLE public.session OWNER TO postgres;
CREATE TABLE public.store_products (
    id integer NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    category text NOT NULL,
    coin_price integer,
    stripe_price_id text,
    metadata text,
    active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    purchaser text DEFAULT 'both'::text NOT NULL,
    usd_price_cents integer
);
ALTER TABLE public.store_products OWNER TO postgres;
CREATE SEQUENCE public.store_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.store_products_id_seq OWNER TO postgres;
ALTER SEQUENCE public.store_products_id_seq OWNED BY public.store_products.id;
CREATE TABLE public.store_skus (
    id integer NOT NULL,
    type text NOT NULL,
    code text NOT NULL,
    title text NOT NULL,
    description text,
    price_cents integer NOT NULL,
    currency text DEFAULT 'USD'::text,
    icon_url text,
    is_active boolean DEFAULT true,
    is_transferable boolean DEFAULT false,
    transfer_rules text,
    metadata text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.store_skus OWNER TO postgres;
CREATE SEQUENCE public.store_skus_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.store_skus_id_seq OWNER TO postgres;
ALTER SEQUENCE public.store_skus_id_seq OWNED BY public.store_skus.id;
CREATE TABLE public.stories (
    id integer NOT NULL,
    user_id integer NOT NULL,
    venue_id integer,
    image_url text NOT NULL,
    caption text,
    story_type text DEFAULT 'user'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    expires_at timestamp without time zone NOT NULL,
    media_type text DEFAULT 'image'::text NOT NULL,
    video_duration integer,
    place_id text,
    privacy text DEFAULT 'public'::text NOT NULL,
    audio_mode text DEFAULT 'original'::text NOT NULL,
    audio_volume integer DEFAULT 100 NOT NULL,
    song_id text,
    song_start_sec integer DEFAULT 0,
    moderation_status text DEFAULT 'clean'::text NOT NULL,
    moderation_state text DEFAULT 'pending'::text NOT NULL,
    moderation_provider text,
    moderation_scores jsonb DEFAULT '{}'::jsonb,
    moderation_labels text[] DEFAULT '{}'::text[],
    moderation_reasons text[] DEFAULT '{}'::text[],
    moderation_confidence double precision DEFAULT 0,
    moderation_updated_at timestamp without time zone,
    flagged_count integer DEFAULT 0 NOT NULL,
    poster_url text,
    client_request_id text
);
ALTER TABLE public.stories OWNER TO postgres;
CREATE SEQUENCE public.stories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.stories_id_seq OWNER TO postgres;
ALTER SEQUENCE public.stories_id_seq OWNED BY public.stories.id;
CREATE TABLE public.story_reactions (
    id integer NOT NULL,
    story_id integer NOT NULL,
    user_id integer NOT NULL,
    emoji text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.story_reactions OWNER TO postgres;
CREATE SEQUENCE public.story_reactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.story_reactions_id_seq OWNER TO postgres;
ALTER SEQUENCE public.story_reactions_id_seq OWNED BY public.story_reactions.id;
CREATE TABLE public.story_replies (
    id integer NOT NULL,
    story_id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    text text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.story_replies OWNER TO postgres;
CREATE SEQUENCE public.story_replies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.story_replies_id_seq OWNER TO postgres;
ALTER SEQUENCE public.story_replies_id_seq OWNED BY public.story_replies.id;
CREATE TABLE public.support_ticket_replies (
    id integer NOT NULL,
    ticket_id integer NOT NULL,
    user_id integer,
    is_staff boolean DEFAULT false,
    message text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.support_ticket_replies OWNER TO postgres;
CREATE SEQUENCE public.support_ticket_replies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.support_ticket_replies_id_seq OWNER TO postgres;
ALTER SEQUENCE public.support_ticket_replies_id_seq OWNED BY public.support_ticket_replies.id;
CREATE TABLE public.support_tickets (
    id integer NOT NULL,
    user_id integer,
    name text NOT NULL,
    email text NOT NULL,
    category text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    assigned_to integer,
    admin_notes text,
    resolved_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.support_tickets OWNER TO postgres;
CREATE SEQUENCE public.support_tickets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.support_tickets_id_seq OWNER TO postgres;
ALTER SEQUENCE public.support_tickets_id_seq OWNED BY public.support_tickets.id;
CREATE TABLE public.system_health_snapshots (
    id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    severity text NOT NULL,
    subsystem text NOT NULL,
    summary text NOT NULL,
    metrics jsonb DEFAULT '{}'::jsonb
);
ALTER TABLE public.system_health_snapshots OWNER TO postgres;
CREATE SEQUENCE public.system_health_snapshots_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.system_health_snapshots_id_seq OWNER TO postgres;
ALTER SEQUENCE public.system_health_snapshots_id_seq OWNED BY public.system_health_snapshots.id;
CREATE TABLE public.text_records (
    id integer NOT NULL,
    owner_user_id integer NOT NULL,
    context text NOT NULL,
    content text NOT NULL,
    moderation_state text DEFAULT 'pending'::text NOT NULL,
    moderation_scores jsonb DEFAULT '{}'::jsonb,
    moderation_labels text[] DEFAULT '{}'::text[],
    moderation_reasons text[] DEFAULT '{}'::text[],
    moderation_confidence double precision DEFAULT 0,
    moderation_provider text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.text_records OWNER TO postgres;
CREATE SEQUENCE public.text_records_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.text_records_id_seq OWNER TO postgres;
ALTER SEQUENCE public.text_records_id_seq OWNED BY public.text_records.id;
CREATE TABLE public.user_badge_case (
    user_id integer NOT NULL,
    displayed_badges text[] DEFAULT '{}'::text[] NOT NULL,
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.user_badge_case OWNER TO postgres;
CREATE TABLE public.user_badges (
    id integer NOT NULL,
    user_id integer NOT NULL,
    badge_key text NOT NULL,
    earned_at timestamp without time zone DEFAULT now() NOT NULL,
    metadata jsonb,
    venue_badge_id integer,
    source text DEFAULT 'earned'::text
);
ALTER TABLE public.user_badges OWNER TO postgres;
CREATE SEQUENCE public.user_badges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.user_badges_id_seq OWNER TO postgres;
ALTER SEQUENCE public.user_badges_id_seq OWNED BY public.user_badges.id;
CREATE TABLE public.user_inventory (
    id integer NOT NULL,
    user_id integer NOT NULL,
    sku_id integer NOT NULL,
    qty integer DEFAULT 0 NOT NULL,
    locked_qty integer DEFAULT 0 NOT NULL,
    acquired_via text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.user_inventory OWNER TO postgres;
CREATE SEQUENCE public.user_inventory_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.user_inventory_id_seq OWNER TO postgres;
ALTER SEQUENCE public.user_inventory_id_seq OWNED BY public.user_inventory.id;
CREATE TABLE public.user_inventory_ledger (
    id integer NOT NULL,
    user_id integer NOT NULL,
    sku_id integer NOT NULL,
    delta_qty integer NOT NULL,
    reason text NOT NULL,
    ref_type text NOT NULL,
    ref_id text NOT NULL,
    meta text,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.user_inventory_ledger OWNER TO postgres;
CREATE SEQUENCE public.user_inventory_ledger_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.user_inventory_ledger_id_seq OWNER TO postgres;
ALTER SEQUENCE public.user_inventory_ledger_id_seq OWNED BY public.user_inventory_ledger.id;
CREATE TABLE public.user_media (
    id integer NOT NULL,
    user_id integer NOT NULL,
    url text NOT NULL,
    type text DEFAULT 'image'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    storage_key text,
    is_profile_photo boolean DEFAULT false,
    is_featured boolean DEFAULT false,
    deleted_at timestamp without time zone,
    created_by_role text DEFAULT 'user'::text NOT NULL,
    moderation_status text DEFAULT 'clean'::text NOT NULL,
    moderation_state text DEFAULT 'pending'::text NOT NULL,
    moderation_provider text,
    moderation_scores jsonb DEFAULT '{}'::jsonb,
    moderation_labels text[] DEFAULT '{}'::text[],
    moderation_reasons text[] DEFAULT '{}'::text[],
    moderation_confidence double precision DEFAULT 0,
    moderation_updated_at timestamp without time zone,
    flagged_count integer DEFAULT 0 NOT NULL
);
ALTER TABLE public.user_media OWNER TO postgres;
CREATE SEQUENCE public.user_media_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.user_media_id_seq OWNER TO postgres;
ALTER SEQUENCE public.user_media_id_seq OWNED BY public.user_media.id;
CREATE TABLE public.user_professional_badges (
    id integer NOT NULL,
    user_id integer NOT NULL,
    badge_id integer NOT NULL,
    status text DEFAULT 'imported'::text NOT NULL,
    evidence_url text,
    credential_id text,
    note text,
    imported_at timestamp without time zone DEFAULT now(),
    verified_at timestamp without time zone,
    verified_by integer
);
ALTER TABLE public.user_professional_badges OWNER TO postgres;
CREATE SEQUENCE public.user_professional_badges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.user_professional_badges_id_seq OWNER TO postgres;
ALTER SEQUENCE public.user_professional_badges_id_seq OWNED BY public.user_professional_badges.id;
CREATE TABLE public.user_strikes (
    user_id integer NOT NULL,
    strike_points integer DEFAULT 0 NOT NULL,
    last_strike_at timestamp without time zone,
    last_strike_reason text,
    account_state text DEFAULT 'ok'::text NOT NULL
);
ALTER TABLE public.user_strikes OWNER TO postgres;
CREATE TABLE public.users (
    id integer NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    user_type text DEFAULT 'user'::text,
    dating_mode boolean DEFAULT false,
    is_admin boolean DEFAULT false,
    profile_picture_url text,
    bio text,
    interests text[],
    looking_for text[],
    occupation text,
    company text,
    age integer,
    city text,
    photo_gallery text[],
    venue_name text,
    venue_description text,
    venue_type text,
    venue_address text,
    venue_city text,
    venue_image_url text,
    education text,
    profile_modes text[],
    cities_traveled text[],
    languages text[],
    favorite_music text,
    dislikes text,
    fun_fact text,
    profile_visibility text DEFAULT 'public'::text,
    ghost_mode boolean DEFAULT false,
    relationship_status text,
    display_name text,
    handle text,
    role text DEFAULT 'user'::text,
    email text,
    follower_approval_required boolean DEFAULT true,
    beacon_enabled boolean DEFAULT false,
    beacon_mode text DEFAULT 'social'::text,
    latitude text,
    longitude text,
    last_seen_at timestamp without time zone,
    dating_age_min integer,
    dating_age_max integer,
    dating_distance_strict boolean DEFAULT false,
    energy_tags text[],
    gender_pref text[],
    orientation_pref text[],
    mode_profile_packs text,
    is_banned boolean DEFAULT false,
    ban_reason text,
    banned_at timestamp without time zone,
    dob timestamp without time zone,
    is_minor boolean DEFAULT false,
    minor_status text DEFAULT 'adult'::text,
    guardian_email text,
    guardian_verified_at timestamp without time zone,
    dating_enabled boolean DEFAULT true,
    ui_theme text,
    is_active boolean DEFAULT true,
    minor_ou_status text DEFAULT 'none'::text,
    adult_age_verification_status text DEFAULT 'not_required'::text,
    adult_age_verified_at timestamp without time zone,
    gender_identity text
);
ALTER TABLE public.users OWNER TO postgres;
CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.users_id_seq OWNER TO postgres;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;
CREATE TABLE public.venue_badge_listings (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    venue_name text NOT NULL,
    title text NOT NULL,
    description text,
    image_url text NOT NULL,
    image_path text,
    price_cents integer DEFAULT 999 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_badge_listings OWNER TO postgres;
CREATE SEQUENCE public.venue_badge_listings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_badge_listings_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_badge_listings_id_seq OWNED BY public.venue_badge_listings.id;
CREATE TABLE public.venue_boost_events (
    id integer NOT NULL,
    boost_id integer NOT NULL,
    event_type text NOT NULL,
    user_id integer,
    occurred_at timestamp without time zone DEFAULT now(),
    metadata text
);
ALTER TABLE public.venue_boost_events OWNER TO postgres;
CREATE SEQUENCE public.venue_boost_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_boost_events_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_boost_events_id_seq OWNED BY public.venue_boost_events.id;
CREATE TABLE public.venue_boost_packages (
    id integer NOT NULL,
    sku text NOT NULL,
    name text NOT NULL,
    description text,
    boost_credits integer DEFAULT 1 NOT NULL,
    max_duration_minutes integer DEFAULT 180 NOT NULL,
    max_radius_km integer DEFAULT 5 NOT NULL,
    max_impressions integer DEFAULT 5000 NOT NULL,
    targeting_modes text,
    price_cents integer NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    market text DEFAULT 'GLOBAL'::text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_boost_packages OWNER TO postgres;
CREATE SEQUENCE public.venue_boost_packages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_boost_packages_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_boost_packages_id_seq OWNED BY public.venue_boost_packages.id;
CREATE TABLE public.venue_boosts (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    created_by_user_id integer NOT NULL,
    status text DEFAULT 'DRAFT'::text NOT NULL,
    start_at timestamp without time zone,
    end_at timestamp without time zone,
    duration_minutes integer DEFAULT 60 NOT NULL,
    radius_km integer DEFAULT 2 NOT NULL,
    mode text DEFAULT 'SOCIAL'::text NOT NULL,
    promo_type text DEFAULT 'CUSTOM'::text NOT NULL,
    promo_title text NOT NULL,
    promo_details text,
    impressions_cap integer DEFAULT 1500 NOT NULL,
    approvals_required boolean DEFAULT true,
    approved_by_user_id integer,
    approved_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_boosts OWNER TO postgres;
CREATE SEQUENCE public.venue_boosts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_boosts_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_boosts_id_seq OWNED BY public.venue_boosts.id;
CREATE TABLE public.venue_entities (
    id integer NOT NULL,
    kind text NOT NULL,
    venue_id integer,
    place_id text,
    display_name text NOT NULL,
    city text,
    country text,
    lat double precision,
    lng double precision,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_entities OWNER TO postgres;
CREATE SEQUENCE public.venue_entities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_entities_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_entities_id_seq OWNED BY public.venue_entities.id;
CREATE TABLE public.venue_entitlements (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    boost_credits_balance integer DEFAULT 0 NOT NULL,
    boost_credits_lifetime integer DEFAULT 0 NOT NULL,
    last_purchase_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_entitlements OWNER TO postgres;
CREATE SEQUENCE public.venue_entitlements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_entitlements_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_entitlements_id_seq OWNED BY public.venue_entitlements.id;
CREATE TABLE public.venue_events (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    start_time timestamp without time zone NOT NULL,
    duration_minutes integer DEFAULT 120 NOT NULL,
    recurrence_rule text,
    cover_image_url text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_events OWNER TO postgres;
CREATE SEQUENCE public.venue_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_events_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_events_id_seq OWNED BY public.venue_events.id;
CREATE TABLE public.venue_follows (
    id integer NOT NULL,
    follower_type text NOT NULL,
    follower_id integer NOT NULL,
    followee_type text NOT NULL,
    followee_id integer NOT NULL,
    status text DEFAULT 'following'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_follows OWNER TO postgres;
CREATE SEQUENCE public.venue_follows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_follows_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_follows_id_seq OWNED BY public.venue_follows.id;
CREATE TABLE public.venue_invites (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    email text NOT NULL,
    role text DEFAULT 'staff'::text NOT NULL,
    token text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    invited_by_user_id integer,
    accepted_by_user_id integer,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_invites OWNER TO postgres;
CREATE SEQUENCE public.venue_invites_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_invites_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_invites_id_seq OWNED BY public.venue_invites.id;
CREATE TABLE public.venue_likes (
    id integer NOT NULL,
    user_id integer NOT NULL,
    venue_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_likes OWNER TO postgres;
CREATE SEQUENCE public.venue_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_likes_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_likes_id_seq OWNED BY public.venue_likes.id;
CREATE TABLE public.venue_media (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    storage_key text,
    url text NOT NULL,
    type text DEFAULT 'gallery'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    deleted_at timestamp without time zone,
    created_by_user_id integer,
    created_by_role text DEFAULT 'venue_owner'::text NOT NULL,
    moderation_status text DEFAULT 'clean'::text NOT NULL,
    moderation_state text DEFAULT 'pending'::text NOT NULL,
    moderation_provider text,
    moderation_scores jsonb DEFAULT '{}'::jsonb,
    moderation_labels text[] DEFAULT '{}'::text[],
    moderation_reasons text[] DEFAULT '{}'::text[],
    moderation_confidence double precision DEFAULT 0,
    moderation_updated_at timestamp without time zone,
    flagged_count integer DEFAULT 0 NOT NULL
);
ALTER TABLE public.venue_media OWNER TO postgres;
CREATE SEQUENCE public.venue_media_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_media_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_media_id_seq OWNED BY public.venue_media.id;
CREATE TABLE public.venue_members (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    user_id integer NOT NULL,
    role text DEFAULT 'staff'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    invited_by_user_id integer
);
ALTER TABLE public.venue_members OWNER TO postgres;
CREATE SEQUENCE public.venue_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_members_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_members_id_seq OWNED BY public.venue_members.id;
CREATE TABLE public.venue_ops_configs (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    table_map_config text,
    reservation_rules text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_ops_configs OWNER TO postgres;
CREATE SEQUENCE public.venue_ops_configs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_ops_configs_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_ops_configs_id_seq OWNED BY public.venue_ops_configs.id;
CREATE TABLE public.venue_ops_reservations (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    table_id integer,
    user_id integer,
    guest_name text NOT NULL,
    guest_phone text,
    guest_email text,
    party_size integer NOT NULL,
    reservation_date timestamp without time zone NOT NULL,
    reservation_time text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_ops_reservations OWNER TO postgres;
CREATE SEQUENCE public.venue_ops_reservations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_ops_reservations_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_ops_reservations_id_seq OWNED BY public.venue_ops_reservations.id;
CREATE TABLE public.venue_orders (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    table_id integer,
    items text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    subtotal integer DEFAULT 0 NOT NULL,
    tax integer DEFAULT 0 NOT NULL,
    total integer DEFAULT 0 NOT NULL,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_orders OWNER TO postgres;
CREATE SEQUENCE public.venue_orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_orders_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_orders_id_seq OWNED BY public.venue_orders.id;
CREATE TABLE public.venue_service_toggles (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    reservations_enabled boolean DEFAULT true,
    seating_enabled boolean DEFAULT true,
    ordering_enabled boolean DEFAULT true,
    service_requests_enabled boolean DEFAULT true,
    events_enabled boolean DEFAULT true,
    beaconing_in_venue_enabled boolean DEFAULT true,
    mode_toggle_in_venue_enabled boolean DEFAULT true,
    delivery_enabled boolean DEFAULT false,
    rideshare_integration_enabled boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_service_toggles OWNER TO postgres;
CREATE SEQUENCE public.venue_service_toggles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_service_toggles_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_service_toggles_id_seq OWNED BY public.venue_service_toggles.id;
CREATE TABLE public.venue_tables (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    table_number text NOT NULL,
    capacity integer DEFAULT 4 NOT NULL,
    status text DEFAULT 'available'::text NOT NULL,
    position_x integer DEFAULT 0,
    position_y integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_tables OWNER TO postgres;
CREATE SEQUENCE public.venue_tables_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_tables_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_tables_id_seq OWNED BY public.venue_tables.id;
CREATE TABLE public.venue_team_members (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    user_id integer NOT NULL,
    role text DEFAULT 'staff'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    permissions text,
    invited_by_user_id integer,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.venue_team_members OWNER TO postgres;
CREATE SEQUENCE public.venue_team_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venue_team_members_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venue_team_members_id_seq OWNED BY public.venue_team_members.id;
CREATE TABLE public.venues (
    id integer NOT NULL,
    name text NOT NULL,
    location text NOT NULL,
    description text NOT NULL,
    image_url text NOT NULL,
    active_users integer DEFAULT 0,
    is_trending boolean DEFAULT false,
    venue_type text,
    city text,
    qr_code text,
    check_in_code text,
    latitude text,
    longitude text,
    owner_id integer,
    reservations_enabled boolean DEFAULT false,
    waitlist_enabled boolean DEFAULT false,
    table_seating_enabled boolean DEFAULT false,
    ordering_enabled boolean DEFAULT false,
    service_requests_enabled boolean DEFAULT false,
    events_enabled boolean DEFAULT true,
    custom_modules_enabled boolean DEFAULT false,
    service_buttons_config text,
    is_active boolean DEFAULT true,
    is_verified boolean DEFAULT false,
    chat_epoch_start timestamp without time zone DEFAULT now(),
    chat_retention_hours integer DEFAULT 24,
    chat_reset_local_time text DEFAULT '04:00'::text,
    chat_timezone text DEFAULT 'UTC'::text,
    chat_new_join_policy text DEFAULT 'sinceJoinOnly'::text
);
ALTER TABLE public.venues OWNER TO postgres;
CREATE SEQUENCE public.venues_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.venues_id_seq OWNER TO postgres;
ALTER SEQUENCE public.venues_id_seq OWNED BY public.venues.id;
CREATE TABLE public.vibe_timeseries (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    bucket_start_at timestamp without time zone NOT NULL,
    checkins_count integer DEFAULT 0 NOT NULL,
    stories_count integer DEFAULT 0 NOT NULL,
    matches_count integer DEFAULT 0 NOT NULL,
    computed_vibe_score integer DEFAULT 0 NOT NULL,
    computed_vibe_label text DEFAULT 'QUIET'::text NOT NULL,
    trend text DEFAULT 'STEADY'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.vibe_timeseries OWNER TO postgres;
CREATE SEQUENCE public.vibe_timeseries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.vibe_timeseries_id_seq OWNER TO postgres;
ALTER SEQUENCE public.vibe_timeseries_id_seq OWNED BY public.vibe_timeseries.id;
CREATE TABLE public.waitlist_entries (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    guest_name text NOT NULL,
    guest_phone text,
    party_size integer NOT NULL,
    estimated_wait integer,
    status text DEFAULT 'waiting'::text NOT NULL,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    notified_at timestamp without time zone,
    seated_at timestamp without time zone
);
ALTER TABLE public.waitlist_entries OWNER TO postgres;
CREATE SEQUENCE public.waitlist_entries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.waitlist_entries_id_seq OWNER TO postgres;
ALTER SEQUENCE public.waitlist_entries_id_seq OWNED BY public.waitlist_entries.id;
CREATE TABLE public.wallet_ledger (
    id integer NOT NULL,
    user_id integer NOT NULL,
    type text NOT NULL,
    amount integer NOT NULL,
    reason text NOT NULL,
    item_type text,
    reference_id text,
    balance_after integer NOT NULL,
    provider text DEFAULT 'dev_stub'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.wallet_ledger OWNER TO postgres;
CREATE SEQUENCE public.wallet_ledger_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.wallet_ledger_id_seq OWNER TO postgres;
ALTER SEQUENCE public.wallet_ledger_id_seq OWNED BY public.wallet_ledger.id;
CREATE TABLE public.wallets (
    id integer NOT NULL,
    user_id integer NOT NULL,
    balance integer DEFAULT 0 NOT NULL,
    lifetime_earned integer DEFAULT 0 NOT NULL,
    lifetime_spent integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);
ALTER TABLE public.wallets OWNER TO postgres;
CREATE SEQUENCE public.wallets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.wallets_id_seq OWNER TO postgres;
ALTER SEQUENCE public.wallets_id_seq OWNED BY public.wallets.id;
CREATE TABLE stripe._managed_webhooks (
    id text NOT NULL,
    object text,
    url text NOT NULL,
    enabled_events jsonb NOT NULL,
    description text,
    enabled boolean,
    livemode boolean,
    metadata jsonb,
    secret text NOT NULL,
    status text,
    api_version text,
    created integer,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    last_synced_at timestamp with time zone,
    account_id text NOT NULL
);
ALTER TABLE stripe._managed_webhooks OWNER TO postgres;
CREATE TABLE stripe._migrations (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    hash character varying(40) NOT NULL,
    executed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE stripe._migrations OWNER TO postgres;
CREATE TABLE stripe._sync_status (
    id integer NOT NULL,
    resource text NOT NULL,
    status text DEFAULT 'idle'::text,
    last_synced_at timestamp with time zone DEFAULT now(),
    last_incremental_cursor timestamp with time zone,
    error_message text,
    updated_at timestamp with time zone DEFAULT now(),
    account_id text NOT NULL,
    CONSTRAINT _sync_status_status_check CHECK ((status = ANY (ARRAY['idle'::text, 'running'::text, 'complete'::text, 'error'::text])))
);
ALTER TABLE stripe._sync_status OWNER TO postgres;
CREATE SEQUENCE stripe._sync_status_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE stripe._sync_status_id_seq OWNER TO postgres;
ALTER SEQUENCE stripe._sync_status_id_seq OWNED BY stripe._sync_status.id;
CREATE TABLE stripe.accounts (
    _raw_data jsonb NOT NULL,
    first_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    _last_synced_at timestamp with time zone DEFAULT now() NOT NULL,
    _updated_at timestamp with time zone DEFAULT now() NOT NULL,
    business_name text GENERATED ALWAYS AS (((_raw_data -> 'business_profile'::text) ->> 'name'::text)) STORED,
    email text GENERATED ALWAYS AS ((_raw_data ->> 'email'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    charges_enabled boolean GENERATED ALWAYS AS (((_raw_data ->> 'charges_enabled'::text))::boolean) STORED,
    payouts_enabled boolean GENERATED ALWAYS AS (((_raw_data ->> 'payouts_enabled'::text))::boolean) STORED,
    details_submitted boolean GENERATED ALWAYS AS (((_raw_data ->> 'details_submitted'::text))::boolean) STORED,
    country text GENERATED ALWAYS AS ((_raw_data ->> 'country'::text)) STORED,
    default_currency text GENERATED ALWAYS AS ((_raw_data ->> 'default_currency'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    api_key_hashes text[] DEFAULT '{}'::text[],
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.accounts OWNER TO postgres;
CREATE TABLE stripe.active_entitlements (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    feature text GENERATED ALWAYS AS ((_raw_data ->> 'feature'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    lookup_key text GENERATED ALWAYS AS ((_raw_data ->> 'lookup_key'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.active_entitlements OWNER TO postgres;
CREATE TABLE stripe.charges (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    paid boolean GENERATED ALWAYS AS (((_raw_data ->> 'paid'::text))::boolean) STORED,
    "order" text GENERATED ALWAYS AS ((_raw_data ->> 'order'::text)) STORED,
    amount bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::bigint) STORED,
    review text GENERATED ALWAYS AS ((_raw_data ->> 'review'::text)) STORED,
    source jsonb GENERATED ALWAYS AS ((_raw_data -> 'source'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    dispute text GENERATED ALWAYS AS ((_raw_data ->> 'dispute'::text)) STORED,
    invoice text GENERATED ALWAYS AS ((_raw_data ->> 'invoice'::text)) STORED,
    outcome jsonb GENERATED ALWAYS AS ((_raw_data -> 'outcome'::text)) STORED,
    refunds jsonb GENERATED ALWAYS AS ((_raw_data -> 'refunds'::text)) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    captured boolean GENERATED ALWAYS AS (((_raw_data ->> 'captured'::text))::boolean) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    refunded boolean GENERATED ALWAYS AS (((_raw_data ->> 'refunded'::text))::boolean) STORED,
    shipping jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping'::text)) STORED,
    application text GENERATED ALWAYS AS ((_raw_data ->> 'application'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    destination text GENERATED ALWAYS AS ((_raw_data ->> 'destination'::text)) STORED,
    failure_code text GENERATED ALWAYS AS ((_raw_data ->> 'failure_code'::text)) STORED,
    on_behalf_of text GENERATED ALWAYS AS ((_raw_data ->> 'on_behalf_of'::text)) STORED,
    fraud_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'fraud_details'::text)) STORED,
    receipt_email text GENERATED ALWAYS AS ((_raw_data ->> 'receipt_email'::text)) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    receipt_number text GENERATED ALWAYS AS ((_raw_data ->> 'receipt_number'::text)) STORED,
    transfer_group text GENERATED ALWAYS AS ((_raw_data ->> 'transfer_group'::text)) STORED,
    amount_refunded bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_refunded'::text))::bigint) STORED,
    application_fee text GENERATED ALWAYS AS ((_raw_data ->> 'application_fee'::text)) STORED,
    failure_message text GENERATED ALWAYS AS ((_raw_data ->> 'failure_message'::text)) STORED,
    source_transfer text GENERATED ALWAYS AS ((_raw_data ->> 'source_transfer'::text)) STORED,
    balance_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'balance_transaction'::text)) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    payment_method_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_details'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.charges OWNER TO postgres;
CREATE TABLE stripe.checkout_session_line_items (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    amount_discount integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_discount'::text))::integer) STORED,
    amount_subtotal integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_subtotal'::text))::integer) STORED,
    amount_tax integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_tax'::text))::integer) STORED,
    amount_total integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_total'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    price text GENERATED ALWAYS AS ((_raw_data ->> 'price'::text)) STORED,
    quantity integer GENERATED ALWAYS AS (((_raw_data ->> 'quantity'::text))::integer) STORED,
    checkout_session text GENERATED ALWAYS AS ((_raw_data ->> 'checkout_session'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.checkout_session_line_items OWNER TO postgres;
CREATE TABLE stripe.checkout_sessions (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    adaptive_pricing jsonb GENERATED ALWAYS AS ((_raw_data -> 'adaptive_pricing'::text)) STORED,
    after_expiration jsonb GENERATED ALWAYS AS ((_raw_data -> 'after_expiration'::text)) STORED,
    allow_promotion_codes boolean GENERATED ALWAYS AS (((_raw_data ->> 'allow_promotion_codes'::text))::boolean) STORED,
    amount_subtotal integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_subtotal'::text))::integer) STORED,
    amount_total integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_total'::text))::integer) STORED,
    automatic_tax jsonb GENERATED ALWAYS AS ((_raw_data -> 'automatic_tax'::text)) STORED,
    billing_address_collection text GENERATED ALWAYS AS ((_raw_data ->> 'billing_address_collection'::text)) STORED,
    cancel_url text GENERATED ALWAYS AS ((_raw_data ->> 'cancel_url'::text)) STORED,
    client_reference_id text GENERATED ALWAYS AS ((_raw_data ->> 'client_reference_id'::text)) STORED,
    client_secret text GENERATED ALWAYS AS ((_raw_data ->> 'client_secret'::text)) STORED,
    collected_information jsonb GENERATED ALWAYS AS ((_raw_data -> 'collected_information'::text)) STORED,
    consent jsonb GENERATED ALWAYS AS ((_raw_data -> 'consent'::text)) STORED,
    consent_collection jsonb GENERATED ALWAYS AS ((_raw_data -> 'consent_collection'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    currency_conversion jsonb GENERATED ALWAYS AS ((_raw_data -> 'currency_conversion'::text)) STORED,
    custom_fields jsonb GENERATED ALWAYS AS ((_raw_data -> 'custom_fields'::text)) STORED,
    custom_text jsonb GENERATED ALWAYS AS ((_raw_data -> 'custom_text'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    customer_creation text GENERATED ALWAYS AS ((_raw_data ->> 'customer_creation'::text)) STORED,
    customer_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'customer_details'::text)) STORED,
    customer_email text GENERATED ALWAYS AS ((_raw_data ->> 'customer_email'::text)) STORED,
    discounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'discounts'::text)) STORED,
    expires_at integer GENERATED ALWAYS AS (((_raw_data ->> 'expires_at'::text))::integer) STORED,
    invoice text GENERATED ALWAYS AS ((_raw_data ->> 'invoice'::text)) STORED,
    invoice_creation jsonb GENERATED ALWAYS AS ((_raw_data -> 'invoice_creation'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    locale text GENERATED ALWAYS AS ((_raw_data ->> 'locale'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    mode text GENERATED ALWAYS AS ((_raw_data ->> 'mode'::text)) STORED,
    optional_items jsonb GENERATED ALWAYS AS ((_raw_data -> 'optional_items'::text)) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    payment_link text GENERATED ALWAYS AS ((_raw_data ->> 'payment_link'::text)) STORED,
    payment_method_collection text GENERATED ALWAYS AS ((_raw_data ->> 'payment_method_collection'::text)) STORED,
    payment_method_configuration_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_configuration_details'::text)) STORED,
    payment_method_options jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_options'::text)) STORED,
    payment_method_types jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_types'::text)) STORED,
    payment_status text GENERATED ALWAYS AS ((_raw_data ->> 'payment_status'::text)) STORED,
    permissions jsonb GENERATED ALWAYS AS ((_raw_data -> 'permissions'::text)) STORED,
    phone_number_collection jsonb GENERATED ALWAYS AS ((_raw_data -> 'phone_number_collection'::text)) STORED,
    presentment_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'presentment_details'::text)) STORED,
    recovered_from text GENERATED ALWAYS AS ((_raw_data ->> 'recovered_from'::text)) STORED,
    redirect_on_completion text GENERATED ALWAYS AS ((_raw_data ->> 'redirect_on_completion'::text)) STORED,
    return_url text GENERATED ALWAYS AS ((_raw_data ->> 'return_url'::text)) STORED,
    saved_payment_method_options jsonb GENERATED ALWAYS AS ((_raw_data -> 'saved_payment_method_options'::text)) STORED,
    setup_intent text GENERATED ALWAYS AS ((_raw_data ->> 'setup_intent'::text)) STORED,
    shipping_address_collection jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping_address_collection'::text)) STORED,
    shipping_cost jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping_cost'::text)) STORED,
    shipping_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping_details'::text)) STORED,
    shipping_options jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping_options'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    submit_type text GENERATED ALWAYS AS ((_raw_data ->> 'submit_type'::text)) STORED,
    subscription text GENERATED ALWAYS AS ((_raw_data ->> 'subscription'::text)) STORED,
    success_url text GENERATED ALWAYS AS ((_raw_data ->> 'success_url'::text)) STORED,
    tax_id_collection jsonb GENERATED ALWAYS AS ((_raw_data -> 'tax_id_collection'::text)) STORED,
    total_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'total_details'::text)) STORED,
    ui_mode text GENERATED ALWAYS AS ((_raw_data ->> 'ui_mode'::text)) STORED,
    url text GENERATED ALWAYS AS ((_raw_data ->> 'url'::text)) STORED,
    wallet_options jsonb GENERATED ALWAYS AS ((_raw_data -> 'wallet_options'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.checkout_sessions OWNER TO postgres;
CREATE TABLE stripe.coupons (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    name text GENERATED ALWAYS AS ((_raw_data ->> 'name'::text)) STORED,
    valid boolean GENERATED ALWAYS AS (((_raw_data ->> 'valid'::text))::boolean) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    duration text GENERATED ALWAYS AS ((_raw_data ->> 'duration'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    redeem_by integer GENERATED ALWAYS AS (((_raw_data ->> 'redeem_by'::text))::integer) STORED,
    amount_off bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_off'::text))::bigint) STORED,
    percent_off double precision GENERATED ALWAYS AS (((_raw_data ->> 'percent_off'::text))::double precision) STORED,
    times_redeemed bigint GENERATED ALWAYS AS (((_raw_data ->> 'times_redeemed'::text))::bigint) STORED,
    max_redemptions bigint GENERATED ALWAYS AS (((_raw_data ->> 'max_redemptions'::text))::bigint) STORED,
    duration_in_months bigint GENERATED ALWAYS AS (((_raw_data ->> 'duration_in_months'::text))::bigint) STORED,
    percent_off_precise double precision GENERATED ALWAYS AS (((_raw_data ->> 'percent_off_precise'::text))::double precision) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.coupons OWNER TO postgres;
CREATE TABLE stripe.credit_notes (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    amount integer GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::integer) STORED,
    amount_shipping integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_shipping'::text))::integer) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    customer_balance_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'customer_balance_transaction'::text)) STORED,
    discount_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'discount_amount'::text))::integer) STORED,
    discount_amounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'discount_amounts'::text)) STORED,
    invoice text GENERATED ALWAYS AS ((_raw_data ->> 'invoice'::text)) STORED,
    lines jsonb GENERATED ALWAYS AS ((_raw_data -> 'lines'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    memo text GENERATED ALWAYS AS ((_raw_data ->> 'memo'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    number text GENERATED ALWAYS AS ((_raw_data ->> 'number'::text)) STORED,
    out_of_band_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'out_of_band_amount'::text))::integer) STORED,
    pdf text GENERATED ALWAYS AS ((_raw_data ->> 'pdf'::text)) STORED,
    reason text GENERATED ALWAYS AS ((_raw_data ->> 'reason'::text)) STORED,
    refund text GENERATED ALWAYS AS ((_raw_data ->> 'refund'::text)) STORED,
    shipping_cost jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping_cost'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    subtotal integer GENERATED ALWAYS AS (((_raw_data ->> 'subtotal'::text))::integer) STORED,
    subtotal_excluding_tax integer GENERATED ALWAYS AS (((_raw_data ->> 'subtotal_excluding_tax'::text))::integer) STORED,
    tax_amounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'tax_amounts'::text)) STORED,
    total integer GENERATED ALWAYS AS (((_raw_data ->> 'total'::text))::integer) STORED,
    total_excluding_tax integer GENERATED ALWAYS AS (((_raw_data ->> 'total_excluding_tax'::text))::integer) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    voided_at text GENERATED ALWAYS AS ((_raw_data ->> 'voided_at'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.credit_notes OWNER TO postgres;
CREATE TABLE stripe.customers (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    address jsonb GENERATED ALWAYS AS ((_raw_data -> 'address'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    email text GENERATED ALWAYS AS ((_raw_data ->> 'email'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    name text GENERATED ALWAYS AS ((_raw_data ->> 'name'::text)) STORED,
    phone text GENERATED ALWAYS AS ((_raw_data ->> 'phone'::text)) STORED,
    shipping jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping'::text)) STORED,
    balance integer GENERATED ALWAYS AS (((_raw_data ->> 'balance'::text))::integer) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    default_source text GENERATED ALWAYS AS ((_raw_data ->> 'default_source'::text)) STORED,
    delinquent boolean GENERATED ALWAYS AS (((_raw_data ->> 'delinquent'::text))::boolean) STORED,
    discount jsonb GENERATED ALWAYS AS ((_raw_data -> 'discount'::text)) STORED,
    invoice_prefix text GENERATED ALWAYS AS ((_raw_data ->> 'invoice_prefix'::text)) STORED,
    invoice_settings jsonb GENERATED ALWAYS AS ((_raw_data -> 'invoice_settings'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    next_invoice_sequence integer GENERATED ALWAYS AS (((_raw_data ->> 'next_invoice_sequence'::text))::integer) STORED,
    preferred_locales jsonb GENERATED ALWAYS AS ((_raw_data -> 'preferred_locales'::text)) STORED,
    tax_exempt text GENERATED ALWAYS AS ((_raw_data ->> 'tax_exempt'::text)) STORED,
    deleted boolean GENERATED ALWAYS AS (((_raw_data ->> 'deleted'::text))::boolean) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.customers OWNER TO postgres;
CREATE TABLE stripe.disputes (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    amount bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::bigint) STORED,
    charge text GENERATED ALWAYS AS ((_raw_data ->> 'charge'::text)) STORED,
    reason text GENERATED ALWAYS AS ((_raw_data ->> 'reason'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    evidence jsonb GENERATED ALWAYS AS ((_raw_data -> 'evidence'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    evidence_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'evidence_details'::text)) STORED,
    balance_transactions jsonb GENERATED ALWAYS AS ((_raw_data -> 'balance_transactions'::text)) STORED,
    is_charge_refundable boolean GENERATED ALWAYS AS (((_raw_data ->> 'is_charge_refundable'::text))::boolean) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.disputes OWNER TO postgres;
CREATE TABLE stripe.early_fraud_warnings (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    actionable boolean GENERATED ALWAYS AS (((_raw_data ->> 'actionable'::text))::boolean) STORED,
    charge text GENERATED ALWAYS AS ((_raw_data ->> 'charge'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    fraud_type text GENERATED ALWAYS AS ((_raw_data ->> 'fraud_type'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.early_fraud_warnings OWNER TO postgres;
CREATE TABLE stripe.events (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    data jsonb GENERATED ALWAYS AS ((_raw_data -> 'data'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    request text GENERATED ALWAYS AS ((_raw_data ->> 'request'::text)) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    api_version text GENERATED ALWAYS AS ((_raw_data ->> 'api_version'::text)) STORED,
    pending_webhooks bigint GENERATED ALWAYS AS (((_raw_data ->> 'pending_webhooks'::text))::bigint) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.events OWNER TO postgres;
CREATE TABLE stripe.features (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    name text GENERATED ALWAYS AS ((_raw_data ->> 'name'::text)) STORED,
    lookup_key text GENERATED ALWAYS AS ((_raw_data ->> 'lookup_key'::text)) STORED,
    active boolean GENERATED ALWAYS AS (((_raw_data ->> 'active'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.features OWNER TO postgres;
CREATE TABLE stripe.invoices (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    auto_advance boolean GENERATED ALWAYS AS (((_raw_data ->> 'auto_advance'::text))::boolean) STORED,
    collection_method text GENERATED ALWAYS AS ((_raw_data ->> 'collection_method'::text)) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    hosted_invoice_url text GENERATED ALWAYS AS ((_raw_data ->> 'hosted_invoice_url'::text)) STORED,
    lines jsonb GENERATED ALWAYS AS ((_raw_data -> 'lines'::text)) STORED,
    period_end integer GENERATED ALWAYS AS (((_raw_data ->> 'period_end'::text))::integer) STORED,
    period_start integer GENERATED ALWAYS AS (((_raw_data ->> 'period_start'::text))::integer) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    total bigint GENERATED ALWAYS AS (((_raw_data ->> 'total'::text))::bigint) STORED,
    account_country text GENERATED ALWAYS AS ((_raw_data ->> 'account_country'::text)) STORED,
    account_name text GENERATED ALWAYS AS ((_raw_data ->> 'account_name'::text)) STORED,
    account_tax_ids jsonb GENERATED ALWAYS AS ((_raw_data -> 'account_tax_ids'::text)) STORED,
    amount_due bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_due'::text))::bigint) STORED,
    amount_paid bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_paid'::text))::bigint) STORED,
    amount_remaining bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_remaining'::text))::bigint) STORED,
    application_fee_amount bigint GENERATED ALWAYS AS (((_raw_data ->> 'application_fee_amount'::text))::bigint) STORED,
    attempt_count integer GENERATED ALWAYS AS (((_raw_data ->> 'attempt_count'::text))::integer) STORED,
    attempted boolean GENERATED ALWAYS AS (((_raw_data ->> 'attempted'::text))::boolean) STORED,
    billing_reason text GENERATED ALWAYS AS ((_raw_data ->> 'billing_reason'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    custom_fields jsonb GENERATED ALWAYS AS ((_raw_data -> 'custom_fields'::text)) STORED,
    customer_address jsonb GENERATED ALWAYS AS ((_raw_data -> 'customer_address'::text)) STORED,
    customer_email text GENERATED ALWAYS AS ((_raw_data ->> 'customer_email'::text)) STORED,
    customer_name text GENERATED ALWAYS AS ((_raw_data ->> 'customer_name'::text)) STORED,
    customer_phone text GENERATED ALWAYS AS ((_raw_data ->> 'customer_phone'::text)) STORED,
    customer_shipping jsonb GENERATED ALWAYS AS ((_raw_data -> 'customer_shipping'::text)) STORED,
    customer_tax_exempt text GENERATED ALWAYS AS ((_raw_data ->> 'customer_tax_exempt'::text)) STORED,
    customer_tax_ids jsonb GENERATED ALWAYS AS ((_raw_data -> 'customer_tax_ids'::text)) STORED,
    default_tax_rates jsonb GENERATED ALWAYS AS ((_raw_data -> 'default_tax_rates'::text)) STORED,
    discount jsonb GENERATED ALWAYS AS ((_raw_data -> 'discount'::text)) STORED,
    discounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'discounts'::text)) STORED,
    due_date integer GENERATED ALWAYS AS (((_raw_data ->> 'due_date'::text))::integer) STORED,
    ending_balance integer GENERATED ALWAYS AS (((_raw_data ->> 'ending_balance'::text))::integer) STORED,
    footer text GENERATED ALWAYS AS ((_raw_data ->> 'footer'::text)) STORED,
    invoice_pdf text GENERATED ALWAYS AS ((_raw_data ->> 'invoice_pdf'::text)) STORED,
    last_finalization_error jsonb GENERATED ALWAYS AS ((_raw_data -> 'last_finalization_error'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    next_payment_attempt integer GENERATED ALWAYS AS (((_raw_data ->> 'next_payment_attempt'::text))::integer) STORED,
    number text GENERATED ALWAYS AS ((_raw_data ->> 'number'::text)) STORED,
    paid boolean GENERATED ALWAYS AS (((_raw_data ->> 'paid'::text))::boolean) STORED,
    payment_settings jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_settings'::text)) STORED,
    post_payment_credit_notes_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'post_payment_credit_notes_amount'::text))::integer) STORED,
    pre_payment_credit_notes_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'pre_payment_credit_notes_amount'::text))::integer) STORED,
    receipt_number text GENERATED ALWAYS AS ((_raw_data ->> 'receipt_number'::text)) STORED,
    starting_balance integer GENERATED ALWAYS AS (((_raw_data ->> 'starting_balance'::text))::integer) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    status_transitions jsonb GENERATED ALWAYS AS ((_raw_data -> 'status_transitions'::text)) STORED,
    subtotal integer GENERATED ALWAYS AS (((_raw_data ->> 'subtotal'::text))::integer) STORED,
    tax integer GENERATED ALWAYS AS (((_raw_data ->> 'tax'::text))::integer) STORED,
    total_discount_amounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'total_discount_amounts'::text)) STORED,
    total_tax_amounts jsonb GENERATED ALWAYS AS ((_raw_data -> 'total_tax_amounts'::text)) STORED,
    transfer_data jsonb GENERATED ALWAYS AS ((_raw_data -> 'transfer_data'::text)) STORED,
    webhooks_delivered_at integer GENERATED ALWAYS AS (((_raw_data ->> 'webhooks_delivered_at'::text))::integer) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    subscription text GENERATED ALWAYS AS ((_raw_data ->> 'subscription'::text)) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    default_payment_method text GENERATED ALWAYS AS ((_raw_data ->> 'default_payment_method'::text)) STORED,
    default_source text GENERATED ALWAYS AS ((_raw_data ->> 'default_source'::text)) STORED,
    on_behalf_of text GENERATED ALWAYS AS ((_raw_data ->> 'on_behalf_of'::text)) STORED,
    charge text GENERATED ALWAYS AS ((_raw_data ->> 'charge'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.invoices OWNER TO postgres;
CREATE TABLE stripe.payment_intents (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    amount integer GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::integer) STORED,
    amount_capturable integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_capturable'::text))::integer) STORED,
    amount_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'amount_details'::text)) STORED,
    amount_received integer GENERATED ALWAYS AS (((_raw_data ->> 'amount_received'::text))::integer) STORED,
    application text GENERATED ALWAYS AS ((_raw_data ->> 'application'::text)) STORED,
    application_fee_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'application_fee_amount'::text))::integer) STORED,
    automatic_payment_methods text GENERATED ALWAYS AS ((_raw_data ->> 'automatic_payment_methods'::text)) STORED,
    canceled_at integer GENERATED ALWAYS AS (((_raw_data ->> 'canceled_at'::text))::integer) STORED,
    cancellation_reason text GENERATED ALWAYS AS ((_raw_data ->> 'cancellation_reason'::text)) STORED,
    capture_method text GENERATED ALWAYS AS ((_raw_data ->> 'capture_method'::text)) STORED,
    client_secret text GENERATED ALWAYS AS ((_raw_data ->> 'client_secret'::text)) STORED,
    confirmation_method text GENERATED ALWAYS AS ((_raw_data ->> 'confirmation_method'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    invoice text GENERATED ALWAYS AS ((_raw_data ->> 'invoice'::text)) STORED,
    last_payment_error text GENERATED ALWAYS AS ((_raw_data ->> 'last_payment_error'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    next_action text GENERATED ALWAYS AS ((_raw_data ->> 'next_action'::text)) STORED,
    on_behalf_of text GENERATED ALWAYS AS ((_raw_data ->> 'on_behalf_of'::text)) STORED,
    payment_method text GENERATED ALWAYS AS ((_raw_data ->> 'payment_method'::text)) STORED,
    payment_method_options jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_options'::text)) STORED,
    payment_method_types jsonb GENERATED ALWAYS AS ((_raw_data -> 'payment_method_types'::text)) STORED,
    processing text GENERATED ALWAYS AS ((_raw_data ->> 'processing'::text)) STORED,
    receipt_email text GENERATED ALWAYS AS ((_raw_data ->> 'receipt_email'::text)) STORED,
    review text GENERATED ALWAYS AS ((_raw_data ->> 'review'::text)) STORED,
    setup_future_usage text GENERATED ALWAYS AS ((_raw_data ->> 'setup_future_usage'::text)) STORED,
    shipping jsonb GENERATED ALWAYS AS ((_raw_data -> 'shipping'::text)) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    statement_descriptor_suffix text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor_suffix'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    transfer_data jsonb GENERATED ALWAYS AS ((_raw_data -> 'transfer_data'::text)) STORED,
    transfer_group text GENERATED ALWAYS AS ((_raw_data ->> 'transfer_group'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.payment_intents OWNER TO postgres;
CREATE TABLE stripe.payment_methods (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    billing_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'billing_details'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    card jsonb GENERATED ALWAYS AS ((_raw_data -> 'card'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.payment_methods OWNER TO postgres;
CREATE TABLE stripe.payouts (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    date text GENERATED ALWAYS AS ((_raw_data ->> 'date'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    amount bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::bigint) STORED,
    method text GENERATED ALWAYS AS ((_raw_data ->> 'method'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    automatic boolean GENERATED ALWAYS AS (((_raw_data ->> 'automatic'::text))::boolean) STORED,
    recipient text GENERATED ALWAYS AS ((_raw_data ->> 'recipient'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    destination text GENERATED ALWAYS AS ((_raw_data ->> 'destination'::text)) STORED,
    source_type text GENERATED ALWAYS AS ((_raw_data ->> 'source_type'::text)) STORED,
    arrival_date text GENERATED ALWAYS AS ((_raw_data ->> 'arrival_date'::text)) STORED,
    bank_account jsonb GENERATED ALWAYS AS ((_raw_data -> 'bank_account'::text)) STORED,
    failure_code text GENERATED ALWAYS AS ((_raw_data ->> 'failure_code'::text)) STORED,
    transfer_group text GENERATED ALWAYS AS ((_raw_data ->> 'transfer_group'::text)) STORED,
    amount_reversed bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount_reversed'::text))::bigint) STORED,
    failure_message text GENERATED ALWAYS AS ((_raw_data ->> 'failure_message'::text)) STORED,
    source_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'source_transaction'::text)) STORED,
    balance_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'balance_transaction'::text)) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    statement_description text GENERATED ALWAYS AS ((_raw_data ->> 'statement_description'::text)) STORED,
    failure_balance_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'failure_balance_transaction'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.payouts OWNER TO postgres;
CREATE TABLE stripe.plans (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    name text GENERATED ALWAYS AS ((_raw_data ->> 'name'::text)) STORED,
    tiers jsonb GENERATED ALWAYS AS ((_raw_data -> 'tiers'::text)) STORED,
    active boolean GENERATED ALWAYS AS (((_raw_data ->> 'active'::text))::boolean) STORED,
    amount bigint GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::bigint) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    product text GENERATED ALWAYS AS ((_raw_data ->> 'product'::text)) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    "interval" text GENERATED ALWAYS AS ((_raw_data ->> 'interval'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    nickname text GENERATED ALWAYS AS ((_raw_data ->> 'nickname'::text)) STORED,
    tiers_mode text GENERATED ALWAYS AS ((_raw_data ->> 'tiers_mode'::text)) STORED,
    usage_type text GENERATED ALWAYS AS ((_raw_data ->> 'usage_type'::text)) STORED,
    billing_scheme text GENERATED ALWAYS AS ((_raw_data ->> 'billing_scheme'::text)) STORED,
    interval_count bigint GENERATED ALWAYS AS (((_raw_data ->> 'interval_count'::text))::bigint) STORED,
    aggregate_usage text GENERATED ALWAYS AS ((_raw_data ->> 'aggregate_usage'::text)) STORED,
    transform_usage text GENERATED ALWAYS AS ((_raw_data ->> 'transform_usage'::text)) STORED,
    trial_period_days bigint GENERATED ALWAYS AS (((_raw_data ->> 'trial_period_days'::text))::bigint) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    statement_description text GENERATED ALWAYS AS ((_raw_data ->> 'statement_description'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.plans OWNER TO postgres;
CREATE TABLE stripe.prices (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    active boolean GENERATED ALWAYS AS (((_raw_data ->> 'active'::text))::boolean) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    nickname text GENERATED ALWAYS AS ((_raw_data ->> 'nickname'::text)) STORED,
    recurring jsonb GENERATED ALWAYS AS ((_raw_data -> 'recurring'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    unit_amount integer GENERATED ALWAYS AS (((_raw_data ->> 'unit_amount'::text))::integer) STORED,
    billing_scheme text GENERATED ALWAYS AS ((_raw_data ->> 'billing_scheme'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    lookup_key text GENERATED ALWAYS AS ((_raw_data ->> 'lookup_key'::text)) STORED,
    tiers_mode text GENERATED ALWAYS AS ((_raw_data ->> 'tiers_mode'::text)) STORED,
    transform_quantity jsonb GENERATED ALWAYS AS ((_raw_data -> 'transform_quantity'::text)) STORED,
    unit_amount_decimal text GENERATED ALWAYS AS ((_raw_data ->> 'unit_amount_decimal'::text)) STORED,
    product text GENERATED ALWAYS AS ((_raw_data ->> 'product'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.prices OWNER TO postgres;
CREATE TABLE stripe.products (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    active boolean GENERATED ALWAYS AS (((_raw_data ->> 'active'::text))::boolean) STORED,
    default_price text GENERATED ALWAYS AS ((_raw_data ->> 'default_price'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    name text GENERATED ALWAYS AS ((_raw_data ->> 'name'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    images jsonb GENERATED ALWAYS AS ((_raw_data -> 'images'::text)) STORED,
    marketing_features jsonb GENERATED ALWAYS AS ((_raw_data -> 'marketing_features'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    package_dimensions jsonb GENERATED ALWAYS AS ((_raw_data -> 'package_dimensions'::text)) STORED,
    shippable boolean GENERATED ALWAYS AS (((_raw_data ->> 'shippable'::text))::boolean) STORED,
    statement_descriptor text GENERATED ALWAYS AS ((_raw_data ->> 'statement_descriptor'::text)) STORED,
    unit_label text GENERATED ALWAYS AS ((_raw_data ->> 'unit_label'::text)) STORED,
    updated integer GENERATED ALWAYS AS (((_raw_data ->> 'updated'::text))::integer) STORED,
    url text GENERATED ALWAYS AS ((_raw_data ->> 'url'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.products OWNER TO postgres;
CREATE TABLE stripe.refunds (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    amount integer GENERATED ALWAYS AS (((_raw_data ->> 'amount'::text))::integer) STORED,
    balance_transaction text GENERATED ALWAYS AS ((_raw_data ->> 'balance_transaction'::text)) STORED,
    charge text GENERATED ALWAYS AS ((_raw_data ->> 'charge'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    currency text GENERATED ALWAYS AS ((_raw_data ->> 'currency'::text)) STORED,
    destination_details jsonb GENERATED ALWAYS AS ((_raw_data -> 'destination_details'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    reason text GENERATED ALWAYS AS ((_raw_data ->> 'reason'::text)) STORED,
    receipt_number text GENERATED ALWAYS AS ((_raw_data ->> 'receipt_number'::text)) STORED,
    source_transfer_reversal text GENERATED ALWAYS AS ((_raw_data ->> 'source_transfer_reversal'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    transfer_reversal text GENERATED ALWAYS AS ((_raw_data ->> 'transfer_reversal'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.refunds OWNER TO postgres;
CREATE TABLE stripe.reviews (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    billing_zip text GENERATED ALWAYS AS ((_raw_data ->> 'billing_zip'::text)) STORED,
    charge text GENERATED ALWAYS AS ((_raw_data ->> 'charge'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    closed_reason text GENERATED ALWAYS AS ((_raw_data ->> 'closed_reason'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    ip_address text GENERATED ALWAYS AS ((_raw_data ->> 'ip_address'::text)) STORED,
    ip_address_location jsonb GENERATED ALWAYS AS ((_raw_data -> 'ip_address_location'::text)) STORED,
    open boolean GENERATED ALWAYS AS (((_raw_data ->> 'open'::text))::boolean) STORED,
    opened_reason text GENERATED ALWAYS AS ((_raw_data ->> 'opened_reason'::text)) STORED,
    payment_intent text GENERATED ALWAYS AS ((_raw_data ->> 'payment_intent'::text)) STORED,
    reason text GENERATED ALWAYS AS ((_raw_data ->> 'reason'::text)) STORED,
    session text GENERATED ALWAYS AS ((_raw_data ->> 'session'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.reviews OWNER TO postgres;
CREATE TABLE stripe.setup_intents (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    description text GENERATED ALWAYS AS ((_raw_data ->> 'description'::text)) STORED,
    payment_method text GENERATED ALWAYS AS ((_raw_data ->> 'payment_method'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    usage text GENERATED ALWAYS AS ((_raw_data ->> 'usage'::text)) STORED,
    cancellation_reason text GENERATED ALWAYS AS ((_raw_data ->> 'cancellation_reason'::text)) STORED,
    latest_attempt text GENERATED ALWAYS AS ((_raw_data ->> 'latest_attempt'::text)) STORED,
    mandate text GENERATED ALWAYS AS ((_raw_data ->> 'mandate'::text)) STORED,
    single_use_mandate text GENERATED ALWAYS AS ((_raw_data ->> 'single_use_mandate'::text)) STORED,
    on_behalf_of text GENERATED ALWAYS AS ((_raw_data ->> 'on_behalf_of'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.setup_intents OWNER TO postgres;
CREATE TABLE stripe.subscription_items (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    billing_thresholds jsonb GENERATED ALWAYS AS ((_raw_data -> 'billing_thresholds'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    deleted boolean GENERATED ALWAYS AS (((_raw_data ->> 'deleted'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    quantity integer GENERATED ALWAYS AS (((_raw_data ->> 'quantity'::text))::integer) STORED,
    price text GENERATED ALWAYS AS ((_raw_data ->> 'price'::text)) STORED,
    subscription text GENERATED ALWAYS AS ((_raw_data ->> 'subscription'::text)) STORED,
    tax_rates jsonb GENERATED ALWAYS AS ((_raw_data -> 'tax_rates'::text)) STORED,
    current_period_end integer GENERATED ALWAYS AS (((_raw_data ->> 'current_period_end'::text))::integer) STORED,
    current_period_start integer GENERATED ALWAYS AS (((_raw_data ->> 'current_period_start'::text))::integer) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.subscription_items OWNER TO postgres;
CREATE TABLE stripe.subscription_schedules (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    application text GENERATED ALWAYS AS ((_raw_data ->> 'application'::text)) STORED,
    canceled_at integer GENERATED ALWAYS AS (((_raw_data ->> 'canceled_at'::text))::integer) STORED,
    completed_at integer GENERATED ALWAYS AS (((_raw_data ->> 'completed_at'::text))::integer) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    current_phase jsonb GENERATED ALWAYS AS ((_raw_data -> 'current_phase'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    default_settings jsonb GENERATED ALWAYS AS ((_raw_data -> 'default_settings'::text)) STORED,
    end_behavior text GENERATED ALWAYS AS ((_raw_data ->> 'end_behavior'::text)) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    phases jsonb GENERATED ALWAYS AS ((_raw_data -> 'phases'::text)) STORED,
    released_at integer GENERATED ALWAYS AS (((_raw_data ->> 'released_at'::text))::integer) STORED,
    released_subscription text GENERATED ALWAYS AS ((_raw_data ->> 'released_subscription'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    subscription text GENERATED ALWAYS AS ((_raw_data ->> 'subscription'::text)) STORED,
    test_clock text GENERATED ALWAYS AS ((_raw_data ->> 'test_clock'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.subscription_schedules OWNER TO postgres;
CREATE TABLE stripe.subscriptions (
    _updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    cancel_at_period_end boolean GENERATED ALWAYS AS (((_raw_data ->> 'cancel_at_period_end'::text))::boolean) STORED,
    current_period_end integer GENERATED ALWAYS AS (((_raw_data ->> 'current_period_end'::text))::integer) STORED,
    current_period_start integer GENERATED ALWAYS AS (((_raw_data ->> 'current_period_start'::text))::integer) STORED,
    default_payment_method text GENERATED ALWAYS AS ((_raw_data ->> 'default_payment_method'::text)) STORED,
    items jsonb GENERATED ALWAYS AS ((_raw_data -> 'items'::text)) STORED,
    metadata jsonb GENERATED ALWAYS AS ((_raw_data -> 'metadata'::text)) STORED,
    pending_setup_intent text GENERATED ALWAYS AS ((_raw_data ->> 'pending_setup_intent'::text)) STORED,
    pending_update jsonb GENERATED ALWAYS AS ((_raw_data -> 'pending_update'::text)) STORED,
    status text GENERATED ALWAYS AS ((_raw_data ->> 'status'::text)) STORED,
    application_fee_percent double precision GENERATED ALWAYS AS (((_raw_data ->> 'application_fee_percent'::text))::double precision) STORED,
    billing_cycle_anchor integer GENERATED ALWAYS AS (((_raw_data ->> 'billing_cycle_anchor'::text))::integer) STORED,
    billing_thresholds jsonb GENERATED ALWAYS AS ((_raw_data -> 'billing_thresholds'::text)) STORED,
    cancel_at integer GENERATED ALWAYS AS (((_raw_data ->> 'cancel_at'::text))::integer) STORED,
    canceled_at integer GENERATED ALWAYS AS (((_raw_data ->> 'canceled_at'::text))::integer) STORED,
    collection_method text GENERATED ALWAYS AS ((_raw_data ->> 'collection_method'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    days_until_due integer GENERATED ALWAYS AS (((_raw_data ->> 'days_until_due'::text))::integer) STORED,
    default_source text GENERATED ALWAYS AS ((_raw_data ->> 'default_source'::text)) STORED,
    default_tax_rates jsonb GENERATED ALWAYS AS ((_raw_data -> 'default_tax_rates'::text)) STORED,
    discount jsonb GENERATED ALWAYS AS ((_raw_data -> 'discount'::text)) STORED,
    ended_at integer GENERATED ALWAYS AS (((_raw_data ->> 'ended_at'::text))::integer) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    next_pending_invoice_item_invoice integer GENERATED ALWAYS AS (((_raw_data ->> 'next_pending_invoice_item_invoice'::text))::integer) STORED,
    pause_collection jsonb GENERATED ALWAYS AS ((_raw_data -> 'pause_collection'::text)) STORED,
    pending_invoice_item_interval jsonb GENERATED ALWAYS AS ((_raw_data -> 'pending_invoice_item_interval'::text)) STORED,
    start_date integer GENERATED ALWAYS AS (((_raw_data ->> 'start_date'::text))::integer) STORED,
    transfer_data jsonb GENERATED ALWAYS AS ((_raw_data -> 'transfer_data'::text)) STORED,
    trial_end jsonb GENERATED ALWAYS AS ((_raw_data -> 'trial_end'::text)) STORED,
    trial_start jsonb GENERATED ALWAYS AS ((_raw_data -> 'trial_start'::text)) STORED,
    schedule text GENERATED ALWAYS AS ((_raw_data ->> 'schedule'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    latest_invoice text GENERATED ALWAYS AS ((_raw_data ->> 'latest_invoice'::text)) STORED,
    plan text GENERATED ALWAYS AS ((_raw_data ->> 'plan'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.subscriptions OWNER TO postgres;
CREATE TABLE stripe.tax_ids (
    _last_synced_at timestamp with time zone,
    _raw_data jsonb,
    _account_id text NOT NULL,
    object text GENERATED ALWAYS AS ((_raw_data ->> 'object'::text)) STORED,
    country text GENERATED ALWAYS AS ((_raw_data ->> 'country'::text)) STORED,
    customer text GENERATED ALWAYS AS ((_raw_data ->> 'customer'::text)) STORED,
    type text GENERATED ALWAYS AS ((_raw_data ->> 'type'::text)) STORED,
    value text GENERATED ALWAYS AS ((_raw_data ->> 'value'::text)) STORED,
    created integer GENERATED ALWAYS AS (((_raw_data ->> 'created'::text))::integer) STORED,
    livemode boolean GENERATED ALWAYS AS (((_raw_data ->> 'livemode'::text))::boolean) STORED,
    owner jsonb GENERATED ALWAYS AS ((_raw_data -> 'owner'::text)) STORED,
    id text GENERATED ALWAYS AS ((_raw_data ->> 'id'::text)) STORED NOT NULL
);
ALTER TABLE stripe.tax_ids OWNER TO postgres;
ALTER TABLE ONLY public.admin_audit_log ALTER COLUMN id SET DEFAULT nextval('public.admin_audit_log_id_seq'::regclass);
ALTER TABLE ONLY public.admin_audit_log_v2 ALTER COLUMN id SET DEFAULT nextval('public.admin_audit_log_v2_id_seq'::regclass);
ALTER TABLE ONLY public.admin_settings ALTER COLUMN id SET DEFAULT nextval('public.admin_settings_id_seq'::regclass);
ALTER TABLE ONLY public.analytics_events ALTER COLUMN id SET DEFAULT nextval('public.analytics_events_id_seq'::regclass);
ALTER TABLE ONLY public.announcements ALTER COLUMN id SET DEFAULT nextval('public.announcements_id_seq'::regclass);
ALTER TABLE ONLY public.appeals ALTER COLUMN id SET DEFAULT nextval('public.appeals_id_seq'::regclass);
ALTER TABLE ONLY public.badge_catalog ALTER COLUMN id SET DEFAULT nextval('public.badge_catalog_id_seq'::regclass);
ALTER TABLE ONLY public.beacon_likes ALTER COLUMN id SET DEFAULT nextval('public.beacon_likes_id_seq'::regclass);
ALTER TABLE ONLY public.blocked_users ALTER COLUMN id SET DEFAULT nextval('public.blocked_users_id_seq'::regclass);
ALTER TABLE ONLY public.check_ins ALTER COLUMN id SET DEFAULT nextval('public.check_ins_id_seq'::regclass);
ALTER TABLE ONLY public.chip_catalog ALTER COLUMN id SET DEFAULT nextval('public.chip_catalog_id_seq'::regclass);
ALTER TABLE ONLY public.cron_runs ALTER COLUMN id SET DEFAULT nextval('public.cron_runs_id_seq'::regclass);
ALTER TABLE ONLY public.data_anomalies ALTER COLUMN id SET DEFAULT nextval('public.data_anomalies_id_seq'::regclass);
ALTER TABLE ONLY public.direct_messages ALTER COLUMN id SET DEFAULT nextval('public.direct_messages_id_seq'::regclass);
ALTER TABLE ONLY public.events ALTER COLUMN id SET DEFAULT nextval('public.events_id_seq'::regclass);
ALTER TABLE ONLY public.exchange_lines ALTER COLUMN id SET DEFAULT nextval('public.exchange_lines_id_seq'::regclass);
ALTER TABLE ONLY public.exchanges ALTER COLUMN id SET DEFAULT nextval('public.exchanges_id_seq'::regclass);
ALTER TABLE ONLY public.feature_flags ALTER COLUMN id SET DEFAULT nextval('public.feature_flags_id_seq'::regclass);
ALTER TABLE ONLY public.follows ALTER COLUMN id SET DEFAULT nextval('public.follows_id_seq'::regclass);
ALTER TABLE ONLY public.gifts_catalog ALTER COLUMN id SET DEFAULT nextval('public.gifts_catalog_id_seq'::regclass);
ALTER TABLE ONLY public.gifts_transactions ALTER COLUMN id SET DEFAULT nextval('public.gifts_transactions_id_seq'::regclass);
ALTER TABLE ONLY public.guardian_consents ALTER COLUMN id SET DEFAULT nextval('public.guardian_consents_id_seq'::regclass);
ALTER TABLE ONLY public.idempotency_keys ALTER COLUMN id SET DEFAULT nextval('public.idempotency_keys_id_seq'::regclass);
ALTER TABLE ONLY public.match_threads ALTER COLUMN id SET DEFAULT nextval('public.match_threads_id_seq'::regclass);
ALTER TABLE ONLY public.matches ALTER COLUMN id SET DEFAULT nextval('public.matches_id_seq'::regclass);
ALTER TABLE ONLY public.media_tags ALTER COLUMN id SET DEFAULT nextval('public.media_tags_id_seq'::regclass);
ALTER TABLE ONLY public.menu_items ALTER COLUMN id SET DEFAULT nextval('public.menu_items_id_seq'::regclass);
ALTER TABLE ONLY public.menu_sections ALTER COLUMN id SET DEFAULT nextval('public.menu_sections_id_seq'::regclass);
ALTER TABLE ONLY public.menu_versions ALTER COLUMN id SET DEFAULT nextval('public.menu_versions_id_seq'::regclass);
ALTER TABLE ONLY public.message_reactions ALTER COLUMN id SET DEFAULT nextval('public.message_reactions_id_seq'::regclass);
ALTER TABLE ONLY public.message_requests ALTER COLUMN id SET DEFAULT nextval('public.message_requests_id_seq'::regclass);
ALTER TABLE ONLY public.messages ALTER COLUMN id SET DEFAULT nextval('public.messages_id_seq'::regclass);
ALTER TABLE ONLY public.moderation_actions_v2 ALTER COLUMN id SET DEFAULT nextval('public.moderation_actions_v2_id_seq'::regclass);
ALTER TABLE ONLY public.moderation_audit ALTER COLUMN id SET DEFAULT nextval('public.moderation_audit_id_seq'::regclass);
ALTER TABLE ONLY public.moderation_items ALTER COLUMN id SET DEFAULT nextval('public.moderation_items_id_seq'::regclass);
ALTER TABLE ONLY public.moderation_jobs ALTER COLUMN id SET DEFAULT nextval('public.moderation_jobs_id_seq'::regclass);
ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);
ALTER TABLE ONLY public.ops_reservations ALTER COLUMN id SET DEFAULT nextval('public.ops_reservations_id_seq'::regclass);
ALTER TABLE ONLY public.ops_service_requests ALTER COLUMN id SET DEFAULT nextval('public.ops_service_requests_id_seq'::regclass);
ALTER TABLE ONLY public.ops_tables ALTER COLUMN id SET DEFAULT nextval('public.ops_tables_id_seq'::regclass);
ALTER TABLE ONLY public.ops_venue_events ALTER COLUMN id SET DEFAULT nextval('public.ops_venue_events_id_seq'::regclass);
ALTER TABLE ONLY public.order_tickets ALTER COLUMN id SET DEFAULT nextval('public.order_tickets_id_seq'::regclass);
ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN id SET DEFAULT nextval('public.password_reset_tokens_id_seq'::regclass);
ALTER TABLE ONLY public.places ALTER COLUMN id SET DEFAULT nextval('public.places_id_seq'::regclass);
ALTER TABLE ONLY public.purchase_caps ALTER COLUMN id SET DEFAULT nextval('public.purchase_caps_id_seq'::regclass);
ALTER TABLE ONLY public.reactions ALTER COLUMN id SET DEFAULT nextval('public.reactions_id_seq'::regclass);
ALTER TABLE ONLY public.recently_met ALTER COLUMN id SET DEFAULT nextval('public.recently_met_id_seq'::regclass);
ALTER TABLE ONLY public.regional_bulletins ALTER COLUMN id SET DEFAULT nextval('public.regional_bulletins_id_seq'::regclass);
ALTER TABLE ONLY public.remote_flags ALTER COLUMN id SET DEFAULT nextval('public.remote_flags_id_seq'::regclass);
ALTER TABLE ONLY public.reports ALTER COLUMN id SET DEFAULT nextval('public.reports_id_seq'::regclass);
ALTER TABLE ONLY public.reservations ALTER COLUMN id SET DEFAULT nextval('public.reservations_id_seq'::regclass);
ALTER TABLE ONLY public.rollup_daily_revenue ALTER COLUMN id SET DEFAULT nextval('public.rollup_daily_revenue_id_seq'::regclass);
ALTER TABLE ONLY public.rollup_daily_usage ALTER COLUMN id SET DEFAULT nextval('public.rollup_daily_usage_id_seq'::regclass);
ALTER TABLE ONLY public.rsvps ALTER COLUMN id SET DEFAULT nextval('public.rsvps_id_seq'::regclass);
ALTER TABLE ONLY public.service_requests ALTER COLUMN id SET DEFAULT nextval('public.service_requests_id_seq'::regclass);
ALTER TABLE ONLY public.store_products ALTER COLUMN id SET DEFAULT nextval('public.store_products_id_seq'::regclass);
ALTER TABLE ONLY public.store_skus ALTER COLUMN id SET DEFAULT nextval('public.store_skus_id_seq'::regclass);
ALTER TABLE ONLY public.stories ALTER COLUMN id SET DEFAULT nextval('public.stories_id_seq'::regclass);
ALTER TABLE ONLY public.story_reactions ALTER COLUMN id SET DEFAULT nextval('public.story_reactions_id_seq'::regclass);
ALTER TABLE ONLY public.story_replies ALTER COLUMN id SET DEFAULT nextval('public.story_replies_id_seq'::regclass);
ALTER TABLE ONLY public.support_ticket_replies ALTER COLUMN id SET DEFAULT nextval('public.support_ticket_replies_id_seq'::regclass);
ALTER TABLE ONLY public.support_tickets ALTER COLUMN id SET DEFAULT nextval('public.support_tickets_id_seq'::regclass);
ALTER TABLE ONLY public.system_health_snapshots ALTER COLUMN id SET DEFAULT nextval('public.system_health_snapshots_id_seq'::regclass);
ALTER TABLE ONLY public.text_records ALTER COLUMN id SET DEFAULT nextval('public.text_records_id_seq'::regclass);
ALTER TABLE ONLY public.user_badges ALTER COLUMN id SET DEFAULT nextval('public.user_badges_id_seq'::regclass);
ALTER TABLE ONLY public.user_inventory ALTER COLUMN id SET DEFAULT nextval('public.user_inventory_id_seq'::regclass);
ALTER TABLE ONLY public.user_inventory_ledger ALTER COLUMN id SET DEFAULT nextval('public.user_inventory_ledger_id_seq'::regclass);
ALTER TABLE ONLY public.user_media ALTER COLUMN id SET DEFAULT nextval('public.user_media_id_seq'::regclass);
ALTER TABLE ONLY public.user_professional_badges ALTER COLUMN id SET DEFAULT nextval('public.user_professional_badges_id_seq'::regclass);
ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);
ALTER TABLE ONLY public.venue_badge_listings ALTER COLUMN id SET DEFAULT nextval('public.venue_badge_listings_id_seq'::regclass);
ALTER TABLE ONLY public.venue_boost_events ALTER COLUMN id SET DEFAULT nextval('public.venue_boost_events_id_seq'::regclass);
ALTER TABLE ONLY public.venue_boost_packages ALTER COLUMN id SET DEFAULT nextval('public.venue_boost_packages_id_seq'::regclass);
ALTER TABLE ONLY public.venue_boosts ALTER COLUMN id SET DEFAULT nextval('public.venue_boosts_id_seq'::regclass);
ALTER TABLE ONLY public.venue_entities ALTER COLUMN id SET DEFAULT nextval('public.venue_entities_id_seq'::regclass);
ALTER TABLE ONLY public.venue_entitlements ALTER COLUMN id SET DEFAULT nextval('public.venue_entitlements_id_seq'::regclass);
ALTER TABLE ONLY public.venue_events ALTER COLUMN id SET DEFAULT nextval('public.venue_events_id_seq'::regclass);
ALTER TABLE ONLY public.venue_follows ALTER COLUMN id SET DEFAULT nextval('public.venue_follows_id_seq'::regclass);
ALTER TABLE ONLY public.venue_invites ALTER COLUMN id SET DEFAULT nextval('public.venue_invites_id_seq'::regclass);
ALTER TABLE ONLY public.venue_likes ALTER COLUMN id SET DEFAULT nextval('public.venue_likes_id_seq'::regclass);
ALTER TABLE ONLY public.venue_media ALTER COLUMN id SET DEFAULT nextval('public.venue_media_id_seq'::regclass);
ALTER TABLE ONLY public.venue_members ALTER COLUMN id SET DEFAULT nextval('public.venue_members_id_seq'::regclass);
ALTER TABLE ONLY public.venue_ops_configs ALTER COLUMN id SET DEFAULT nextval('public.venue_ops_configs_id_seq'::regclass);
ALTER TABLE ONLY public.venue_ops_reservations ALTER COLUMN id SET DEFAULT nextval('public.venue_ops_reservations_id_seq'::regclass);
ALTER TABLE ONLY public.venue_orders ALTER COLUMN id SET DEFAULT nextval('public.venue_orders_id_seq'::regclass);
ALTER TABLE ONLY public.venue_service_toggles ALTER COLUMN id SET DEFAULT nextval('public.venue_service_toggles_id_seq'::regclass);
ALTER TABLE ONLY public.venue_tables ALTER COLUMN id SET DEFAULT nextval('public.venue_tables_id_seq'::regclass);
ALTER TABLE ONLY public.venue_team_members ALTER COLUMN id SET DEFAULT nextval('public.venue_team_members_id_seq'::regclass);
ALTER TABLE ONLY public.venues ALTER COLUMN id SET DEFAULT nextval('public.venues_id_seq'::regclass);
ALTER TABLE ONLY public.vibe_timeseries ALTER COLUMN id SET DEFAULT nextval('public.vibe_timeseries_id_seq'::regclass);
ALTER TABLE ONLY public.waitlist_entries ALTER COLUMN id SET DEFAULT nextval('public.waitlist_entries_id_seq'::regclass);
ALTER TABLE ONLY public.wallet_ledger ALTER COLUMN id SET DEFAULT nextval('public.wallet_ledger_id_seq'::regclass);
ALTER TABLE ONLY public.wallets ALTER COLUMN id SET DEFAULT nextval('public.wallets_id_seq'::regclass);
ALTER TABLE ONLY stripe._sync_status ALTER COLUMN id SET DEFAULT nextval('stripe._sync_status_id_seq'::regclass);
ALTER TABLE ONLY public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.admin_audit_log_v2
    ADD CONSTRAINT admin_audit_log_v2_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.admin_settings
    ADD CONSTRAINT admin_settings_key_unique UNIQUE (key);
ALTER TABLE ONLY public.admin_settings
    ADD CONSTRAINT admin_settings_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.analytics_events
    ADD CONSTRAINT analytics_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.appeals
    ADD CONSTRAINT appeals_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.badge_catalog
    ADD CONSTRAINT badge_catalog_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.badge_catalog
    ADD CONSTRAINT badge_catalog_slug_unique UNIQUE (slug);
ALTER TABLE ONLY public.beacon_likes
    ADD CONSTRAINT beacon_likes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.blocked_users
    ADD CONSTRAINT blocked_users_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.check_ins
    ADD CONSTRAINT check_ins_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.chip_catalog
    ADD CONSTRAINT chip_catalog_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.cron_job_state
    ADD CONSTRAINT cron_job_state_pkey PRIMARY KEY (job_key);
ALTER TABLE ONLY public.cron_runs
    ADD CONSTRAINT cron_runs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.data_anomalies
    ADD CONSTRAINT data_anomalies_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exchange_lines
    ADD CONSTRAINT exchange_lines_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exchanges
    ADD CONSTRAINT exchanges_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_key_unique UNIQUE (key);
ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.gifts_catalog
    ADD CONSTRAINT gifts_catalog_gift_id_unique UNIQUE (gift_id);
ALTER TABLE ONLY public.gifts_catalog
    ADD CONSTRAINT gifts_catalog_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.gifts_transactions
    ADD CONSTRAINT gifts_transactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.guardian_consents
    ADD CONSTRAINT guardian_consents_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.idempotency_keys
    ADD CONSTRAINT idempotency_keys_key_unique UNIQUE (key);
ALTER TABLE ONLY public.idempotency_keys
    ADD CONSTRAINT idempotency_keys_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.match_threads
    ADD CONSTRAINT match_threads_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.media_tags
    ADD CONSTRAINT media_tags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.menu_items
    ADD CONSTRAINT menu_items_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.menu_sections
    ADD CONSTRAINT menu_sections_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.menu_versions
    ADD CONSTRAINT menu_versions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.message_reactions
    ADD CONSTRAINT message_reactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.message_requests
    ADD CONSTRAINT message_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.moderation_actions_v2
    ADD CONSTRAINT moderation_actions_v2_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.moderation_audit
    ADD CONSTRAINT moderation_audit_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.moderation_items
    ADD CONSTRAINT moderation_items_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.moderation_jobs
    ADD CONSTRAINT moderation_jobs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.ops_reservations
    ADD CONSTRAINT ops_reservations_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.ops_service_requests
    ADD CONSTRAINT ops_service_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.ops_tables
    ADD CONSTRAINT ops_tables_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.ops_venue_events
    ADD CONSTRAINT ops_venue_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.order_tickets
    ADD CONSTRAINT order_tickets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.places
    ADD CONSTRAINT places_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.places
    ADD CONSTRAINT places_place_id_unique UNIQUE (place_id);
ALTER TABLE ONLY public.purchase_caps
    ADD CONSTRAINT purchase_caps_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.reactions
    ADD CONSTRAINT reactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.recently_met
    ADD CONSTRAINT recently_met_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.regional_bulletins
    ADD CONSTRAINT regional_bulletins_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.remote_flags
    ADD CONSTRAINT remote_flags_key_unique UNIQUE (key);
ALTER TABLE ONLY public.remote_flags
    ADD CONSTRAINT remote_flags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.reservations
    ADD CONSTRAINT reservations_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.rollup_daily_revenue
    ADD CONSTRAINT rollup_daily_revenue_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.rollup_daily_usage
    ADD CONSTRAINT rollup_daily_usage_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.rsvps
    ADD CONSTRAINT rsvps_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.service_requests
    ADD CONSTRAINT service_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (sid);
ALTER TABLE ONLY public.store_products
    ADD CONSTRAINT store_products_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.store_products
    ADD CONSTRAINT store_products_slug_unique UNIQUE (slug);
ALTER TABLE ONLY public.store_skus
    ADD CONSTRAINT store_skus_code_unique UNIQUE (code);
ALTER TABLE ONLY public.store_skus
    ADD CONSTRAINT store_skus_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.stories
    ADD CONSTRAINT stories_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.story_reactions
    ADD CONSTRAINT story_reactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.story_replies
    ADD CONSTRAINT story_replies_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.support_ticket_replies
    ADD CONSTRAINT support_ticket_replies_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.system_health_snapshots
    ADD CONSTRAINT system_health_snapshots_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.text_records
    ADD CONSTRAINT text_records_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_badge_case
    ADD CONSTRAINT user_badge_case_pkey PRIMARY KEY (user_id);
ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_inventory_ledger
    ADD CONSTRAINT user_inventory_ledger_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_inventory
    ADD CONSTRAINT user_inventory_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_media
    ADD CONSTRAINT user_media_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_professional_badges
    ADD CONSTRAINT user_professional_badges_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_strikes
    ADD CONSTRAINT user_strikes_pkey PRIMARY KEY (user_id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_unique UNIQUE (username);
ALTER TABLE ONLY public.venue_badge_listings
    ADD CONSTRAINT venue_badge_listings_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_boost_events
    ADD CONSTRAINT venue_boost_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_boost_packages
    ADD CONSTRAINT venue_boost_packages_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_boost_packages
    ADD CONSTRAINT venue_boost_packages_sku_unique UNIQUE (sku);
ALTER TABLE ONLY public.venue_boosts
    ADD CONSTRAINT venue_boosts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_entities
    ADD CONSTRAINT venue_entities_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_entitlements
    ADD CONSTRAINT venue_entitlements_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_events
    ADD CONSTRAINT venue_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_follows
    ADD CONSTRAINT venue_follows_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_invites
    ADD CONSTRAINT venue_invites_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_likes
    ADD CONSTRAINT venue_likes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_media
    ADD CONSTRAINT venue_media_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_members
    ADD CONSTRAINT venue_members_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_ops_configs
    ADD CONSTRAINT venue_ops_configs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_ops_configs
    ADD CONSTRAINT venue_ops_configs_venue_id_unique UNIQUE (venue_id);
ALTER TABLE ONLY public.venue_ops_reservations
    ADD CONSTRAINT venue_ops_reservations_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_orders
    ADD CONSTRAINT venue_orders_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_service_toggles
    ADD CONSTRAINT venue_service_toggles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_service_toggles
    ADD CONSTRAINT venue_service_toggles_venue_id_unique UNIQUE (venue_id);
ALTER TABLE ONLY public.venue_tables
    ADD CONSTRAINT venue_tables_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venue_team_members
    ADD CONSTRAINT venue_team_members_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.venues
    ADD CONSTRAINT venues_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.vibe_timeseries
    ADD CONSTRAINT vibe_timeseries_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.waitlist_entries
    ADD CONSTRAINT waitlist_entries_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.wallet_ledger
    ADD CONSTRAINT wallet_ledger_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.wallets
    ADD CONSTRAINT wallets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.wallets
    ADD CONSTRAINT wallets_user_id_unique UNIQUE (user_id);
ALTER TABLE ONLY stripe._migrations
    ADD CONSTRAINT _migrations_name_key UNIQUE (name);
ALTER TABLE ONLY stripe._migrations
    ADD CONSTRAINT _migrations_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe._sync_status
    ADD CONSTRAINT _sync_status_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe._sync_status
    ADD CONSTRAINT _sync_status_resource_account_key UNIQUE (resource, account_id);
ALTER TABLE ONLY stripe.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.active_entitlements
    ADD CONSTRAINT active_entitlements_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.charges
    ADD CONSTRAINT charges_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.checkout_session_line_items
    ADD CONSTRAINT checkout_session_line_items_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.checkout_sessions
    ADD CONSTRAINT checkout_sessions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.coupons
    ADD CONSTRAINT coupons_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.credit_notes
    ADD CONSTRAINT credit_notes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.disputes
    ADD CONSTRAINT disputes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.early_fraud_warnings
    ADD CONSTRAINT early_fraud_warnings_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.features
    ADD CONSTRAINT features_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe._managed_webhooks
    ADD CONSTRAINT managed_webhooks_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe._managed_webhooks
    ADD CONSTRAINT managed_webhooks_url_account_unique UNIQUE (url, account_id);
ALTER TABLE ONLY stripe.payment_intents
    ADD CONSTRAINT payment_intents_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.payment_methods
    ADD CONSTRAINT payment_methods_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.payouts
    ADD CONSTRAINT payouts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.prices
    ADD CONSTRAINT prices_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.refunds
    ADD CONSTRAINT refunds_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.setup_intents
    ADD CONSTRAINT setup_intents_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.subscription_items
    ADD CONSTRAINT subscription_items_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.subscription_schedules
    ADD CONSTRAINT subscription_schedules_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY stripe.tax_ids
    ADD CONSTRAINT tax_ids_pkey PRIMARY KEY (id);
CREATE INDEX "IDX_session_expire" ON public.session USING btree (expire);
CREATE UNIQUE INDEX follows_unique_pair ON public.follows USING btree (follower_id, following_id);
CREATE UNIQUE INDEX media_tags_media_user_idx ON public.media_tags USING btree (media_id, tagged_user_id);
CREATE UNIQUE INDEX user_badges_user_badge_idx ON public.user_badges USING btree (user_id, badge_key);
CREATE UNIQUE INDEX user_inventory_user_sku_idx ON public.user_inventory USING btree (user_id, sku_id);
CREATE UNIQUE INDEX venue_entities_place_id_idx ON public.venue_entities USING btree (place_id);
CREATE UNIQUE INDEX venue_entities_venue_id_idx ON public.venue_entities USING btree (venue_id);
CREATE UNIQUE INDEX venue_follows_unique_idx ON public.venue_follows USING btree (follower_type, follower_id, followee_type, followee_id);
CREATE UNIQUE INDEX active_entitlements_lookup_key_key ON stripe.active_entitlements USING btree (lookup_key) WHERE (lookup_key IS NOT NULL);
CREATE UNIQUE INDEX features_lookup_key_key ON stripe.features USING btree (lookup_key) WHERE (lookup_key IS NOT NULL);
CREATE INDEX idx_accounts_api_key_hashes ON stripe.accounts USING gin (api_key_hashes);
CREATE INDEX idx_accounts_business_name ON stripe.accounts USING btree (business_name);
CREATE INDEX idx_sync_status_resource_account ON stripe._sync_status USING btree (resource, account_id);
CREATE INDEX stripe_active_entitlements_customer_idx ON stripe.active_entitlements USING btree (customer);
CREATE INDEX stripe_active_entitlements_feature_idx ON stripe.active_entitlements USING btree (feature);
CREATE INDEX stripe_checkout_session_line_items_price_idx ON stripe.checkout_session_line_items USING btree (price);
CREATE INDEX stripe_checkout_session_line_items_session_idx ON stripe.checkout_session_line_items USING btree (checkout_session);
CREATE INDEX stripe_checkout_sessions_customer_idx ON stripe.checkout_sessions USING btree (customer);
CREATE INDEX stripe_checkout_sessions_invoice_idx ON stripe.checkout_sessions USING btree (invoice);
CREATE INDEX stripe_checkout_sessions_payment_intent_idx ON stripe.checkout_sessions USING btree (payment_intent);
CREATE INDEX stripe_checkout_sessions_subscription_idx ON stripe.checkout_sessions USING btree (subscription);
CREATE INDEX stripe_credit_notes_customer_idx ON stripe.credit_notes USING btree (customer);
CREATE INDEX stripe_credit_notes_invoice_idx ON stripe.credit_notes USING btree (invoice);
CREATE INDEX stripe_dispute_created_idx ON stripe.disputes USING btree (created);
CREATE INDEX stripe_early_fraud_warnings_charge_idx ON stripe.early_fraud_warnings USING btree (charge);
CREATE INDEX stripe_early_fraud_warnings_payment_intent_idx ON stripe.early_fraud_warnings USING btree (payment_intent);
CREATE INDEX stripe_invoices_customer_idx ON stripe.invoices USING btree (customer);
CREATE INDEX stripe_invoices_subscription_idx ON stripe.invoices USING btree (subscription);
CREATE INDEX stripe_managed_webhooks_enabled_idx ON stripe._managed_webhooks USING btree (enabled);
CREATE INDEX stripe_managed_webhooks_status_idx ON stripe._managed_webhooks USING btree (status);
CREATE INDEX stripe_payment_intents_customer_idx ON stripe.payment_intents USING btree (customer);
CREATE INDEX stripe_payment_intents_invoice_idx ON stripe.payment_intents USING btree (invoice);
CREATE INDEX stripe_payment_methods_customer_idx ON stripe.payment_methods USING btree (customer);
CREATE INDEX stripe_refunds_charge_idx ON stripe.refunds USING btree (charge);
CREATE INDEX stripe_refunds_payment_intent_idx ON stripe.refunds USING btree (payment_intent);
CREATE INDEX stripe_reviews_charge_idx ON stripe.reviews USING btree (charge);
CREATE INDEX stripe_reviews_payment_intent_idx ON stripe.reviews USING btree (payment_intent);
CREATE INDEX stripe_setup_intents_customer_idx ON stripe.setup_intents USING btree (customer);
CREATE INDEX stripe_tax_ids_customer_idx ON stripe.tax_ids USING btree (customer);
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe._managed_webhooks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_metadata();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe._sync_status FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_metadata();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.active_entitlements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.charges FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.checkout_session_line_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.checkout_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.coupons FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.disputes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.early_fraud_warnings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.events FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.features FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.invoices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.payouts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.prices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.refunds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.reviews FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON stripe.subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE ONLY stripe.active_entitlements
    ADD CONSTRAINT fk_active_entitlements_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.charges
    ADD CONSTRAINT fk_charges_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.checkout_session_line_items
    ADD CONSTRAINT fk_checkout_session_line_items_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.checkout_sessions
    ADD CONSTRAINT fk_checkout_sessions_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.credit_notes
    ADD CONSTRAINT fk_credit_notes_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.customers
    ADD CONSTRAINT fk_customers_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.disputes
    ADD CONSTRAINT fk_disputes_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.early_fraud_warnings
    ADD CONSTRAINT fk_early_fraud_warnings_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.features
    ADD CONSTRAINT fk_features_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.invoices
    ADD CONSTRAINT fk_invoices_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe._managed_webhooks
    ADD CONSTRAINT fk_managed_webhooks_account FOREIGN KEY (account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.payment_intents
    ADD CONSTRAINT fk_payment_intents_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.payment_methods
    ADD CONSTRAINT fk_payment_methods_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.plans
    ADD CONSTRAINT fk_plans_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.prices
    ADD CONSTRAINT fk_prices_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.products
    ADD CONSTRAINT fk_products_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.refunds
    ADD CONSTRAINT fk_refunds_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.reviews
    ADD CONSTRAINT fk_reviews_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.setup_intents
    ADD CONSTRAINT fk_setup_intents_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.subscription_items
    ADD CONSTRAINT fk_subscription_items_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.subscription_schedules
    ADD CONSTRAINT fk_subscription_schedules_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.subscriptions
    ADD CONSTRAINT fk_subscriptions_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe._sync_status
    ADD CONSTRAINT fk_sync_status_account FOREIGN KEY (account_id) REFERENCES stripe.accounts(id);
ALTER TABLE ONLY stripe.tax_ids
    ADD CONSTRAINT fk_tax_ids_account FOREIGN KEY (_account_id) REFERENCES stripe.accounts(id);
