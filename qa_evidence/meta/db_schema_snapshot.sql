--
-- PostgreSQL database dump
--

\restrict caCSWqmpA9ZK1ooZONLEwybLHQHScrglJFNxfOeXWp5iH1Yza7CsZxHxA1tIdiq

-- Dumped from database version 16.10
-- Dumped by pg_dump version 16.10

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

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: beacon_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beacon_likes (
    id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    mode text NOT NULL,
    action text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: beacon_likes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.beacon_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: beacon_likes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.beacon_likes_id_seq OWNED BY public.beacon_likes.id;


--
-- Name: check_ins; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: check_ins_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.check_ins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: check_ins_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.check_ins_id_seq OWNED BY public.check_ins.id;


--
-- Name: direct_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.direct_messages (
    id integer NOT NULL,
    from_user_id integer NOT NULL,
    to_user_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    read boolean DEFAULT false,
    reactions text
);


--
-- Name: direct_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.direct_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: direct_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.direct_messages_id_seq OWNED BY public.direct_messages.id;


--
-- Name: feature_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feature_flags (
    id integer NOT NULL,
    key text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    description text,
    updated_at timestamp without time zone DEFAULT now(),
    updated_by integer
);


--
-- Name: feature_flags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.feature_flags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: feature_flags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.feature_flags_id_seq OWNED BY public.feature_flags.id;


--
-- Name: follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.follows (
    id integer NOT NULL,
    follower_id integer NOT NULL,
    following_id integer NOT NULL,
    status text DEFAULT 'approved'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: follows_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.follows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: follows_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.follows_id_seq OWNED BY public.follows.id;


--
-- Name: guardian_consents; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: guardian_consents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.guardian_consents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: guardian_consents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.guardian_consents_id_seq OWNED BY public.guardian_consents.id;


--
-- Name: match_threads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.match_threads (
    id integer NOT NULL,
    match_id integer NOT NULL,
    user_a integer NOT NULL,
    user_b integer NOT NULL,
    mode text NOT NULL,
    last_message_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: match_threads_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.match_threads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: match_threads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.match_threads_id_seq OWNED BY public.match_threads.id;


--
-- Name: matches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.matches (
    id integer NOT NULL,
    user_id_1 integer NOT NULL,
    user_id_2 integer NOT NULL,
    status text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    mode text DEFAULT 'dating'::text,
    updated_at timestamp without time zone DEFAULT now()
);


--
-- Name: matches_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.matches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: matches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.matches_id_seq OWNED BY public.matches.id;


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id integer NOT NULL,
    venue_id integer NOT NULL,
    sender_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    reactions text
);


--
-- Name: messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.messages_id_seq OWNED BY public.messages.id;


--
-- Name: moderation_items; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: moderation_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.moderation_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: moderation_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.moderation_items_id_seq OWNED BY public.moderation_items.id;


--
-- Name: moderation_jobs; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: moderation_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.moderation_jobs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: moderation_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.moderation_jobs_id_seq OWNED BY public.moderation_jobs.id;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reactions (
    id integer NOT NULL,
    from_user_id text NOT NULL,
    to_user_id integer NOT NULL,
    type text NOT NULL,
    venue_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: reactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reactions_id_seq OWNED BY public.reactions.id;


--
-- Name: remote_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.remote_flags (
    id integer NOT NULL,
    key text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    updated_at timestamp without time zone DEFAULT now(),
    updated_by integer
);


--
-- Name: remote_flags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.remote_flags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: remote_flags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.remote_flags_id_seq OWNED BY public.remote_flags.id;


--
-- Name: reports; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: reports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reports_id_seq OWNED BY public.reports.id;


--
-- Name: store_products; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: store_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.store_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: store_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.store_products_id_seq OWNED BY public.store_products.id;


--
-- Name: store_skus; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: store_skus_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.store_skus_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: store_skus_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.store_skus_id_seq OWNED BY public.store_skus.id;


--
-- Name: stories; Type: TABLE; Schema: public; Owner: -
--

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
    flagged_count integer DEFAULT 0 NOT NULL
);


--
-- Name: stories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.stories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: stories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.stories_id_seq OWNED BY public.stories.id;


--
-- Name: user_media; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: user_media_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_media_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_media_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_media_id_seq OWNED BY public.user_media.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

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
    follower_approval_required boolean DEFAULT false,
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
    adult_age_verified_at timestamp without time zone
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: venue_media; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: venue_media_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.venue_media_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: venue_media_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.venue_media_id_seq OWNED BY public.venue_media.id;


--
-- Name: wallet_ledger; Type: TABLE; Schema: public; Owner: -
--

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


--
-- Name: wallet_ledger_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.wallet_ledger_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: wallet_ledger_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.wallet_ledger_id_seq OWNED BY public.wallet_ledger.id;


--
-- Name: wallets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wallets (
    id integer NOT NULL,
    user_id integer NOT NULL,
    balance integer DEFAULT 0 NOT NULL,
    lifetime_earned integer DEFAULT 0 NOT NULL,
    lifetime_spent integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


--
-- Name: wallets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.wallets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: wallets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.wallets_id_seq OWNED BY public.wallets.id;


--
-- Name: beacon_likes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beacon_likes ALTER COLUMN id SET DEFAULT nextval('public.beacon_likes_id_seq'::regclass);


--
-- Name: check_ins id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.check_ins ALTER COLUMN id SET DEFAULT nextval('public.check_ins_id_seq'::regclass);


--
-- Name: direct_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages ALTER COLUMN id SET DEFAULT nextval('public.direct_messages_id_seq'::regclass);


--
-- Name: feature_flags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags ALTER COLUMN id SET DEFAULT nextval('public.feature_flags_id_seq'::regclass);


--
-- Name: follows id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follows ALTER COLUMN id SET DEFAULT nextval('public.follows_id_seq'::regclass);


--
-- Name: guardian_consents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guardian_consents ALTER COLUMN id SET DEFAULT nextval('public.guardian_consents_id_seq'::regclass);


--
-- Name: match_threads id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_threads ALTER COLUMN id SET DEFAULT nextval('public.match_threads_id_seq'::regclass);


--
-- Name: matches id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches ALTER COLUMN id SET DEFAULT nextval('public.matches_id_seq'::regclass);


--
-- Name: messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages ALTER COLUMN id SET DEFAULT nextval('public.messages_id_seq'::regclass);


--
-- Name: moderation_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_items ALTER COLUMN id SET DEFAULT nextval('public.moderation_items_id_seq'::regclass);


--
-- Name: moderation_jobs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_jobs ALTER COLUMN id SET DEFAULT nextval('public.moderation_jobs_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: reactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reactions ALTER COLUMN id SET DEFAULT nextval('public.reactions_id_seq'::regclass);


--
-- Name: remote_flags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_flags ALTER COLUMN id SET DEFAULT nextval('public.remote_flags_id_seq'::regclass);


--
-- Name: reports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports ALTER COLUMN id SET DEFAULT nextval('public.reports_id_seq'::regclass);


--
-- Name: store_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_products ALTER COLUMN id SET DEFAULT nextval('public.store_products_id_seq'::regclass);


--
-- Name: store_skus id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_skus ALTER COLUMN id SET DEFAULT nextval('public.store_skus_id_seq'::regclass);


--
-- Name: stories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stories ALTER COLUMN id SET DEFAULT nextval('public.stories_id_seq'::regclass);


--
-- Name: user_media id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_media ALTER COLUMN id SET DEFAULT nextval('public.user_media_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: venue_media id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.venue_media ALTER COLUMN id SET DEFAULT nextval('public.venue_media_id_seq'::regclass);


--
-- Name: wallet_ledger id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_ledger ALTER COLUMN id SET DEFAULT nextval('public.wallet_ledger_id_seq'::regclass);


--
-- Name: wallets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallets ALTER COLUMN id SET DEFAULT nextval('public.wallets_id_seq'::regclass);


--
-- Name: beacon_likes beacon_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beacon_likes
    ADD CONSTRAINT beacon_likes_pkey PRIMARY KEY (id);


--
-- Name: check_ins check_ins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.check_ins
    ADD CONSTRAINT check_ins_pkey PRIMARY KEY (id);


--
-- Name: direct_messages direct_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_pkey PRIMARY KEY (id);


--
-- Name: feature_flags feature_flags_key_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_key_unique UNIQUE (key);


--
-- Name: feature_flags feature_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (id);


--
-- Name: follows follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follows
    ADD CONSTRAINT follows_pkey PRIMARY KEY (id);


--
-- Name: guardian_consents guardian_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guardian_consents
    ADD CONSTRAINT guardian_consents_pkey PRIMARY KEY (id);


--
-- Name: match_threads match_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.match_threads
    ADD CONSTRAINT match_threads_pkey PRIMARY KEY (id);


--
-- Name: matches matches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: moderation_items moderation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_items
    ADD CONSTRAINT moderation_items_pkey PRIMARY KEY (id);


--
-- Name: moderation_jobs moderation_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_jobs
    ADD CONSTRAINT moderation_jobs_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: reactions reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reactions
    ADD CONSTRAINT reactions_pkey PRIMARY KEY (id);


--
-- Name: remote_flags remote_flags_key_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_flags
    ADD CONSTRAINT remote_flags_key_unique UNIQUE (key);


--
-- Name: remote_flags remote_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remote_flags
    ADD CONSTRAINT remote_flags_pkey PRIMARY KEY (id);


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);


--
-- Name: store_products store_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_products
    ADD CONSTRAINT store_products_pkey PRIMARY KEY (id);


--
-- Name: store_products store_products_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_products
    ADD CONSTRAINT store_products_slug_unique UNIQUE (slug);


--
-- Name: store_skus store_skus_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_skus
    ADD CONSTRAINT store_skus_code_unique UNIQUE (code);


--
-- Name: store_skus store_skus_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_skus
    ADD CONSTRAINT store_skus_pkey PRIMARY KEY (id);


--
-- Name: stories stories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stories
    ADD CONSTRAINT stories_pkey PRIMARY KEY (id);


--
-- Name: user_media user_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_media
    ADD CONSTRAINT user_media_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_unique UNIQUE (username);


--
-- Name: venue_media venue_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.venue_media
    ADD CONSTRAINT venue_media_pkey PRIMARY KEY (id);


--
-- Name: wallet_ledger wallet_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_ledger
    ADD CONSTRAINT wallet_ledger_pkey PRIMARY KEY (id);


--
-- Name: wallets wallets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallets
    ADD CONSTRAINT wallets_pkey PRIMARY KEY (id);


--
-- Name: wallets wallets_user_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallets
    ADD CONSTRAINT wallets_user_id_unique UNIQUE (user_id);


--
-- Name: follows_unique_pair; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX follows_unique_pair ON public.follows USING btree (follower_id, following_id);


--
-- Name: idx_matches_unique_pair_mode; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_matches_unique_pair_mode ON public.matches USING btree (LEAST(user_id_1, user_id_2), GREATEST(user_id_1, user_id_2), mode);


--
-- PostgreSQL database dump complete
--

\unrestrict caCSWqmpA9ZK1ooZONLEwybLHQHScrglJFNxfOeXWp5iH1Yza7CsZxHxA1tIdiq

