-- 누니 가락 초기 스키마. 운영자 보정값(*_edit)은 재수집이 절대 덮어쓰지 않는다.
create table instruments (
  slug text primary key, name text not null, gk_codes text[] not null default '{}', aliases text[] not null default '{}',
  family text not null, tagline text not null, intro text not null, photo text not null, sort int not null default 100
);
create table techniques (
  slug text primary key, gk_code text unique, name text not null, short text not null, listen_for text not null,
  aliases text[] not null default '{}', sort int not null default 100
);
create table rights (
  id bigserial primary key, source text not null, external_id text not null, provider text not null, creator text,
  source_url text not null, source_year text, license_code text, license_name text, evidence_url text, evidence_note text,
  checked_at timestamptz, checked_by text, allow_play boolean not null default false, allow_process boolean not null default false,
  allow_download boolean not null default false, processing_log text, unique (source, external_id)
);
create table audio (
  audio_no text primary key, source text not null, external_id text not null, title_raw text not null, title_edit text,
  piece text not null default '', item_title text, classification text, inst_code text, inst_name text, jangdan_code text, jangdan_name text, tori_code text, bpm numeric, source_updated_at timestamptz,
  instrument_slug text references instruments(slug), caption_raw text, caption_edit text,
  duration numeric, media_state text not null default 'metadata' check (media_state in ('metadata','original','ready','failed')),
  publish_state text not null default 'held' check (publish_state in ('held','published','withdrawn')),
  withdraw_reason text, right_id bigint references rights(id), original_sha256 text, original_size bigint, media_version int not null default 0,
  search text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (source, external_id)
);
create index audio_instrument on audio(instrument_slug, publish_state);
create table audio_files (
  audio_no text not null references audio(audio_no) on delete cascade, kind text not null check (kind in ('original','opus','aac','analysis','label')),
  path text not null, sha256 text not null, size bigint not null, mime text not null, offset_ms numeric, created_at timestamptz not null default now(),
  primary key (audio_no, kind)
);
create table segments (
  segment_id text primary key, audio_no text not null references audio(audio_no) on delete cascade, segment_type text not null,
  gk_code text, code_name text, start_sec numeric not null, end_sec numeric not null, review_status text, annotation_version text,
  state text not null default 'ok' check (state in ('ok','review','missing')), state_reason text,
  start_edit numeric, end_edit numeric, note_edit text, updated_at timestamptz not null default now()
);
create index segments_audio on segments(audio_no, start_sec);
create index segments_code on segments(gk_code);
create table captions (
  caption_id text primary key, audio_no text not null references audio(audio_no) on delete cascade,
  caption_type text not null, lang text, text text not null, version text
);
create table audio_emotions (
  audio_no text not null references audio(audio_no) on delete cascade, gk_code text not null, code_name text not null,
  select_count int not null, version text, primary key (audio_no, gk_code)
);
create table playlists (
  slug text primary key, youtube_id text unique not null, title text not null, blurb text not null default '', source_title text,
  channel_title text, channel_url text, instrument_slugs text[] not null default '{}', genres text[] not null default '{}', moods text[] not null default '{}',
  state text not null default 'draft' check (state in ('draft','published','withdrawn')), sort int not null default 100,
  verify_method text, checked_at timestamptz, item_count int, last_error text, managed boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table playlist_items (
  playlist_slug text not null references playlists(slug) on delete cascade, position int not null, video_id text not null,
  youtube_item_id text, title text not null, title_edit text, channel_title text, duration_sec int,
  availability text not null default 'unknown' check (availability in ('ok','private','deleted','blocked','unknown')), embeddable boolean,
  note text, featured boolean not null default false, checked_at timestamptz, primary key (playlist_slug, position)
);
create table sync_runs (
  id bigserial primary key, playlist_slug text references playlists(slug) on delete cascade, direction text not null, state text not null,
  plan jsonb, before_ids text[], after_ids text[], cursor int not null default 0, error text, resume_at timestamptz, approved_by text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index sync_one_active on sync_runs(playlist_slug) where state in ('approved','running','paused');
create table stories (
  slug text primary key, title text not null, dek text not null default '', photo text, instrument_slugs text[] not null default '{}',
  state text not null default 'draft' check (state in ('draft','published','withdrawn')), version int not null default 1,
  published_version int, sort int not null default 100, published_at timestamptz, updated_at timestamptz not null default now()
);
create table story_versions (
  slug text not null references stories(slug) on delete cascade, version int not null, title text not null, dek text not null,
  blocks jsonb not null, author text, created_at timestamptz not null default now(), primary key (slug, version)
);
create table users (
  id bigserial primary key, issuer text not null, sub text not null, nickname text, is_admin boolean not null default false,
  created_at timestamptz not null default now(), unique (issuer, sub)
);
create table sessions (
  token_hash text primary key, user_id bigint not null references users(id) on delete cascade, id_token text,
  created_at timestamptz not null default now(), expires_at timestamptz not null
);
create table admin_links (token_hash text primary key, expires_at timestamptz not null, used_at timestamptz);
create table user_prefs (
  user_id bigint primary key references users(id) on delete cascade, main_instrument text, interests text[] not null default '{}',
  listen_only boolean not null default false, updated_at timestamptz not null default now()
);
create table user_saves (
  user_id bigint not null references users(id) on delete cascade, kind text not null check (kind in ('sound','audio','playlist','video','story')),
  ref text not null, label text not null default '', status text check (status in ('want','practicing','played','recital')),
  updated_at timestamptz not null default now(), primary key (user_id, kind, ref)
);
create table user_memos (
  id uuid primary key, user_id bigint not null references users(id) on delete cascade, kind text not null, ref text not null,
  body text not null, conflict boolean not null default false, updated_at timestamptz not null default now()
);
create index memos_user on user_memos(user_id, kind, ref);
create table jobs (
  id bigserial primary key, kind text not null, key text not null, payload jsonb not null default '{}',
  state text not null default 'queued' check (state in ('queued','running','done','failed','quarantined')),
  attempts int not null default 0, next_at timestamptz not null default now(), error text, updated_at timestamptz not null default now(), unique (kind, key)
);
create table ingest_state (source text primary key, cursor text, last_total int, updated_at timestamptz not null default now());
create table audit_log (id bigserial primary key, actor text not null, action text not null, target text not null, detail jsonb, at timestamptz not null default now());
