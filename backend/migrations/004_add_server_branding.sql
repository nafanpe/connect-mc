-- Server branding: images live on Cloudinary, only URLs and public ids are
-- stored here. Public ids are kept so replaced assets can be cleaned up.
ALTER TABLE servers ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS logo_public_id text;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS banner_url text;
ALTER TABLE servers ADD COLUMN IF NOT EXISTS banner_public_id text;
