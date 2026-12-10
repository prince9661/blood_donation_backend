import { evaluateEligibility } from '../../src/services/user.service.js';

describe('Donor Eligibility Rules', () => {
  const defaultSettings = {
    donor_cooldown_days: 90,
    donor_min_age: 18,
    donor_max_age: 65,
  };

  test('eligible when age is within range, available is true, and no prior donation', () => {
    const result = evaluateEligibility(
      { dob: '1995-05-10', lastDonationAt: null, isAvailable: true },
      defaultSettings
    );
    expect(result.eligible).toBe(true);
    expect(result.reasons).toEqual([]);
    expect(result.nextEligibleDate).toBeNull();
  });

  test('ineligible when donated within cooldown window (90 days)', () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    const result = evaluateEligibility(
      { dob: '1995-05-10', lastDonationAt: tenDaysAgo, isAvailable: true },
      defaultSettings
    );
    expect(result.eligible).toBe(false);
    expect(result.nextEligibleDate).not.toBeNull();
    expect(result.reasons[0]).toMatch(/90 days/);
  });

  test('eligible when last donation was more than cooldown days ago', () => {
    const hundredDaysAgo = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString();
    const result = evaluateEligibility(
      { dob: '1995-05-10', lastDonationAt: hundredDaysAgo, isAvailable: true },
      defaultSettings
    );
    expect(result.eligible).toBe(true);
  });

  test('ineligible when under min age or over max age', () => {
    const youngDob = new Date(Date.now() - 16 * 365.25 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const youngResult = evaluateEligibility(
      { dob: youngDob, lastDonationAt: null, isAvailable: true },
      defaultSettings
    );
    expect(youngResult.eligible).toBe(false);
    expect(youngResult.reasons[0]).toMatch(/18 and 65/);

    const oldResult = evaluateEligibility(
      { dob: '1940-01-01', lastDonationAt: null, isAvailable: true },
      defaultSettings
    );
    expect(oldResult.eligible).toBe(false);
  });

  test('ineligible when availability is toggled off', () => {
    const result = evaluateEligibility(
      { dob: '1995-05-10', lastDonationAt: null, isAvailable: false },
      defaultSettings
    );
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain('Donor availability is currently toggled off');
  });
});

