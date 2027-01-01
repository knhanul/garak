alter table user_saves add column deleted boolean not null default false; alter table user_memos add column deleted boolean not null default false;
