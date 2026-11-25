// The public demo organization (Northbridge Logistics) and its people, used by npm run seed:demo.
// Passwords are never stored here: every demo user gets SEED_PASSWORD (DEMO_PASSWORD in the
// nightly reset workflow).

export const DEMO_ORG = { name: 'Northbridge Logistics', slug: 'northbridge' };

// Keyed by a short handle that says the role, like db/seeds/users.js. demo-tickets.js refers
// to requesters and assignees by these handles.
export const DEMO_USERS = {
  admin: {
    name: 'Priya Shah',
    email: 'priya.shah@northbridge.test',
    role: 'admin',
    department: 'IT',
  },
  tech1: {
    name: 'Marcus Bell',
    email: 'marcus.bell@northbridge.test',
    role: 'technician',
    department: 'IT',
  },
  tech2: {
    name: 'Lena Okafor',
    email: 'lena.okafor@northbridge.test',
    role: 'technician',
    department: 'IT',
  },
  tech3: {
    name: 'Diego Alvarez',
    email: 'diego.alvarez@northbridge.test',
    role: 'technician',
    department: 'IT',
  },
  user1: {
    name: 'Hannah Cole',
    email: 'hannah.cole@northbridge.test',
    role: 'end_user',
    department: 'Dispatch',
  },
  user2: {
    name: 'Tom Becker',
    email: 'tom.becker@northbridge.test',
    role: 'end_user',
    department: 'Warehouse',
  },
  user3: {
    name: 'Aisha Rahman',
    email: 'aisha.rahman@northbridge.test',
    role: 'end_user',
    department: 'Finance',
  },
  user4: {
    name: 'Kevin Walsh',
    email: 'kevin.walsh@northbridge.test',
    role: 'end_user',
    department: 'Sales',
  },
  user5: {
    name: 'Mei Lin',
    email: 'mei.lin@northbridge.test',
    role: 'end_user',
    department: 'HR',
  },
  user6: {
    name: 'Jake Turner',
    email: 'jake.turner@northbridge.test',
    role: 'end_user',
    department: 'Fleet Maintenance',
  },
  user7: {
    name: 'Sofia Rossi',
    email: 'sofia.rossi@northbridge.test',
    role: 'end_user',
    department: 'Customer Service',
  },
  user8: {
    name: 'Owen Price',
    email: 'owen.price@northbridge.test',
    role: 'end_user',
    department: 'Operations',
  },
};
