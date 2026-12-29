import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ViewDocument from "../pages/ViewDocument";

const state = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  /** False once the sender has replaced or deleted the signer's row. */
  signerExists: true,
  signerStatus: "pending",
  documentStatus: "pending",
}));
const toast = vi.hoisted(() => vi.fn());
const createAuditLog = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({})));

vi.mock("@/integrations/supabase/client", () => {
  const signer = { id: "s1", document_id: "doc-1", name: "Sam", email: "sam@example.com", order_num: 1, signature_data: null };
  const from = (table: string) => {
    let isUpdate = false;
    let returnsRows = false;
    const rows = () => {
      if (table === "documents") return [{ id: "doc-1", owner_id: "owner", title: "Lease", file_url: "", status: state.documentStatus, created_at: "2026-01-01T00:00:00Z" }];
      if (table === "signatories") return isUpdate && !state.signerExists ? [] : [{ ...signer, status: state.signerStatus }];
      return [];
    };
    const q: Record<string, unknown> = {
      select: () => {
        returnsRows = true;
        return q;
      },
      update: (values: { status: string }) => {
        isUpdate = true;
        if (table === "documents") state.documentStatus = values.status;
        else if (state.signerExists) state.signerStatus = values.status;
        return q;
      },
      eq: () => q,
      order: () => q,
      single: async () => ({ data: rows()[0], error: null }),
      // Like Supabase: matching no row isn't an error, and rows only come back if asked for.
      then: (resolve: (r: unknown) => unknown) => resolve({ data: isUpdate && !returnsRows ? null : rows(), error: null }),
    };
    return q;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return { setSigningDocumentScope: () => {}, supabase: { from, channel: () => channel, removeChannel: vi.fn() } };
});

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/components/documents/DocumentCanvas", () => ({ DocumentCanvas: () => null }));
vi.mock("@/components/signature/SignaturePad", async () => {
  const { forwardRef, useImperativeHandle } = await import("react");
  return {
    SignaturePad: forwardRef((_props, ref) => {
      useImperativeHandle(ref, () => ({ clear: () => undefined, isEmpty: () => false, getSignature: () => "data:image/png;base64,AAAA" }));
      return null;
    }),
  };
});
vi.mock("@/utils/fallbackService", () => ({ fallbackService: { createAuditLog, fetchAuditLogs: async () => [] } }));

const loggedActions = () => createAuditLog.mock.calls.map((c) => c[1]);

async function openAndAgree() {
  render(
    <MemoryRouter initialEntries={["/document/doc-1/view?signer=s1"]}>
      <Routes>
        <Route path="/document/:id/view" element={<ViewDocument />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: /agree/i }));
  await waitFor(() => expect(loggedActions()).toContain("consented"));
}

async function sign() {
  await openAndAgree();
  fireEvent.click(screen.getByRole("button", { name: "Sign Document" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Sign Document")!);
}

describe("what the signing page records", () => {
  beforeEach(() => {
    state.user = null;
    state.signerExists = true;
    state.signerStatus = "pending";
    state.documentStatus = "pending";
    toast.mockClear();
    createAuditLog.mockClear();
    global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ ip: "203.0.113.5" }) })) as unknown as typeof fetch;
  });

  it("confirms a signature that was saved", async () => {
    await sign();
    await waitFor(() => expect(loggedActions()).toContain("signed"));
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
  });

  it("logs the completion while the database still accepts entries from a signing link", async () => {
    // The audit log policies only take entries for pending documents.
    const statusWhenLogged: Record<string, string> = {};
    createAuditLog.mockImplementation(async (...args: unknown[]) => {
      statusWhenLogged[String(args[1])] = state.documentStatus;
      return {};
    });
    await sign();
    await waitFor(() => expect(state.documentStatus).toBe("completed"));
    await waitFor(() => expect(loggedActions()).toContain("completed"));
    expect(statusWhenLogged.completed).toBe("pending");
  });

  it("reports an error, and logs nothing, when the signature wasn't saved", async () => {
    state.signerExists = false;
    await sign();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Error signing", variant: "destructive" })));
    expect(loggedActions()).not.toContain("signed");
  });

  it("reports an error, and logs nothing, when declining wasn't saved", async () => {
    state.signerExists = false;
    await openAndAgree();
    fireEvent.click(screen.getByRole("button", { name: /decline/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(dialog.querySelector("textarea")!, { target: { value: "Wrong terms" } });
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => /decline/i.test(b.textContent || ""))!);
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't record your answer" })));
    expect(loggedActions()).not.toContain("declined");
  });

  it.each([
    ["the owner", "owner", "Document opened by owner (someone@example.com)"],
    ["a signer who has an account", "someone-else", "Document opened for signing"],
  ])("logs who opened the document: %s", async (_who, userId, details) => {
    state.user = { id: userId, email: "someone@example.com" };
    await openAndAgree();
    expect(createAuditLog).toHaveBeenCalledWith("doc-1", "opened", details);
  });
});
