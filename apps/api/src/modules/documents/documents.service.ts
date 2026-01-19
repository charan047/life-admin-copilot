/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { Prisma, DocumentStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { extractQueue } from '../../infrastructure/queue/queue';
import { emailQueue } from '../../infrastructure/queue/email.queue';
import type { ClerkAuth } from '../../infrastructure/auth/clerk';

type MulterFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size?: number;
};

type TimelineMediaType = 'image' | 'video' | 'other';

export type ListOpts = {
  /** Timeline wants only image/video */
  timelineOnlyMedia?: boolean;
  /** Attach signed URL so UI can render thumbnail card */
  includePreviewUrl?: boolean;
};

type DocumentListSelect = Prisma.DocumentGetPayload<{
  select: {
    id: true;
    filename: true;
    status: true;
    createdAt: true;
    docType: true;
    source: true;

    returnBy: true;
    returnSource: true;
    returnConfidence: true;
    needsConfirm: true;

    merchant: true;
    purchaseDate: true;

    mimeType: true;
    storageKey: true;
  };
}>;

type DocumentListItem = Omit<DocumentListSelect, 'storageKey'> & {
  mediaType: TimelineMediaType;
};

type DocumentListItemWithPreview = DocumentListItem & {
  previewUrl: string | null;
};

function classifyMime(mimeType?: string | null): TimelineMediaType {
  if (!mimeType) return 'other';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'other';
}

function assertAllowedMime(mimeType: string) {
  const ok = mimeType.startsWith('image/') || mimeType.startsWith('video/');
  if (!ok)
    throw new BadRequestException('Only image/video uploads are supported');
}

function parseDateOrThrow(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    throw new BadRequestException('Invalid date format');
  return d;
}

/** concurrency-limited mapping for signed url generation */
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;

  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      out[idx] = await fn(items[idx], idx);
    }
  });

  await Promise.all(workers);
  return out;
}

