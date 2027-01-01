-- 운영자가 직접 확인한 이용조건은 재수집이 바꾸지 않는다.
alter table rights add column locked boolean not null default false;
alter table story_versions add column kept boolean not null default false;
-- 사진과 악기도 판마다 남겨, 초안을 고치는 동안 공개된 글이 바뀌지 않게 한다.
alter table story_versions add column photo text;
alter table story_versions add column instrument_slugs text[] not null default '{}';
update story_versions v set photo=s.photo,instrument_slugs=s.instrument_slugs from stories s where s.slug=v.slug;
