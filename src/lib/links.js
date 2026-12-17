export const LINKS = {
  whatsapp: 'https://chat.whatsapp.com/L9TaY99MpQa8Rll62AqvX0',
  youtube: 'https://www.youtube.com/@balteeWaseem',
  youtubeSession: 'https://www.youtube.com/watch?v=H41F_2iFMO8',
  instagram: 'https://www.instagram.com/spotscholars',
  facebookGroup: 'https://www.facebook.com/groups/1608483306030594/',
  linktree: 'https://linktr.ee/spotscholars',
  kaamdhoondo: 'https://kamdhondho.netlify.app/',
  balteeRecords: 'https://github.com/mehdee-waseem/baltee-records',
  balteeRecordsDownload: 'https://github.com/mehdee-waseem/baltee-records/releases/latest',
  email: 'spotscholars@gmail.com'
};

export const NAV = [
  { to: '/scholarships', label: 'Scholarships' },
  { to: '/programs', label: 'Programs' },
  { to: '/apply-direct', label: 'Apply direct', wideOnly: true }, // top bar only from 1280px; always in the mobile menu
  { to: '/universities', label: 'Universities' },
  { to: '/erasmus', label: 'Erasmus+' },
  { to: '/guide/pakistan', label: 'Guides', match: '/guide' },
  { to: '/resources', label: 'Resources' },
  { to: '/contact', label: 'Contact' }
];

export const GUIDE_NAV = [
  { slug: 'pakistan', label: 'Applying from Pakistan' },
  { slug: 'admissions', label: 'How to apply' },
  { slug: 'costs', label: 'Costs & tuition' },
  { slug: 'low-fees', label: 'Pay under €1,000' },
  { slug: 'visa', label: 'Student visa' },
  { slug: 'housing', label: 'Housing' },
  { slug: 'arrival', label: 'First weeks' }
];

// Time-sensitive alerts on the home page. They hide automatically after `until`.
export const ALERTS = [
  {
    until: '2027-05-31',
    text: 'Missed Études en France? See the Master\'s programmes at public universities that take direct applications from Pakistan, for under €5,000 a year.',
    to: '/apply-direct',
    cta: 'See the list'
  },
  {
    until: '2026-12-15',
    text: 'Deadline extended: Études en France (Pakistan) and the France Excellence Pakistan – Climate Change scholarship now close on 15 December 2026.',
    to: '/scholarships?q=climate',
    cta: 'See the scholarship'
  }
];
