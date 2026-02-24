import * as cron from 'node-cron';
import { getAllJobs } from './registry';
import { runJob } from './runner';
import { INSTANCE_ID } from '../db';

const scheduledTasks = new Map<string, ReturnType<typeof cron.schedule>>();
let isRunning = false;

export function startScheduler(): void {
  if (isRunning) {
    console.log('[CronOps] Scheduler already running');
    return;
  }

  const jobs = getAllJobs();
  console.log(`[CronOps][${INSTANCE_ID}] Starting scheduler with ${jobs.length} registered jobs`);

  for (const job of jobs) {
    if (job.devOnly && process.env.NODE_ENV === 'production') {
      console.log(`[CronOps] Skipping dev-only job: ${job.jobKey}`);
      continue;
    }

    try {
      const task = cron.schedule(job.cronExpression, async () => {
        try {
          await runJob(job.jobKey, 'scheduler');
        } catch (err) {
          console.error(`[CronOps] Unhandled error in job ${job.jobKey}:`, err);
        }
      });

      scheduledTasks.set(job.jobKey, task);
    } catch (err) {
      console.error(`[CronOps] Failed to schedule job ${job.jobKey}:`, err);
    }
  }

  isRunning = true;
  console.log(`[CronOps][${INSTANCE_ID}] Scheduler started, ${scheduledTasks.size} jobs scheduled`);
}

export function stopScheduler(): void {
  scheduledTasks.forEach((task) => task.stop());
  scheduledTasks.clear();
  isRunning = false;
  console.log('[CronOps] Scheduler stopped');
}

export function isSchedulerRunning(): boolean {
  return isRunning;
}
