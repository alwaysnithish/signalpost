-- Media now lives only in the S3 bucket (Backblaze B2 + Cloudflare). Remove any public-media copies that an earlier version kept in the database.
-- Private verification evidence stays in storage_blobs (bucket = 'evidence').
delete from storage_blobs where bucket = 'media';
