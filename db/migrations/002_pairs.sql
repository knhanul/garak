-- 두 소리 비교 묶음. 운영자가 고르고, 날짜에 따라 하나씩 돌아가며 홈에 올린다.
create table pairs (
  id bigserial primary key, title text not null, note text not null default '', instrument_slug text not null references instruments(slug),
  segment_a text not null references segments(segment_id), segment_b text not null references segments(segment_id),
  state text not null default 'draft' check (state in ('draft','published','withdrawn')), sort int not null default 100, updated_at timestamptz not null default now(),
  unique (segment_a, segment_b)
);
create view playable as
  select a.*, r.license_code, r.license_name, r.provider, r.source_url, r.evidence_url, r.checked_at, r.processing_log
  from audio a join rights r on r.id = a.right_id
  where a.publish_state = 'published' and a.media_state = 'ready' and r.allow_play and r.checked_at is not null;
