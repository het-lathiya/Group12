-- IMD-230: place photos from Wikimedia Commons and the OSM wikidata/wikipedia links (IMD-229).
-- Additive and nullable: curated and earlier live places keep null until a photo backfill or a
-- re-import fills them.
alter table public.places
  add column osm_wikidata text,
  add column osm_wikipedia text,
  add column guide_mentioned boolean,
  add column image_url text,
  add column image_credit text,
  add column image_license text,
  add column image_license_url text,
  add column image_source_url text;

alter table public.places
  add constraint places_osm_wikidata_check check (osm_wikidata is null or osm_wikidata ~ '^Q[0-9]{1,12}$'),
  add constraint places_image_url_check check (image_url is null or image_url like 'https://upload.wikimedia.org/%'),
  add constraint places_image_complete_check check (
    (image_url is null) = (image_credit is null)
    and (image_url is null) = (image_license is null)
    and (image_url is null) = (image_source_url is null)
  );
