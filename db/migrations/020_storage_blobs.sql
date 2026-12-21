-- Uploaded files are kept in Postgres as well as on disk, so a redeploy (which wipes the server's disk on Render and similar hosts)
-- can no longer lose pictures, videos or documents. The disk copy is only a cache that is rebuilt from here on demand.
-- Very large videos should go to the S3 bucket instead (see lib/s3.ts); the database is for everything up to DB_BLOB_MAX_MB.
create table if not exists storage_blobs (
  bucket     text        not null default 'media',   -- 'media' (public) or 'evidence' (private, never served publicly)
  key        text        not null,
  data       bytea       not null,
  size_bytes integer     not null,
  created_at timestamptz not null default now(),
  primary key (bucket, key)
);
