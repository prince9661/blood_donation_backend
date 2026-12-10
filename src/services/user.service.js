import { donationRepository } from '../repositories/donation.repository.js';
import { pointsRepository } from '../repositories/points.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { NotFoundError } from '../utils/ApiError.js';

function calculateAge(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const m = today.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age--;
  }
  return age;
}

export function evaluateEligibility({ dob, lastDonationAt, isAvailable }, settingsMap) {
  const cooldownDays = Number(settingsMap.donor_cooldown_days ?? 90);
  const minAge = Number(settingsMap.donor_min_age ?? 18);
  const maxAge = Number(settingsMap.donor_max_age ?? 65);

  const reasons = [];
  const age = calculateAge(dob);

  if (age !== null && (age < minAge || age > maxAge)) {
    reasons.push(`Age must be between ${minAge} and ${maxAge}`);
  }

  let nextEligibleDate = null;
  if (lastDonationAt) {
    const last = new Date(lastDonationAt);
    const eligibleAt = new Date(last.getTime() + cooldownDays * 24 * 60 * 60 * 1000);
    if (eligibleAt > new Date()) {
      reasons.push(`Must wait ${cooldownDays} days between donations`);
      nextEligibleDate = eligibleAt.toISOString();
    }
  }

  if (isAvailable === false) {
    reasons.push('Donor availability is currently toggled off');
  }

  return {
    eligible: reasons.length === 0,
    age,
    cooldownDays,
    minAge,
    maxAge,
    lastDonationAt: lastDonationAt || null,
    nextEligibleDate,
    reasons,
  };
}

export const userService = {
  async getMe(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return user;
  },

  async updateMe(userId, input) {
    const userFields = {};
    const donorFields = {};

    if (input.name !== undefined) userFields.name = input.name;
    if (input.phone !== undefined) userFields.phone = input.phone;
    if (input.dob !== undefined) userFields.dob = input.dob;
    if (input.gender !== undefined) userFields.gender = input.gender;

    if (input.bloodGroup !== undefined) donorFields.blood_group = input.bloodGroup;
    if (input.city !== undefined) donorFields.city = input.city;

    return userRepository.updateProfile(userId, userFields, donorFields);
  },

  async updateLocation(userId, { lat, lng, city }) {
    return userRepository.updateLocation(userId, { lat, lng, city });
  },

  async updateAvailability(userId, isAvailable) {
    return userRepository.updateAvailability(userId, isAvailable);
  },

  async deleteMe(userId) {
    await userRepository.softDelete(userId);
  },

  async registerDeviceToken(userId, { token, platform }) {
    return userRepository.upsertDeviceToken(userId, token, platform);
  },

  async removeDeviceToken(userId, tokenId) {
    const deleted = await userRepository.deleteDeviceToken(userId, tokenId);
    if (!deleted) {
      throw new NotFoundError('Device token not found');
    }
  },

  async checkEligibility(userId) {
    const [user, settingsMap] = await Promise.all([
      userRepository.findById(userId),
      settingsRepository.getMap(),
    ]);
    if (!user) throw new NotFoundError('User not found');

    return evaluateEligibility(
      {
        dob: user.dob,
        lastDonationAt: user.last_donation_at,
        isAvailable: user.is_available,
      },
      settingsMap
    );
  },

  async getMyDonations(userId, pagination) {
    return donationRepository.list({ donorId: userId, ...pagination });
  },

  async getMyPoints(userId, pagination) {
    const [balance, ledger] = await Promise.all([
      pointsRepository.getUserBalance(userId),
      pointsRepository.getUserLedger(userId, pagination),
    ]);
    return { balance, ledger };
  },

  async getMyBadges(userId) {
    return pointsRepository.getUserBadges(userId);
  },
};

