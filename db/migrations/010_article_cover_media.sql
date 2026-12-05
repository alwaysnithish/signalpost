DO $$
DECLARE
  article_column smallint;
BEGIN
  -- Add the column only if it does not exist.
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'articles'
      AND column_name = 'cover_media_id'
  ) THEN
    ALTER TABLE public.articles
      ADD COLUMN cover_media_id uuid;
  END IF;

  -- Find the column's attribute number.
  SELECT attnum INTO article_column
  FROM pg_attribute
  WHERE attrelid = 'public.articles'::regclass
    AND attname = 'cover_media_id'
    AND NOT attisdropped;

  -- Add the media foreign key only if one does not already exist.
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.articles'::regclass
      AND contype = 'f'
      AND article_column = ANY(conkey)
      AND confrelid = 'public.media_assets'::regclass
  ) THEN
    ALTER TABLE public.articles
      ADD CONSTRAINT articles_cover_media_id_fkey
      FOREIGN KEY (cover_media_id)
      REFERENCES public.media_assets(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS articles_cover_media_id_idx
  ON public.articles (cover_media_id);
