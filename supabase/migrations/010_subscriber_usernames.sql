alter table subscribers add column if not exists username text;

alter table subscribers drop constraint if exists subscribers_username_length;
alter table subscribers add constraint subscribers_username_length
check (username is null or char_length(username) between 1 and 40);

comment on column subscribers.username is
'An optional public-facing name chosen during subscription. It is moderated before storage and does not need to be unique.';
