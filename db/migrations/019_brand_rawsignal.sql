-- The site name is written "RawSignal" (one word). Update stored defaults only where they still hold an older spelling.
update settings set value = to_jsonb('RawSignal'::text)
where key in ('brand_name', 'watermark_text')
  and value in (to_jsonb('Raw Signal'::text), to_jsonb('SignalPost'::text), to_jsonb('Signalpost'::text));
