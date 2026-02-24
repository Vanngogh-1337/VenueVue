export interface JobDefinition {
  jobKey: string;
  description: string;
  cronExpression: string;
  timeoutMs: number;
  priority: 'P0' | 'P1' | 'P2';
  subsystem: string;
  handler: () => Promise<JobResult>;
  devOnly?: boolean;
}

export interface JobResult {
  rowsAffected: number;
  batchCount?: number;
  meta?: Record<string, unknown>;
  warning?: string;
}

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

const registry = new Map<string, JobDefinition>();

export function registerJob(def: JobDefinition): void {
  if (registry.has(def.jobKey)) {
    console.warn(`[CronOps] Job '${def.jobKey}' already registered, overwriting`);
  }
  if (!def.timeoutMs || def.timeoutMs <= 0) {
    def.timeoutMs = DEFAULT_TIMEOUT_MS;
  }
  registry.set(def.jobKey, def);
}

export function getJob(jobKey: string): JobDefinition | undefined {
  return registry.get(jobKey);
}

export function getAllJobs(): JobDefinition[] {
  return Array.from(registry.values());
}

export function getJobKeys(): string[] {
  return Array.from(registry.keys());
}
