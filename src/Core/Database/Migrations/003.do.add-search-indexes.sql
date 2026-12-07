CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_title_unicode_trgm ON public.beatmapset_metadata USING gin (title_unicode gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_artist_unicode_trgm ON public.beatmapset_metadata USING gin (artist_unicode gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_source_trgm ON public.beatmapset_metadata USING gin (source gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_tags_trgm ON public.beatmapset_metadata USING gin (tags gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_last_updated ON public.beatmapset_metadata (last_updated DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_ranked_date ON public.beatmapset_metadata (ranked_date DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_beatmapset_metadata_status ON public.beatmapset_metadata (status);