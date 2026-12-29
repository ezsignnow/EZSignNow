-- ============================================================
-- Security: lock signing records once a signer has answered, and only let a
-- signing link open files that belong to the document's own owner.
--
-- Run this AFTER 20261127_scope_public_signing_access.sql.
--
-- 1. Row Level Security decides WHICH signatories rows someone may update,
--    not WHAT they may change. A signer signed in with the invited email
--    could rewrite their signature, name or status after the document was
--    completed, or move their row to another document. A later signer's link
--    could overwrite signatures already collected on the same document.
--
-- 2. The signing-link storage policy trusts documents.file_url, which the
--    document's owner can set to anything. An account could point its own
--    document at the path of someone else's PDF and download it.
-- ============================================================

-- ---------- 1. signatories ----------
-- The app only ever updates a row once: from pending to signed or declined.
-- Everything that says who the signer is stays as the sender saved it.
-- (Senders change signers on a draft by deleting and re-adding the rows.)
-- Rows are compared as JSON because access_code doesn't exist on every
-- database.
CREATE OR REPLACE FUNCTION public.guard_signatory_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  answer_columns constant text[] := ARRAY['status', 'signed_at', 'signature_data', 'ip_address', 'location'];
BEGIN
  -- The service role and the SQL editor aren't limited.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'This signer has already answered' USING errcode = '42501';
  END IF;
  IF NEW.status NOT IN ('signed', 'declined') THEN
    RAISE EXCEPTION 'A signer can only sign or decline' USING errcode = '42501';
  END IF;
  IF (to_jsonb(NEW) - answer_columns) IS DISTINCT FROM (to_jsonb(OLD) - answer_columns) THEN
    RAISE EXCEPTION 'Signer details can''t be changed' USING errcode = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_signatory_update ON public.signatories;
CREATE TRIGGER guard_signatory_update
  BEFORE UPDATE ON public.signatories
  FOR EACH ROW EXECUTE FUNCTION public.guard_signatory_update();

-- ---------- 2. storage: documents bucket ----------
-- Uploads always go in a folder named after the uploader's user id, so the
-- file must also sit in the document owner's folder.
DROP POLICY IF EXISTS "Signing link can download its document file" ON storage.objects;
CREATE POLICY "Signing link can download its document file"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = (SELECT public.signing_document_scope())
        AND d.status IN ('pending', 'completed')
        AND (storage.foldername(objects.name))[1] = d.owner_id::text
        AND right(d.file_url, length(objects.name) + 11) = '/documents/' || objects.name
    )
  );
