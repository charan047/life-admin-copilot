import "dotenv/config";
import { Worker } from "bullmq";
import { Resend } from "resend";

function getRedisConnection() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
  };
}

type EmailJob = {
  documentId: string;
  filename: string;
  returnBy: string;
  daysLeft: number;
  subject: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);

function buildEmailHtml(p: EmailJob) {
  const due = new Date(p.returnBy).toLocaleDateString();
  const headline =
    p.daysLeft === 0 ? "Due today" : `${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"} left`;

  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Arial; padding: 24px; color: #0f172a;">
    <h2 style="margin: 0 0 8px;">Return reminder: ${headline}</h2>
    <p style="margin: 0 0 16px; color: #334155;">
      <b>${p.filename}</b> is due by <b>${due}</b>.
    </p>
    <p style="margin: 0 0 16px; color: #334155;">
      Confirmed deadline means fewer missed returns — you’re covered ✅
    </p>
    <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px;">
      Life Admin Copilot • automated reminder
    </div>
  </div>`;
}

export function startEmailWorker() {
  const worker = new Worker<EmailJob>(
    "email_send",
    async (job) => {
      const from = process.env.EMAIL_FROM ?? "Life Admin Copilot <onboarding@resend.dev>";
      const to = process.env.EMAIL_TO_FALLBACK ?? "demo@local";

      const html = buildEmailHtml(job.data);

      console.log("[email] sending", job.data.subject, "to", to);

      await resend.emails.send({
        from,
        to,
        subject: job.data.subject,
        html,
      });

      return { ok: true };
    },
    { connection: getRedisConnection() },
  );

  worker.on("completed", (job) => console.log("✅ email job completed", job.id));
  worker.on("failed", (job, err) => console.error("❌ email job failed", job?.id, err));
}
