import {
  BLOOD_GROUPS,
  canDonateTo,
  getCompatibleDonorGroups,
  getCompatibleRecipientGroups,
  isValidBloodGroup,
} from '../../src/utils/bloodCompatibility.js';

describe('Blood Compatibility Matrix', () => {
  test('O- is universal donor (can donate to all 8 blood groups)', () => {
    for (const recipient of BLOOD_GROUPS) {
      expect(canDonateTo('O-', recipient)).toBe(true);
    }
    expect(getCompatibleRecipientGroups('O-')).toHaveLength(8);
  });

  test('AB+ is universal recipient (can receive from all 8 blood groups)', () => {
    for (const donor of BLOOD_GROUPS) {
      expect(canDonateTo(donor, 'AB+')).toBe(true);
    }
    expect(getCompatibleDonorGroups('AB+')).toHaveLength(8);
  });

  test('O- recipient can only receive from O-', () => {
    expect(getCompatibleDonorGroups('O-')).toEqual(['O-']);
    expect(canDonateTo('O+', 'O-')).toBe(false);
    expect(canDonateTo('A-', 'O-')).toBe(false);
  });

  test('A+ can receive from O-, O+, A-, A+ only', () => {
    expect(getCompatibleDonorGroups('A+').sort()).toEqual(['A+', 'A-', 'O+', 'O-'].sort());
    expect(canDonateTo('B+', 'A+')).toBe(false);
  });

  test('invalid blood groups return false / empty arrays', () => {
    expect(isValidBloodGroup('X+')).toBe(false);
    expect(canDonateTo('X+', 'O+')).toBe(false);
    expect(getCompatibleDonorGroups('X+')).toEqual([]);
    expect(getCompatibleRecipientGroups('X+')).toEqual([]);
  });
});

