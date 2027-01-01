-- ============================================================
-- Security: signing times come from the database clock.
--
-- Run this AFTER 20261127_scope_public_signing_access.sql. It works before or
-- after the later "lock" migrations.
--
-- The app sends signed_at and the event times from the signer's own device,
-- and the database stored whatever it was sent. Someone could backdate a
-- signature or an event, and a device with a wrong clock recorded a wrong
-- time. These times are printed on the completion certificate.
--
-- The service role and the SQL editor aren't limited.
-- ============================================================

-- ---------- signatories.signed_at ----------
CREATE OR REPLACE FUNCTION public.stamp_signed_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.signed_at := CASE WHEN NEW.status = 'signed' THEN now() END;
  ELSIF NEW.status = 'signed' AND OLD.status IS DISTINCT FROM 'signed' THEN
    NEW.signed_at := now();
  ELSE
    NEW.signed_at := OLD.signed_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_signed_at ON public.signatories;
CREATE TRIGGER stamp_signed_at
  BEFORE INSERT OR UPDATE ON public.signatories
  FOR EACH ROW EXECUTE FUNCTION public.stamp_signed_at();

-- ---------- created_at on documents and both event logs ----------
CREATE OR REPLACE FUNCTION public.stamp_created_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  NEW.created_at := CASE WHEN TG_OP = 'INSERT' THEN now() ELSE OLD.created_at END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_created_at ON public.documents;
CREATE TRIGGER stamp_created_at
  BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.stamp_created_at();

DROP TRIGGER IF EXISTS stamp_created_at ON public.audit_logs;
CREATE TRIGGER stamp_created_at
  BEFORE INSERT OR UPDATE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.stamp_created_at();

DROP TRIGGER IF EXISTS stamp_created_at ON public.document_audit_logs;
CREATE TRIGGER stamp_created_at
  BEFORE INSERT OR UPDATE ON public.document_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.stamp_created_at();
