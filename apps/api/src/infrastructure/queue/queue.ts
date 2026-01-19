import { Queue } from 'bullmq';

const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');

export const extractQueue = new Queue('doc_extract', {
  connection: {
    host: url.hostname,
    port: Number(url.port || 6379),
    // add password if you ever use it
    // password: url.password || undefined,
  },
});
