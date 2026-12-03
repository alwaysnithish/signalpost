alter table article_translations add column tags text[] not null default '{}';
create index on article_translations using gin (tags);
