export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/**
 * Maps each donor blood group to the recipient blood groups it can donate to (whole blood / RBC).
 */
export const DONOR_TO_RECIPIENT = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

/**
 * Maps each recipient blood group to the donor blood groups it can safely receive from.
 */
export const RECIPIENT_TO_DONOR = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function isValidBloodGroup(group) {
  return BLOOD_GROUPS.includes(group);
}

export function canDonateTo(donorGroup, recipientGroup) {
  if (!isValidBloodGroup(donorGroup) || !isValidBloodGroup(recipientGroup)) {
    return false;
  }
  return DONOR_TO_RECIPIENT[donorGroup].includes(recipientGroup);
}

export function getCompatibleDonorGroups(recipientGroup) {
  if (!isValidBloodGroup(recipientGroup)) {
    return [];
  }
  return [...RECIPIENT_TO_DONOR[recipientGroup]];
}

export function getCompatibleRecipientGroups(donorGroup) {
  if (!isValidBloodGroup(donorGroup)) {
    return [];
  }
  return [...DONOR_TO_RECIPIENT[donorGroup]];
}

