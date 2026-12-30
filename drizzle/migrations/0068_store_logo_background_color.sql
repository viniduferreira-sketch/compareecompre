ALTER TABLE public.partner_stores
  ADD COLUMN logo_background_color text;

ALTER TABLE public.partner_stores
  ADD CONSTRAINT partner_stores_logo_background_color_hex
  CHECK (logo_background_color IS NULL OR logo_background_color ~ '^#[0-9A-Fa-f]{6}$');