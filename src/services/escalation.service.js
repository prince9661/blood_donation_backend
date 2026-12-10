import { db } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getBoss } from '../jobs/boss.js';
import { bloodRequestRepository } from '../repositories/bloodRequest.repository.js';
import { responseRepository } from '../repositories/response.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { getCompatibleDonorGroups } from '../utils/bloodCompatibility.js';
import { notificationService } from './notification.service.js';

export const ESCALATION_QUEUE = 'blood-request-escalation';

async function getEscalationConfig() {
  const settings = await settingsRepository.getMap();
  const radii = Array.isArray(settings.escalation_radii_km)
    ? settings.escalation_radii_km
    : [2, 5, 10];
  const waitMap = settings.escalation_wait_seconds || {
    normal: 300,
    urgent: 300,
    critical: 120,
  };
  const cooldownDays = Number(settings.donor_cooldown_days ?? 90);
  const minAge = Number(settings.donor_min_age ?? 18);
  const maxAge = Number(settings.donor_max_age ?? 65);

  return { radii, waitMap, cooldownDays, minAge, maxAge };
}

export async function registerEscalationWorker() {
  const boss = await getBoss();
  if (!boss) return;

  await boss.createQueue(ESCALATION_QUEUE);
  await boss.work(
    ESCALATION_QUEUE,
    { pollingIntervalSeconds: env.NODE_ENV === 'test' ? 0.5 : 2 },
    async (jobs) => {
    const jobList = Array.isArray(jobs) ? jobs : [jobs];
    for (const job of jobList) {
      const { requestId, stage } = job.data;
      try {
        await escalationService.processStage(requestId, stage);
      } catch (err) {
        logger.error({ err, requestId, stage }, 'Escalation job failed');
        throw err;
      }
    }
  });
}

export const escalationService = {
  async startForRequest(requestId) {
    await this.processStage(requestId, 1);
  },

  async scheduleNextStage(requestId, nextStage, waitSeconds) {
    const boss = await getBoss();
    if (!boss) return null;

    const jobId = await boss.send(
      ESCALATION_QUEUE,
      { requestId, stage: nextStage },
      {
        startAfter: Math.max(1, Number(waitSeconds)),
        singletonKey: `req:${requestId}:stage:${nextStage}`,
      }
    );
    logger.info({ requestId, nextStage, waitSeconds, jobId }, 'Scheduled escalation stage');
    return jobId;
  },

  async cancelPendingForRequest(requestId) {
    const boss = await getBoss();
    if (!boss) return;

    try {
      const jobs = await db(`${env.PGBOSS_SCHEMA}.job`)
        .select('id')
        .where({ name: ESCALATION_QUEUE })
        .whereIn('state', ['created', 'retry'])
        .whereRaw(`data->>'requestId' = ?`, [requestId]);

      for (const j of jobs) {
        await boss.cancel(ESCALATION_QUEUE, j.id);
      }
    } catch (err) {
      logger.warn({ err, requestId }, 'Could not cancel pg-boss escalation jobs');
    }
  },

  async processStage(requestId, stage) {
    const request = await bloodRequestRepository.findById(requestId);
    if (!request) return { stopped: true, reason: 'not_found' };

    if (request.status !== 'open') {
      return { stopped: true, reason: `status_${request.status}` };
    }

    if (new Date(request.expires_at) <= new Date()) {
      await bloodRequestRepository.updateStatus(requestId, 'expired');
      return { stopped: true, reason: 'expired' };
    }

    const acceptedCount = await responseRepository.countAcceptedByRequest(requestId);
    if (acceptedCount >= request.units_needed) {
      return { stopped: true, reason: 'enough_acceptances' };
    }

    const { radii, waitMap, cooldownDays, minAge, maxAge } = await getEscalationConfig();
    const radiusKm = stage <= radii.length ? radii[stage - 1] : null;
    const compatibleDonorGroups = getCompatibleDonorGroups(request.blood_group);

    const donors = await bloodRequestRepository.findEligibleCompatibleDonors({
      requestId,
      requesterId: request.requester_id,
      compatibleDonorGroups,
      lat: request.lat,
      lng: request.lng,
      radiusKm,
      cooldownDays,
      minAge,
      maxAge,
    });

    const donorIds = donors.map((d) => d.donor_id);

    await db.transaction(async (trx) => {
      await bloodRequestRepository.updateStage(requestId, stage, trx);
      if (donorIds.length > 0) {
        await bloodRequestRepository.recordNotifications(requestId, donorIds, stage, trx);
        await notificationService.notifyUsers(
          {
            userIds: donorIds,
            type: 'blood_request_escalation',
            title: `${request.urgency.toUpperCase()}: ${request.blood_group} blood needed`,
            body: `${request.units_needed} unit(s) needed for ${request.patient_name}${request.city ? ` in ${request.city}` : ''}. Tap to respond.`,
            data: {
              requestId,
              bloodGroup: request.blood_group,
              urgency: request.urgency,
              stage,
            },
          },
          trx
        );
      }
    });

    const maxStages = radii.length + 1; // stages 1..3 are rings, stage 4 is all eligible users
    if (stage < maxStages) {
      const waitSeconds = Number(waitMap[request.urgency] ?? waitMap.normal ?? 300);
      await this.scheduleNextStage(requestId, stage + 1, waitSeconds);
    }

    return {
      stopped: false,
      stage,
      radiusKm,
      notifiedCount: donorIds.length,
    };
  },
};

