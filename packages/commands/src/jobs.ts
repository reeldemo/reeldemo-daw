export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface JobRecord {
  id: string;
  kind: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  progress?: number;
  message?: string;
  result?: unknown;
  error?: string;
}

let jobSeq = 0;

export class JobStore {
  private jobs = new Map<string, JobRecord>();

  createJob(kind: string): JobRecord {
    jobSeq += 1;
    const now = new Date().toISOString();
    const job: JobRecord = {
      id: `job_${jobSeq}`,
      kind,
      status: 'queued',
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.set(job.id, job);
    return job;
  }

  getJob(id: string): JobRecord | undefined {
    return this.jobs.get(id);
  }

  updateJob(id: string, patch: Partial<JobRecord>): JobRecord | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    Object.assign(job, patch, { updatedAt: new Date().toISOString() });
    return job;
  }

  cancelJob(id: string): JobRecord | undefined {
    const job = this.jobs.get(id);
    if (!job || job.status === 'completed' || job.status === 'cancelled') return job;
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    return job;
  }
}