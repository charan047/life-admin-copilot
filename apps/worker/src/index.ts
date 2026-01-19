import "dotenv/config";
import { Worker } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { startEmailWorker } from "./email.worker";

const prisma = new PrismaClient();

type ExtractJob = {
  documentId: string;
};

function getRedisConnection() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    // If you ever add password:
    // password: url.password || undefined,
  };
}

function estimateReturnBy(purchaseDate: Date): { returnBy: Date; confidence: number } {
  // Placeholder “Policy default (A)”: 30 days
  const days = 30;
  const returnBy = new Date(purchaseDate);
  returnBy.setDate(returnBy.getDate() + days);
  return { returnBy, confidence: 0.45 };
}

async function run() {
  console.log("Worker starting…");
  console.log("[worker] redis =", process.env.REDIS_URL ?? "redis://localhost:6379");


  const worker = new Worker<ExtractJob>(
    "doc_extract",
    async (job) => {
      console.log("[worker] received job", job.id, job.data);

      const { documentId } = job.data;

      // Mark processing
      await prisma.document.update({
        
        where: { id: documentId },
        data: { status: "processing" },
      });

      const doc = await prisma.document.findUnique({ where: { id: documentId } });
      if (!doc) throw new Error(`Document not found: ${documentId}`);

      const now = new Date();
      const purchaseDate = doc.purchaseDate ?? doc.createdAt;
      const merchant = doc.merchant ?? "Unknown Merchant";

      const { returnBy, confidence } = estimateReturnBy(purchaseDate);

      const needsConfirm = confidence < 0.7 || merchant === "Unknown Merchant";

      await prisma.document.update({
        where: { id: documentId },
        data: {
          merchant,
          purchaseDate,
          returnBy,
          returnSource: "estimated",
          returnConfidence: confidence,
          needsConfirm,
          status: needsConfirm ? "needs_confirmation" : "processed",
          processedAt: now,
        },
      });

      return { ok: true, needsConfirm };
    },
    { connection: getRedisConnection() },
  );
  startEmailWorker();
  console.log("Email worker started…");

  worker.on("completed", (job, result) => {
    console.log(`✅ Job ${job.id} completed`, result);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ Job ${job?.id} failed`, err);
  });
}

run().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
