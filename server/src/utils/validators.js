import {
  OFFICIAL_BOARDING_POINTS,
  SEAT_PREFERENCES,
} from '../config/constants.js';

export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const COU_STUDENT_EMAIL_REGEX = /^[^\s@]+@stud\.cou\.ac\.bd$/i;
export const USERNAME_REGEX = /^[a-z0-9._-]{3,30}$/;

export function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

export function isCouStudentEmail(email) {
  return COU_STUDENT_EMAIL_REGEX.test(String(email || '').trim());
}

export function isValidBdPhone(phone) {
  return BD_PHONE_REGEX.test(String(phone || '').trim());
}

export function validateAccountFields(
  {
    fullName,
    studentId,
    username,
    email,
    phone,
    emergencyContact,
    password,
    defaultBoardingPoint,
    preferredSeatType,
  },
  { requireCouStudentEmail = false, validateBoarding = false } = {}
) {
  const errors = [];

  if (!fullName || fullName.length < 2) errors.push('Full name is required.');
  if (!studentId || studentId.length < 3) errors.push('Student / Staff ID is required.');
  if (!USERNAME_REGEX.test(username)) {
    errors.push('Username must be 3-30 characters (letters, numbers, ., _, -).');
  }
  if (requireCouStudentEmail ? !isCouStudentEmail(email) : !isValidEmail(email)) {
    errors.push(
      requireCouStudentEmail
        ? 'Registration is restricted to official @stud.cou.ac.bd email addresses.'
        : 'Valid email address is required.'
    );
  }
  if (!isValidBdPhone(phone)) {
    errors.push('Phone must be an 11-digit BD mobile number (01XXXXXXXXX).');
  }
  if (emergencyContact && !isValidBdPhone(emergencyContact)) {
    errors.push('Emergency contact must be an 11-digit BD mobile number (01XXXXXXXXX).');
  }
  if (validateBoarding) {
    if (!OFFICIAL_BOARDING_POINTS.includes(defaultBoardingPoint)) {
      errors.push('Select an official CoU boarding point.');
    }
    if (!SEAT_PREFERENCES.includes(preferredSeatType)) {
      errors.push('Select a valid seat preference.');
    }
  }
  if (!password || password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }

  return errors;
}
