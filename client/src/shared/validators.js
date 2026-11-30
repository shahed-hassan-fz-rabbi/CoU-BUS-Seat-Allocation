export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
export const COU_STUDENT_EMAIL_REGEX = /^[^\s@]+@stud\.cou\.ac\.bd$/i;

export function isValidBdPhone(value) {
  return BD_PHONE_REGEX.test(String(value || '').trim());
}

export function isCouStudentEmail(value) {
  return COU_STUDENT_EMAIL_REGEX.test(String(value || '').trim());
}
