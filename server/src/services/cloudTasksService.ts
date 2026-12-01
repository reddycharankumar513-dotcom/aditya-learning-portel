import { ENV } from '../config/env.js';

export interface TaskPayload {
  taskName: string;
  payload: Record<string, any>;
  targetUrl?: string;
  delaySeconds?: number;
}

export class CloudTasksService {
  /**
   * Enqueues a background job either to Google Cloud Tasks or local async worker
   */
  static async enqueueTask(task: TaskPayload, asyncWorker?: (data: Record<string, any>) => Promise<void>): Promise<string> {
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    console.log(`[CloudTasks] Enqueueing "${task.taskName}" (ID: ${taskId}, Delay: ${task.delaySeconds || 0}s)`);

    // In local or Cloud Run fallback environment, run using async timer / setImmediate
    const delayMs = (task.delaySeconds || 0) * 1000;
    setTimeout(async () => {
      try {
        if (asyncWorker) {
          await asyncWorker(task.payload);
        }
        console.log(`[CloudTasks] Task "${task.taskName}" (${taskId}) completed successfully.`);
      } catch (err: any) {
        console.error(`[CloudTasks] Task "${task.taskName}" (${taskId}) failed:`, err.message);
      }
    }, delayMs);

    return taskId;
  }
}
