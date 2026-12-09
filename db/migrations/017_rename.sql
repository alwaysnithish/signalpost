-- The site is now called RawSignal. Update the stored defaults only where they still hold the old name.
update settings set value = to_jsonb('RawSignal'::text) where key in ('brand_name', 'watermark_text') and value = to_jsonb('SignalPost'::text);
