import { Queue } from 'bullmq';

const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');

export const emailQueue = new Queue('email_send', {
  connection: {
    host: url.hostname,
    port: Number(url.port || 6379),
  },
});
