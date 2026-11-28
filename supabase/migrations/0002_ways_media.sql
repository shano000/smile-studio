-- WAYS media library: public-read bucket for product photos, videos and page images.
-- Uploads/deletes happen only on the server with the service-role key (no browser write policies).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ways-media',
  'ways-media',
  true,
  52428800, -- 50 MB
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
