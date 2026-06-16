const cron = require('node-cron');
const riskAnalyzer = require('../services/riskAnalyzer');
const alertService = require('../services/alertService');
const logger = require('../utils/logger');

/**
 * Scheduled Jobs
 * Automates periodic tasks like risk analysis and alert generation
 */
class ScheduledJobs {
  constructor() {
    this.jobs = [];
  }

  /**
   * Start all scheduled jobs
   */
  start() {
    logger.info('Starting scheduled jobs...');

    // Run risk analysis every 30 minutes
    const riskAnalysisJob = cron.schedule('*/30 * * * *', async () => {
      logger.info('Running scheduled risk analysis...');
      try {
        await riskAnalyzer.analyzeUnanalyzedTransactions(200);
        logger.info('Scheduled risk analysis completed');
      } catch (error) {
        logger.error('Error in scheduled risk analysis:', error);
      }
    });

    this.jobs.push(riskAnalysisJob);

    // Generate alert statistics every hour
    const alertStatsJob = cron.schedule('0 * * * *', async () => {
      logger.info('Generating alert statistics...');
      try {
        const stats = await alertService.getAlertStats(24);
        logger.info('Alert stats:', stats);
      } catch (error) {
        logger.error('Error generating alert stats:', error);
      }
    });

    this.jobs.push(alertStatsJob);

    logger.info(`Started ${this.jobs.length} scheduled jobs`);
  }

  /**
   * Stop all scheduled jobs
   */
  stop() {
    logger.info('Stopping scheduled jobs...');
    this.jobs.forEach(job => job.stop());
    this.jobs = [];
    logger.info('All scheduled jobs stopped');
  }
}

module.exports = new ScheduledJobs();
