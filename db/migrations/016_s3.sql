-- Storage is now any S3-compatible bucket (Backblaze B2 behind Cloudflare). New rows are marked 's3'; older Cloudflare R2 rows keep 'r2'.
alter table media_assets drop constraint if exists media_assets_storage_check;
alter table media_assets add constraint media_assets_storage_check check (storage in ('local','r2','s3'));