function isMulterFile(v: unknown): v is MulterFile {
  if (!v || typeof v !== 'object') return false;
  const obj = v as Record<string, unknown>;
  return (
    Buffer.isBuffer(obj.buffer) &&
    typeof obj.mimetype === 'string' &&
    typeof obj.originalname === 'string'
  );
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private async ensureUser(auth: ClerkAuth) {
    if (!auth?.clerkUserId)
      throw new BadRequestException('Missing auth context');

    return this.prisma.user.upsert({
      where: { clerkUserId: auth.clerkUserId },
      create: {
        clerkUserId: auth.clerkUserId,
        email: auth.email,
        firstName: auth.firstName ?? null,
        lastName: auth.lastName ?? null,
        imageUrl: auth.imageUrl ?? null,
      },
      update: {
        email: auth.email,
        firstName: auth.firstName ?? null,
        lastName: auth.lastName ?? null,
        imageUrl: auth.imageUrl ?? null,
      },
    });
  }

  async getById(auth: ClerkAuth, documentId: string) {
    const user = await this.ensureUser(auth);

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
    });

    if (!doc) throw new BadRequestException('Document not found');
    return doc;
  }

  async getViewUrl(auth: ClerkAuth, documentId: string) {
    const user = await this.ensureUser(auth);

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
      select: { storageKey: true },
    });

    if (!doc) throw new BadRequestException('Document not found');

    const url = await this.storage.getViewUrl(doc.storageKey);
    return { url };
  }

  async upload(auth: ClerkAuth, file: unknown) {
    if (!isMulterFile(file)) {
      throw new BadRequestException('Invalid upload payload (expected file)');
    }

    const bytes = file.buffer;
    const mimeType = file.mimetype;
    const filename = file.originalname;

    if (!mimeType) throw new BadRequestException('Missing mimetype');
    assertAllowedMime(mimeType);

    const maxBytes = 25 * 1024 * 1024;
    if (typeof file.size === 'number' && file.size > maxBytes) {
      throw new BadRequestException('File too large (max 25MB)');
    }

    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const user = await this.ensureUser(auth);

    // fast dedupe (app-level)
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

    try {
      const created = await this.prisma.document.create({
        data: {
          userId: user.id,
          docType: 'receipt',
          source: 'upload',
          status: DocumentStatus.uploaded,
          filename,
          mimeType,
          storageKey,
          sha256,
        },
      });

      await extractQueue.add(
        'extract',
        { documentId: created.id },
        { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
      );

      return created;
    } catch (e: unknown) {
      // race vs UNIQUE(userId, sha256)
      const msg = e instanceof Error ? e.message : '';
      if (msg.toLowerCase().includes('unique')) {
        const winner = await this.prisma.document.findFirst({
          where: { userId: user.id, sha256 },
          orderBy: { createdAt: 'desc' },
        });
        if (winner) return winner;
      }
      throw e;
    }
  }

  async confirmReturn(
    auth: ClerkAuth,
    documentId: string,
    body: { returnBy?: string },
  ) {
    const user = await this.ensureUser(auth);

    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, userId: user.id },
      select: { id: true, returnBy: true, filename: true },
    });
    if (!doc) throw new BadRequestException('Document not found');

    const proposed = parseDateOrThrow(body.returnBy);
    const finalDate = proposed ?? doc.returnBy;
    if (!finalDate) throw new BadRequestException('No return date to confirm');

    const updated = await this.prisma.document.update({
      where: { id: doc.id },
      data: {
        returnBy: finalDate,
        returnSource: 'user_confirmed',
        returnConfidence: 1.0,
        needsConfirm: false,
        status: DocumentStatus.processed,
        processedAt: new Date(),
      },
    });

    await scheduleReturnReminders({
      documentId: updated.id,
      filename: updated.filename ?? 'Receipt',
      returnBy: updated.returnBy!,
    });

    return updated;
  }

  /**
   * List docs for UI.
   * - timelineOnlyMedia: image/video only
   * - includePreviewUrl: adds signed previewUrl for thumbnail cards
   */
  async list(
    auth: ClerkAuth,
    opts?: ListOpts,
  ): Promise<(DocumentListItem | DocumentListItemWithPreview)[]> {
    const user = await this.ensureUser(auth);

    const timelineOnlyMedia = Boolean(opts?.timelineOnlyMedia);
    const includePreviewUrl = Boolean(opts?.includePreviewUrl);

    const docs = await this.prisma.document.findMany({
      where: {
        userId: user.id,
        ...(timelineOnlyMedia
          ? {
              OR: [
                { mimeType: { startsWith: 'image/' } },
                { mimeType: { startsWith: 'video/' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        status: true,
        createdAt: true,
        docType: true,
        source: true,

        returnBy: true,
        returnSource: true,
        returnConfidence: true,
        needsConfirm: true,
        merchant: true,
        purchaseDate: true,

        mimeType: true,
        storageKey: true,
      },
    });

    if (!includePreviewUrl) {
      return docs.map((d) => {
        const { storageKey: _storageKey, ...safe } = d;
        return {
          ...safe,
          mediaType: classifyMime(safe.mimeType),
        };
      });
    }

    return mapWithConcurrency(docs, 6, async (d) => {
      const { storageKey, ...safe } = d;
      const mediaType = classifyMime(safe.mimeType);

      const previewUrl =
        mediaType === 'image' || mediaType === 'video'
          ? await this.storage.getViewUrl(storageKey)
          : null;

      return {
        ...safe,
        mediaType,
        previewUrl,
      };
    });
  }
}

async function scheduleReturnReminders(args: {
  documentId: string;
  filename: string;
  returnBy: Date;
}) {
  const { documentId, filename, returnBy } = args;
  const now = Date.now();

  const atNineAm = (d: Date) => {
    const x = new Date(d);
    x.setHours(9, 0, 0, 0);
    return x;
  };

  const t7 = atNineAm(new Date(returnBy));
  t7.setDate(t7.getDate() - 7);

  const t2 = atNineAm(new Date(returnBy));
  t2.setDate(t2.getDate() - 2);

  const t0 = atNineAm(new Date(returnBy));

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
    if (r.when.getTime() <= now) continue;

    const jobId = `return:${documentId}:${r.key}`;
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
