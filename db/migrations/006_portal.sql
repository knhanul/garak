-- 국악 포털 개편. 기존 표와 값은 지우지 않고 더하기만 한다.
alter table instruments add column class text not null default '';
-- 재생목록을 국악 갈래에도 잇는다. 기존 genres(OST, 가요처럼 화면에 쓰는 말)는 그대로 둔다.
alter table playlists add column genre_slugs text[] not null default '{}';
-- 공식 채널. 새 영상을 찾아 후보로만 쌓는다.
create table channels (
  channel_id text primary key check (channel_id ~ '^UC[A-Za-z0-9_-]{22}$'), title text not null, url text not null, note text not null default '',
  enabled boolean not null default true, checked_at timestamptz, found int not null default 0, last_error text, created_at timestamptz not null default now()
);
-- 낱개 영상. 운영자가 승인한 것만 공개한다. 외부 제목과 따로 운영자 제목을 둔다.
create table videos (
  video_id text primary key check (video_id ~ '^[A-Za-z0-9_-]{11}$'), title text not null, title_edit text, channel_id text, channel_title text,
  published_at timestamptz, duration_sec int, embeddable boolean, is_short boolean not null default false,
  availability text not null default 'unknown' check (availability in ('ok','private','deleted','blocked','unknown')),
  instrument_slugs text[] not null default '{}', genre_slugs text[] not null default '{}', moods text[] not null default '{}', form text, kind text,
  note text, pick boolean not null default false, state text not null default 'candidate' check (state in ('candidate','published','excluded','withdrawn')),
  source text not null, checked_at timestamptz, last_error text, found_at timestamptz not null default now(), decided_at timestamptz, decided_by text, updated_at timestamptz not null default now()
);
create index videos_state on videos(state, published_at desc);
-- 공연 일정. 공식 안내를 확인한 시각과 주소를 함께 둔다.
create table performances (
  id bigserial primary key, source text not null, external_id text not null, title text not null, starts_at timestamptz not null, venue text not null, region text not null,
  host text not null, price text, url text not null, note text, instrument_slugs text[] not null default '{}', genre_slugs text[] not null default '{}',
  state text not null default 'draft' check (state in ('draft','published','withdrawn')), checked_at timestamptz not null, updated_at timestamptz not null default now(), unique (source, external_id)
);
create index performances_when on performances(state, starts_at);
create index audio_class on audio(classification, publish_state);
