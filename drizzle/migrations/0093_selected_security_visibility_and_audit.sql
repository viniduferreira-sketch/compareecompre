CREATE OR REPLACE FUNCTION public.catalog_record_public(r jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT coalesce(r->>'status','') = 'active' AND coalesce(r->>'quality_status','') <> 'rejected' AND coalesce(r->>'price_review_status','') <> 'pending' AND coalesce(r->>'site_hidden','false') <> 'true' AND coalesce(r->>'medicine','false') <> 'true' $$;
REVOKE ALL ON FUNCTION public.catalog_record_public(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_record_public(jsonb) TO anon, authenticated, service_role;
ALTER POLICY active_catalog_read ON public.partner_catalog USING (public.catalog_record_public(record));
CREATE OR REPLACE FUNCTION public.public_price_parent(_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.partner_catalog p WHERE p.object_id = _id AND public.catalog_record_public(p.record)) $$;
REVOKE ALL ON FUNCTION public.public_price_parent(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_price_parent(text) TO anon, authenticated, service_role;
ALTER POLICY "Public real price observations" ON public.product_price_history USING (public.public_price_parent(object_id));
ALTER POLICY "Quedas de preço são públicas" ON public.price_drops_cache USING (public.public_price_parent(object_id));
CREATE OR REPLACE FUNCTION public.coupon_store_public(_source text, _merchant text, _store text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT NOT EXISTS (SELECT 1 FROM public.partner_stores s WHERE s.network = _source AND (s.external_id = _merchant OR s.merchant_name = _store) AND NOT s.display_enabled) $$;
REVOKE ALL ON FUNCTION public.coupon_store_public(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.coupon_store_public(text,text,text) TO anon, authenticated, service_role;
ALTER POLICY active_coupon_read ON public.partner_coupons USING (status = 'active' AND (starts_at IS NULL OR starts_at <= now()) AND (expires_at IS NULL OR expires_at > now()) AND public.coupon_store_public(source,merchant_id,store));
REVOKE SELECT (approved_at) ON public.blog_comments FROM anon;
CREATE OR REPLACE FUNCTION public.stamp_blog_comment_moderation() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 NEW.approved_at := CASE WHEN OLD.status <> 'approved' AND NEW.status = 'approved' THEN now() ELSE OLD.approved_at END;
 NEW.admin_replied_at := CASE WHEN NEW.admin_reply IS DISTINCT FROM OLD.admin_reply THEN CASE WHEN nullif(btrim(NEW.admin_reply),'') IS NULL THEN NULL ELSE now() END ELSE OLD.admin_replied_at END;
 RETURN NEW; END $$;
CREATE TRIGGER stamp_blog_comment_moderation BEFORE UPDATE ON public.blog_comments FOR EACH ROW EXECUTE FUNCTION public.stamp_blog_comment_moderation();
CREATE OR REPLACE FUNCTION public.stamp_page_editorial() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at := CASE WHEN TG_OP = 'INSERT' THEN now() WHEN NEW.content_md IS DISTINCT FROM OLD.content_md THEN now() ELSE OLD.updated_at END; RETURN NEW; END $$;
CREATE TRIGGER stamp_page_editorial BEFORE INSERT OR UPDATE ON public.page_editorials FOR EACH ROW EXECUTE FUNCTION public.stamp_page_editorial();
CREATE OR REPLACE FUNCTION public.stamp_pilot_approval() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 IF NEW.state = 'approved' AND OLD.state <> 'approved' THEN
  IF OLD.state <> 'trial' OR auth.uid() IS NULL OR NOT public.caller_is_admin() THEN RAISE EXCEPTION 'Department is not awaiting administrator approval'; END IF;
  NEW.approved_at := now(); NEW.approved_by := auth.uid();
 ELSE NEW.approved_at := OLD.approved_at; NEW.approved_by := OLD.approved_by; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER stamp_pilot_approval BEFORE UPDATE ON public.ml_pilot_departments FOR EACH ROW EXECUTE FUNCTION public.stamp_pilot_approval();
CREATE OR REPLACE FUNCTION public.guard_facebook_schedule() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NEW.status = 'agendado' THEN
  IF TG_OP = 'INSERT' THEN
   IF NEW.scheduled_at <= now() THEN RAISE EXCEPTION 'Choose a future publication time'; END IF;
  ELSIF NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at AND NEW.scheduled_at <= now() THEN RAISE EXCEPTION 'Choose a future publication time'; END IF;
 END IF;
 RETURN NEW; END $$;
CREATE TRIGGER guard_facebook_schedule BEFORE INSERT OR UPDATE ON public.facebook_posts FOR EACH ROW EXECUTE FUNCTION public.guard_facebook_schedule();