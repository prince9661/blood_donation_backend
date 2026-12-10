import { db } from '../config/database.js';
import { pointsRepository } from '../repositories/points.repository.js';

export const pointsService = {
  async getLeaderboard({ city }, pagination) {
    return pointsRepository.getLeaderboard({ city, ...pagination });
  },

  async listBadges() {
    return pointsRepository.listBadges();
  },

  async evaluateAndAwardBadges(userId, trx = db) {
    const [badges, totalDonations, criticalDonations, totalPoints] = await Promise.all([
      pointsRepository.listBadges(trx),
      pointsRepository.countConfirmedDonations(userId, trx),
      pointsRepository.countCriticalConfirmedDonations(userId, trx),
      pointsRepository.getUserBalance(userId, trx),
    ]);

    const awarded = [];
    for (const badge of badges) {
      let qualifies = false;
      if (badge.criteria_type === 'donations_count') {
        qualifies = totalDonations >= badge.criteria_value;
      } else if (badge.criteria_type === 'critical_donations') {
        qualifies = criticalDonations >= badge.criteria_value;
      } else if (badge.criteria_type === 'points_total') {
        qualifies = totalPoints >= badge.criteria_value;
      }

      if (qualifies) {
        const created = await pointsRepository.awardBadgeIfNotExists(userId, badge.id, trx);
        if (created) {
          awarded.push(badge);
        }
      }
    }

    return awarded;
  },
};

