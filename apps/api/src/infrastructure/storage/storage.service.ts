import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class StorageService {
  private s3: S3Client;
  private bucket: string;
  async getViewUrl(storageKey: string): Promise<string> {
    const cmd = new GetObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
    });

    // 5 minutes temporary access
    return getSignedUrl(this.s3, cmd, { expiresIn: 60 * 5 });
  }

  constructor() {
    const endpoint = process.env.S3_ENDPOINT!;
    const region = process.env.S3_REGION || 'us-east-1';
    const accessKeyId = process.env.S3_ACCESS_KEY!;
    const secretAccessKey = process.env.S3_SECRET_KEY!;
    this.bucket = process.env.S3_BUCKET!;

    this.s3 = new S3Client({
      region,
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    });
  }

  async putDocument(params: {
    bytes: Buffer;
    contentType: string;
    filename?: string;
  }): Promise<{ storageKey: string }> {
    const storageKey = `documents/${randomUUID()}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: params.bytes,
        ContentType: params.contentType,
        Metadata: params.filename ? { filename: params.filename } : undefined,
      }),
    );

    return { storageKey };
  }
}
