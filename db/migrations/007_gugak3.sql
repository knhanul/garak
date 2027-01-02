-- 누니 국악 3.0. 더하기만 한다. 앞 판 코드가 이 DB에서 그대로 열린다.

/* ── 운영 설정, 예약 작업, 사용량 ── */
create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now(), updated_by text);
create table tasks (
  name text primary key, enabled boolean not null default true, next_at timestamptz, lease_until timestamptz, lease_id uuid,
  last_run_at timestamptz, last_ok_at timestamptz, last_stats jsonb, last_error text, fails int not null default 0, checkpoint jsonb, asked_by text
);
create table task_runs (
  id uuid primary key, task text not null, trigger text not null, state text not null check (state in ('running','ok','failed','lost')),
  stats jsonb, error text, started_at timestamptz not null default now(), ended_at timestamptz
);
create index task_runs_recent on task_runs(task, started_at desc);
-- 사용량의 하루는 YouTube가 다시 채우는 태평양 시간 기준이다.
create table api_usage (day date not null, bucket text not null, units int not null default 0, calls int not null default 0, primary key (day, bucket));
create table alerts (key text primary key, message text not null, opened_at timestamptz not null default now(), sent_at timestamptz, closed_at timestamptz, closed_sent_at timestamptz);
-- 암호화한 값만 둔다. 열쇠는 환경변수 TOKEN_KEY 에 있다.
create table secrets (name text primary key, sealed text not null, meta jsonb not null default '{}', updated_at timestamptz not null default now());

/* ── 채널과 영상 ── */
alter table channels add column role text not null default 'watch' check (role in ('own','trusted','watch','found'));
alter table channels add column auto_publish boolean not null default false;
alter table channels add column instrument_slugs text[] not null default '{}';
alter table channels add column genre_slugs text[] not null default '{}';
alter table channels add column uploads_id text;
-- 마지막으로 빠짐없이 읽은 자리. 중간에 끊기면 바꾸지 않아 다음에 다시 그 자리까지 읽는다.
alter table channels add column synced_id text;
alter table channels add column synced_pub timestamptz;
alter table channels add column ok_at timestamptz;
alter table channels add column push_until timestamptz;
update channels set role='trusted' where channel_id in ('UCmN4xFSlmWw-_d2riM-ep0A','UCaBwNyKKjDaYIzS8dhyaXBA');
update channels set instrument_slugs='{haegeum}' where channel_id='UCbl5hc9aPTha-UkttgB9bfw';
-- 분류를 누가 정했는지. editor 가 정한 값은 규칙이나 AI가 바꾸지 않는다.
alter table videos add column tagged_by text not null default 'rule' check (tagged_by in ('rule','ai','editor'));
alter table videos add column editor_note text;
alter table videos add column reason text;
alter table videos add column hold_reason text;
alter table videos add column first_checked boolean not null default false;
update videos set tagged_by='editor' where state<>'candidate';
create table search_terms (term text primary key, enabled boolean not null default true, last_at timestamptz, found int not null default 0);
insert into search_terms(term) values ('해금 산조'),('대금 독주'),('가야금 커버'),('국악 합주'),('국악 취미 발표회'),('거문고 산조'),('국악관현악 협연'),('피리 독주'),('아쟁 산조'),('국악 실내악');
-- 이용자가 주소로 넣은 영상의 공개 상태. 공용 추천에는 쓰지 않는다.
create table video_refs (
  video_id text primary key check (video_id ~ '^[A-Za-z0-9_-]{11}$'), title text, channel_title text, duration_sec int, embeddable boolean,
  availability text not null default 'unknown' check (availability in ('ok','private','deleted','blocked','unknown')), checked_at timestamptz, used_at timestamptz not null default now()
);
-- 날마다의 공통 편성. 같은 날에는 바뀌지 않는다.
create table daily_picks (day date primary key, items text[] not null, mode text not null check (mode in ('new','again')), made_by text not null, made_at timestamptz not null default now());

/* ── 누니 국악의 편성 목록 ── */
create table editions (
  slug text primary key, title text not null, blurb text not null default '', category text not null, rule jsonb not null default '{}',
  items text[] not null default '{}', pinned text[] not null default '{}', excluded text[] not null default '{}', proposed text[], proposed_at timestamptz,
  state text not null default 'draft' check (state in ('draft','published','withdrawn')), auto_web boolean not null default true, auto_sync boolean not null default false,
  min_items int not null default 6, max_items int not null default 30, playlist_slug text references playlists(slug), version int not null default 1, sort int not null default 100,
  updated_at timestamptz not null default now(), updated_by text
);
create table edition_versions (slug text not null references editions(slug) on delete cascade, version int not null, items text[] not null, by text not null, at timestamptz not null default now(), primary key (slug, version));
alter table sync_runs add column origin text not null default 'manual';
alter table playlists add column privacy text;

/* ── AI 제안 ── */
create table ai_batches (
  id text primary key, mode text not null check (mode in ('file','auto')), request jsonb not null, state text not null default 'open' check (state in ('open','checked','applied','reverted','failed')),
  reply_hash text, error text, tokens int, created_by text not null, created_at timestamptz not null default now(), expires_at timestamptz not null, applied_at timestamptz
);
create table ai_items (
  batch_id text not null references ai_batches(id) on delete cascade, cand_id text not null, video_id text not null, input_at timestamptz not null,
  value jsonb, errors text[] not null default '{}', state text not null default 'open' check (state in ('open','valid','invalid','applied','reverted')), before jsonb, primary key (batch_id, cand_id)
);

/* ── 전국 공연 ── */
alter table performances add column provider text not null default 'manual';
alter table performances add column group_id text;
alter table performances add column status text not null default 'scheduled' check (status in ('scheduled','cancelled','postponed','removed'));
alter table performances add column time_known boolean not null default true;
alter table performances add column free boolean;
alter table performances add column artists text[] not null default '{}';
alter table performances add column norm_key text;
alter table performances add column dup_of bigint references performances(id);
alter table performances add column dup_ask bigint references performances(id);
alter table performances add column locked boolean not null default false;
alter table performances add column seen_at timestamptz;
alter table performances add column changed_at timestamptz;
alter table performances add column change_note text;
create index performances_group on performances(provider, group_id);
create index performances_norm on performances(norm_key);

/* ── 나의 가락 ── */
alter table user_prefs add column genres text[] not null default '{}';
alter table user_prefs add column artists text[] not null default '{}';
alter table user_prefs add column channels text[] not null default '{}';
alter table user_prefs add column regions text[] not null default '{}';
alter table user_prefs add column history_off boolean not null default false;
alter table user_prefs add column cleared_at timestamptz;
create table user_lists (
  id uuid primary key, user_id bigint not null references users(id) on delete cascade, title text not null, items jsonb not null default '[]', copied_from text,
  deleted boolean not null default false, rev int not null default 1, updated_at timestamptz not null default now()
);
create index user_lists_user on user_lists(user_id);
create table user_history (
  user_id bigint not null references users(id) on delete cascade, ref text not null, label text not null default '', channel text, at_sec real not null default 0, dur_sec real,
  list text, done boolean not null default false, deleted boolean not null default false, updated_at timestamptz not null, primary key (user_id, ref)
);
create table user_shows (
  user_id bigint not null references users(id) on delete cascade, ref text not null, label text not null default '', deleted boolean not null default false,
  updated_at timestamptz not null default now(), primary key (user_id, ref)
);
