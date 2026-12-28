import { supabase } from "@/integrations/supabase/client";
import { fallbackService } from "./fallbackService";
import { apiUrl, apiJsonHeaders } from "@/lib/api";
import { signersWhoseTurn } from "@/lib/signing/workflow";

interface Signatory {
  id: string;
  document_id: string;
  email: string;
  name: string;
  order_num: number;
  status: string;
  signed_at?: string | null;
  created_at?: string | null;
  access_code?: string | null;
}

interface Document {
  id: string;
  title: string;
  owner_id: string;
  status: string;
  payment_fee?: number | null;
}

// Minimum time between reminder emails to the same signatory. This was
// previously 2 minutes ("for sandbox testing") but that leaked into
// production — combined with running unconditionally for every visitor at
// a 60s scan interval, it was sending real reminder emails often enough to
// exhaust the mail provider's daily send quota within hours.
const REMINDER_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * When the signers whose turn it is were invited: when the document was sent
 * (sending it saves the signer rows), or when the last person before them signed.
 */
function invitedAt(sig: Signatory, all: Signatory[]): number {
  const earlier = all.filter((s) => s.order_num > 0 && s.order_num < sig.order_num);
  const times = [sig.created_at, ...earlier.map((s) => s.signed_at)].map((t) => (t ? Date.parse(t) : 0));
  return Math.max(...times.filter((t) => !Number.isNaN(t)), 0);
}

let schedulerIntervalId: any = null;

export const reminderScheduler = {
  /**
   * Scan all pending documents and dispatch Zoho SMTP reminder emails
   * to signatories who have not yet signed.
   */
  async scanAndRemind(): Promise<{ dispatchedCount: number; checkedCount: number }> {
    console.log("[Reminder Scheduler] Scanning for delayed signatories...");
    let checkedCount = 0;
    let dispatchedCount = 0;

    // Reminders go out in the document owner's name, not a generic address.
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionUser = sessionData.session?.user;
    if (!sessionUser?.email) return { checkedCount, dispatchedCount };
    const owner = { email: sessionUser.email, name: (sessionUser.user_metadata?.full_name as string | undefined) || undefined };

    try {
      // 1. Fetch this user's own pending documents. The owner filter matters:
      //    the public signing policy lets the client read other users'
      //    pending documents, and reminders go out in this user's name.
      let pendingDocs: Document[] = [];
      try {
        const { data, error } = await supabase
          .from("documents")
          .select("*")
          .eq("owner_id", sessionUser.id)
          .eq("status", "pending");
        
        if (error) throw error;
        pendingDocs = data || [];
      } catch (err) {
        console.warn("[Reminder Scheduler] Supabase fetch documents failed, falling back to localStorage");
        // Try reading documents from local storage if table is not migrated
        const localDocsRaw = localStorage.getItem("supabase_documents");
        if (localDocsRaw) {
          const allDocs = JSON.parse(localDocsRaw);
          pendingDocs = allDocs.filter((d: any) => d.status === "pending" && d.owner_id === sessionUser.id);
        }
      }

      console.log(`[Reminder Scheduler] Found ${pendingDocs.length} pending documents.`);
      checkedCount = pendingDocs.length;

      // 2. Loop through each document and inspect signatories
      for (const doc of pendingDocs) {
        let signatories: Signatory[] = [];

        try {
          const { data, error } = await supabase
            .from("signatories")
            .select("*")
            .eq("document_id", doc.id);
          
          if (error) throw error;
          signatories = data || [];
        } catch (err) {
          console.warn(`[Reminder Scheduler] Supabase signatories fetch failed for doc ${doc.id}`);
          const localSigsRaw = localStorage.getItem(`supabase_signatories_${doc.id}`);
          if (localSigsRaw) {
            signatories = JSON.parse(localSigsRaw);
          }
        }

        // Only remind signers whose turn it is: not copy recipients, not
        // later signing steps, and nobody once someone has declined.
        const unsignedSigs = signersWhoseTurn(signatories);
        if (unsignedSigs.length === 0) continue;

        console.log(`[Reminder Scheduler] Document "${doc.title}" has ${unsignedSigs.length} unsigned signatories.`);

        for (const sig of unsignedSigs) {
          const lastReminderKey = `last_reminder_sent_${sig.id}`;
          const lastSentStr = localStorage.getItem(lastReminderKey);
          const now = Date.now();

          // The invitation counts too: nobody gets a reminder right after it.
          const lastContact = Math.max(Number(lastSentStr) || 0, invitedAt(sig, signatories));
          if (now - lastContact < REMINDER_COOLDOWN_MS) {
            console.log(`[Reminder Scheduler] Skipping signatory ${sig.email} - contacted too recently.`);
            continue;
          }

          // Trigger Zoho SMTP email
          console.log(`[Reminder Scheduler] Triggering reminder email to ${sig.name} (${sig.email}) for document "${doc.title}"`);
          
          let emailDispatched = false;
          try {
            // We use the same Zoho SMTP-backed endpoint
            const response = await fetch(apiUrl("/api/send-signing-email"), {
              method: "POST",
              headers: await apiJsonHeaders(),
              body: JSON.stringify({
                signatories: [{ name: sig.name, email: sig.email, signerId: sig.id }],
                documentId: doc.id,
                documentTitle: doc.title,
                reminder: true,
                ownerEmail: owner.email,
                ownerName: owner.name,
              }),
            });

            if (response.ok) {
              emailDispatched = true;
            }
          } catch (fetchErr) {
            console.error("[Reminder Scheduler] API trigger failed:", fetchErr);
          }

          // Store reminder timestamp to enforce cooldown
          localStorage.setItem(lastReminderKey, String(now));

          // The audit trail only lists reminders that went out. The cooldown above
          // still applies, so a mail outage doesn't cause a retry on every scan.
          if (!emailDispatched) continue;
          dispatchedCount++;

          // Create audit log entry
          await fallbackService.createAuditLog(
            doc.id,
            "reminder_sent",
            `Automatic reminder sent to signatory: ${sig.name} (${sig.email}).`,
            "127.0.0.1",
            "Automatic Cron Scheduler"
          );
        }
      }
    } catch (globalErr) {
      console.error("[Reminder Scheduler] Error during scanning:", globalErr);
    }

    return { checkedCount, dispatchedCount };
  },

  /**
   * Start the scheduler interval to run every scanIntervalMs (default 45 seconds)
   */
  start(scanIntervalMs: number = 15 * 60 * 1000) {
    if (schedulerIntervalId) {
      console.log("[Reminder Scheduler] Already running.");
      return;
    }

    console.log(`[Reminder Scheduler] Starting cron scheduler with ${scanIntervalMs}ms interval...`);
    
    // Run once immediately
    this.scanAndRemind();

    schedulerIntervalId = setInterval(async () => {
      await this.scanAndRemind();
    }, scanIntervalMs);
  },

  /**
   * Stop the scheduler interval
   */
  stop() {
    if (schedulerIntervalId) {
      clearInterval(schedulerIntervalId);
      schedulerIntervalId = null;
      console.log("[Reminder Scheduler] Stopped.");
    }
  }
};
