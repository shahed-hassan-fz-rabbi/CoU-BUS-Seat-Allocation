export const ALLOWED_ROLES = ['Rider', 'Checker', 'Transport Admin', 'Super Admin'];

export const ADMIN_ROLES = ['Transport Admin', 'Super Admin'];

export const OFFICIAL_BOARDING_POINTS = [
  'Campus Gate',
  'Kotbari',
  'Kandirpar',
  'Tomsom Bridge',
  'Racecourse',
  'Shashongacha',
];

export const SEAT_PREFERENCES = ['Window', 'Aisle', 'Front', 'Any'];

export const ROLE_REDIRECT_MAP = {
  Rider: '/profile',
  Checker: '/checker',
  'Transport Admin': '/admin/users',
  'Super Admin': '/admin/users',
};
