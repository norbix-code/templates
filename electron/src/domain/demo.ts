// What the live demo stores instead of a visitor's own details. The checkout
// page shows these, and the server writes them whatever the form sent
// (server/demo.ts), so the demo keeps no real name, email, phone or address.

export const DEMO_CUSTOMER = {
  firstName: 'Demo',
  lastName: 'Visitor',
  email: 'demo.visitor@example.com',
  phone: '+370 600 00000',
  country: 'LT',
  city: 'Vilnius',
  address: 'Demo street 1',
  postalCode: '01100',
};
