/**
 * Job Queue Service using BullMQ
 * Handles background processing with reliability and fault tolerance
 */

const { Queue, Worker, QueueScheduler } = require('bullmq');
const Redis = require('ioredis');
const logger = require('../utils/logger');

class JobQueueService {
  constructor() {
    this.queues = new Map();
    this.workers = new Map();
    this.schedulers = new Map();
    this.connection = null;
    this.isConnected = false;
  }

  /**
   * Initialize Redis connection
   */
  async initialize() {
    const redisConfig = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null, // Required for BullMQ
      retryStrategy: (times) => {
        if (times > 10) {
          logger.error('Redis connection failed after 10 attempts');
          return null;
        }
        return Math.min(times * 100, 3000);
      },
    };

    try {
      this.connection = new Redis(redisConfig);

      this.connection.on('connect', () => {
        logger.info('Redis connected for job queue');
        this.isConnected = true;
      });

      this.connection.on('error', (error) => {
        logger.error('Redis connection error:', error.message);
        this.isConnected = false;
      });

      // Wait for connection
      await new Promise((resolve, reject) => {
        this.connection.once('ready', resolve);
        this.connection.once('error', reject);
        setTimeout(() => reject(new Error('Redis connection timeout')), 5000);
      });

      // Create queues
      await this.createQueues();

      logger.info('Job queue service initialized');
      return true;
    } catch (error) {
      logger.error('Failed to initialize job queue service:', error.message);
      // Don't throw - allow system to work without Redis
      return false;
    }
  }

  /**
   * Create all queues
   */
  async createQueues() {
    const queueNames = [
      'transaction-analysis',
      'wallet-risk-calculation',
      'graph-analysis',
      'alert-processing',
      'mempool-monitoring',
      'block-processing',
    ];

    for (const name of queueNames) {
      const queue = new Queue(name, {
        connection: this.connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: 100,
          removeOnFail: 1000,
        },
      });

      // Create scheduler for delayed jobs
      const scheduler = new QueueScheduler(name, {
        connection: this.connection,
      });

      this.queues.set(name, queue);
      this.schedulers.set(name, scheduler);

      logger.info(`Queue created: ${name}`);
    }
  }

  /**
   * Register job processors
   */
  async registerProcessors(processors) {
    for (const [queueName, processor] of Object.entries(processors)) {
      if (!this.queues.has(queueName)) {
        logger.warn(`Queue not found: ${queueName}`);
        continue;
      }

      const worker = new Worker(
        queueName,
        async (job) => {
          const startTime = Date.now();
          logger.debug(`Processing job ${job.id} in ${queueName}`);

          try {
            const result = await processor(job.data, job);
            const duration = Date.now() - startTime;
            logger.debug(`Job ${job.id} completed in ${duration}ms`);
            return result;
          } catch (error) {
            logger.error(`Job ${job.id} failed:`, error);
            throw error;
          }
        },
        {
          connection: this.connection,
          concurrency: parseInt(process.env.JOB_CONCURRENCY) || 5,
        }
      );

      worker.on('failed', (job, error) => {
        logger.error(`Job ${job?.id} failed in ${queueName}:`, error.message);
      });

      worker.on('completed', (job) => {
        logger.debug(`Job ${job.id} completed in ${queueName}`);
      });

      worker.on('stalled', (jobId) => {
        logger.warn(`Job ${jobId} stalled in ${queueName}`);
      });

      this.workers.set(queueName, worker);
      logger.info(`Worker registered for queue: ${queueName}`);
    }
  }

  /**
   * Add job to queue
   */
  async addJob(queueName, data, options = {}) {
    if (!this.isConnected) {
      // Fallback: process immediately without queue
      logger.debug(`Redis not connected, processing ${queueName} job synchronously`);
      return { queued: false, data };
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const job = await queue.add(queueName, data, {
      priority: options.priority || 0,
      delay: options.delay || 0,
      ...options,
    });

    logger.debug(`Job ${job.id} added to ${queueName}`);
    return job;
  }

  /**
   * Add bulk jobs
   */
  async addBulkJobs(queueName, jobs) {
    if (!this.isConnected) {
      logger.debug(`Redis not connected, skipping bulk job add`);
      return [];
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const bulkJobs = jobs.map((job) => ({
      name: queueName,
      data: job.data,
      opts: job.options || {},
    }));

    return await queue.addBulk(bulkJobs);
  }

  /**
   * Schedule recurring job
   */
  async scheduleRecurringJob(queueName, jobId, data, cronExpression) {
    if (!this.isConnected) {
      logger.warn(`Redis not connected, cannot schedule recurring job`);
      return null;
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    // Remove existing job with same ID
    const existingJobs = await queue.getRepeatableJobs();
    for (const job of existingJobs) {
      if (job.id === jobId) {
        await queue.removeRepeatableByKey(job.key);
      }
    }

    return await queue.add(jobId, data, {
      repeat: {
        pattern: cronExpression,
      },
      jobId,
    });
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(queueName) {
    if (!this.isConnected) {
      return { connected: false };
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);

    return {
      connected: true,
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + delayed,
    };
  }

  /**
   * Get all queue statistics
   */
  async getAllQueueStats() {
    const stats = {};
    for (const [name] of this.queues) {
      stats[name] = await this.getQueueStats(name);
    }
    return stats;
  }

  /**
   * Pause queue
   */
  async pauseQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }
    await queue.pause();
    logger.info(`Queue paused: ${queueName}`);
  }

  /**
   * Resume queue
   */
  async resumeQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }
    await queue.resume();
    logger.info(`Queue resumed: ${queueName}`);
  }

  /**
   * Clean old jobs
   */
  async cleanQueue(queueName, status = 'completed', grace = 3600000) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }
    const cleaned = await queue.clean(grace, 1000, status);
    logger.info(`Cleaned ${cleaned.length} ${status} jobs from ${queueName}`);
    return cleaned.length;
  }

  /**
   * Get job by ID
   */
  async getJob(queueName, jobId) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }
    return await queue.getJob(jobId);
  }

  /**
   * Get failed jobs
   */
  async getFailedJobs(queueName, start = 0, end = 10) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }
    return await queue.getFailed(start, end);
  }

  /**
   * Retry failed job
   */
  async retryJob(queueName, jobId) {
    const job = await this.getJob(queueName, jobId);
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }
    await job.retry();
    logger.info(`Job ${jobId} retried in ${queueName}`);
  }

  /**
   * Close all connections
   */
  async close() {
    // Close workers
    for (const [name, worker] of this.workers) {
      await worker.close();
      logger.info(`Worker closed: ${name}`);
    }

    // Close schedulers
    for (const [name, scheduler] of this.schedulers) {
      await scheduler.close();
      logger.info(`Scheduler closed: ${name}`);
    }

    // Close queues
    for (const [name, queue] of this.queues) {
      await queue.close();
      logger.info(`Queue closed: ${name}`);
    }

    // Close Redis connection
    if (this.connection) {
      await this.connection.quit();
      logger.info('Redis connection closed');
    }

    this.workers.clear();
    this.schedulers.clear();
    this.queues.clear();
    this.isConnected = false;
  }
}

module.exports = new JobQueueService();
