import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { extractQueue } from '../../infrastructure/queue/queue';
import { emailQueue } from '../../infrastructure/queue/email.queue';

import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { StorageService } from '../../infrastructure/storage/storage.service';

type MulterFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
};

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}
  async getById(documentId: string) {
    const user = await this.ensureDemoUser();

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
    });

    if (!doc) {
      throw new BadRequestException('Document not found');
    }

    return doc;
  }

  async getViewUrl(documentId: string) {
    const user = await this.ensureDemoUser();

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
    });

    if (!doc) throw new BadRequestException('Document not found');

    const url = await this.storage.getViewUrl(doc.storageKey);
    return { url };
  }

  private async ensureDemoUser() {
    const email = 'demo@local';
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) return existing;
    return this.prisma.user.create({ data: { email } });
  }

  async upload(file: unknown) {
    if (!isMulterFile(file)) {
      throw new BadRequestException('Invalid upload payload (expected file)');
    }

    const bytes = file.buffer;
    const mimeType = file.mimetype;
    const filename = file.originalname;

    const sha256 = createHash('sha256').update(bytes).digest('hex');

    const user = await this.ensureDemoUser();

    // Dedupe: same content uploaded again by same user
    const existing = await this.prisma.document.findFirst({
      where: { userId: user.id, sha256 },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) return existing;

    const { storageKey } = await this.storage.putDocument({
      bytes,
      contentType: mimeType,
      filename,
    });

    const created = await this.prisma.document.create({
      data: {
        userId: user.id,
        docType: 'receipt',
        source: 'upload',
        status: 'uploaded',
        filename,
        mimeType,
        storageKey,
        sha256,
      },
    });

    // ✅ enqueue async extraction job
    await extractQueue.add(
      'extract',
      { documentId: created.id },
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
    console.log('[queue] enqueued doc_extract for', created.id);
    return created;
  }
  async confirmReturn(documentId: string, body: { returnBy?: string }) {
    const user = await this.ensureDemoUser();

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
    });

    if (!doc) throw new BadRequestException('Document not found');

    const finalDate = body.returnBy ? new Date(body.returnBy) : doc.returnBy;

    if (!finalDate) {
      throw new BadRequestException('No return date to confirm');
    }

    const updated = await this.prisma.document.update({
      where: { id: doc.id },
      data: {
        returnBy: finalDate,
        returnSource: 'user_confirmed',
        returnConfidence: 1.0,
        needsConfirm: false,
        status: 'processed',
      },
    });

    // schedule 3 reminders (T-7, T-2, T-0 9am)
    await scheduleReturnReminders({
      documentId: updated.id,
      filename: updated.filename ?? 'Receipt',
      returnBy: updated.returnBy!,
    });

    return updated;
  }

  async list() {
    const user = await this.ensureDemoUser();
    return this.prisma.document.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
  }
}

/**
 * Runtime guard: prevents unsafe member access on untrusted input.
 * This also makes strict ESLint happy.
 */
function isMulterFile(v: unknown): v is MulterFile {
  if (!v || typeof v !== 'object') return false;

  const obj = v as Record<string, unknown>;

  return (
    Buffer.isBuffer(obj.buffer) &&
    typeof obj.mimetype === 'string' &&
    typeof obj.originalname === 'string'
  );
}

async function scheduleReturnReminders(args: {
  documentId: string;
  filename: string;
  returnBy: Date;
}) {
  const { documentId, filename, returnBy } = args;

  const now = Date.now();

  // Helper: set to 9:00 AM (server local for now)
  const atNineAm = (d: Date) => {
    const x = new Date(d);
    x.setHours(9, 0, 0, 0);
    return x;
  };

  const t7 = atNineAm(new Date(returnBy));
  t7.setDate(t7.getDate() - 7);

  const t2 = atNineAm(new Date(returnBy));
  t2.setDate(t2.getDate() - 2);

  const t0 = atNineAm(new Date(returnBy)); // due day morning

  const reminders = [
    {
      key: 't7',
      when: t7,
      subject: 'Return reminder: 7 days left',
      daysLeft: 7,
    },
    {
      key: 't2',
      when: t2,
      subject: 'Return reminder: 2 days left',
      daysLeft: 2,
    },
    { key: 't0', when: t0, subject: 'Return reminder: due today', daysLeft: 0 },
  ];

  for (const r of reminders) {
    // skip reminders in the past
    if (r.when.getTime() <= now) continue;

    const jobId = `return:${documentId}:${r.key}`;

    // ✅ reschedule safely: remove if exists, then add
    const existing = await emailQueue.getJob(jobId);
    if (existing) await existing.remove();

    const delay = Math.max(0, r.when.getTime() - now);

    await emailQueue.add(
      'send_return_reminder',
      {
        documentId,
        filename,
        returnBy: returnBy.toISOString(),
        daysLeft: r.daysLeft,
        subject: r.subject,
      },
      {
        jobId,
        delay,
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
      },
    );
  }
}
