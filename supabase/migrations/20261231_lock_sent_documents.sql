-- ============================================================
-- Security: once a document is sent, its sender can't change what people sign.
--
-- Run this AFTER 20261127_scope_public_signing_access.sql and
-- 20261229_lock_signed_records.sql.
--
-- The owner policies let a document's sender change anything on their own
-- documents at any time. Using the API directly, a sender could swap the PDF
-- under signatures already given, move or add fields, add a "signed" signer
-- who never signed, mark a document completed, or rewrite its event log. The
-- app itself does none of this: it only edits drafts.
--
-- Deleting a whole document still works. Rows removed with their document go
-- as the table owner, so the triggers below don't stop them. The service role
-- and the SQL editor aren't limited either.
-- ============================================================

-- ---------- documents ----------
CREATE OR REPLACE FUNCTION public.guard_document_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'completed' THEN
      RAISE EXCEPTION 'A new document can''t already be completed' USING errcode = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'draft' THEN
    IF NEW.status = 'completed' THEN
      RAISE EXCEPTION 'A draft can''t be completed' USING errcode = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'This document has been sent and can''t be changed' USING errcode = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    OLD.status = 'pending'
    AND (NEW.status = 'cancelled' OR (NEW.status = 'completed' AND public.signing_document_all_signed(OLD.id)))
  ) THEN
    RAISE EXCEPTION 'This document''s status can''t be changed that way' USING errcode = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_document_change ON public.documents;
CREATE TRIGGER guard_document_change
  BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.guard_document_change();

-- ---------- signatories and signature_fields ----------
-- Signers and fields are only added, removed or edited while the document is a
-- draft. (Signing itself updates a signatories row; guard_signatory_update()
-- in 20261229_lock_signed_records.sql covers that.)
CREATE OR REPLACE FUNCTION public.guard_draft_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  parents uuid[];
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP <> 'INSERT' THEN parents := parents || OLD.document_id; END IF;
  IF TG_OP <> 'DELETE' THEN parents := parents || NEW.document_id; END IF;
  IF EXISTS (SELECT 1 FROM public.documents d WHERE d.id = ANY (parents) AND d.status <> 'draft') THEN
    RAISE EXCEPTION 'This document has been sent and can''t be changed' USING errcode = '42501';
  END IF;

  IF TG_TABLE_NAME = 'signatories' AND TG_OP = 'INSERT' THEN
    IF to_jsonb(NEW) ->> 'status' <> 'pending' OR to_jsonb(NEW) ->> 'signed_at' IS NOT NULL THEN
      RAISE EXCEPTION 'A new signer can''t already have answered' USING errcode = '42501';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS guard_signatory_draft_only ON public.signatories;
CREATE TRIGGER guard_signatory_draft_only
  BEFORE INSERT OR DELETE ON public.signatories
  FOR EACH ROW EXECUTE FUNCTION public.guard_draft_only();

DROP TRIGGER IF EXISTS guard_field_draft_only ON public.signature_fields;
CREATE TRIGGER guard_field_draft_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.signature_fields
  FOR EACH ROW EXECUTE FUNCTION public.guard_draft_only();

-- ---------- document_audit_logs ----------
-- Owners could edit and delete events. They can still read and add them.
DROP POLICY IF EXISTS "Document owners can manage audit logs" ON public.document_audit_logs;

DROP POLICY IF EXISTS "Document owners can read audit logs" ON public.document_audit_logs;
CREATE POLICY "Document owners can read audit logs"
  ON public.document_audit_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND d.owner_id = auth.uid()));

DROP POLICY IF EXISTS "Document owners can add audit logs" ON public.document_audit_logs;
CREATE POLICY "Document owners can add audit logs"
  ON public.document_audit_logs FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND d.owner_id = auth.uid()));

-- ---------- storage: documents bucket ----------
-- A stored file can't be overwritten, but it could be deleted and another one
-- uploaded under the same name. Names used by a sent document can't be reused.
DROP POLICY IF EXISTS "Users can upload documents" ON storage.objects;
CREATE POLICY "Users can upload documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND NOT EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.owner_id = auth.uid()
        AND d.status <> 'draft'
        AND right(d.file_url, length(objects.name) + 11) = '/documents/' || objects.name
    )
  );
