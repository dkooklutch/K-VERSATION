alter table subscribers alter column username type citext using username::citext;
alter table subscribers add column if not exists password_hash text;
alter table subscribers add column if not exists account_created_at timestamptz;
alter table subscribers add column if not exists last_login_at timestamptz;

create unique index if not exists subscribers_username_unique
on subscribers(username)
where username is not null;

alter table comments add column if not exists subscriber_id uuid
references subscribers(id) on delete set null;

create index if not exists comments_subscriber on comments(subscriber_id)
where subscriber_id is not null;

comment on column subscribers.password_hash is
'Scrypt password verifier for member accounts. Null on legacy mailing-list-only records until the subscriber creates or claims an account.';
comment on column comments.subscriber_id is
'Authenticated member responsible for the comment. Legacy and guest comments remain anonymous.';
