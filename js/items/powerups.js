/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Mystery lunchboxes. Opening one is a gamble: most give a buff, some a debuff.
// status: [effect name, seconds, value]; action: something that happens at once.
// w is how likely each one is compared with the others.
export const BOXES = [
  { id: 'espresso', label: 'Espresso! Zoomies', good: true, w: 3, status: ['speed', 8] },
  { id: 'chili', label: 'Chili! Spicy hits', good: true, w: 3, status: ['power', 8] },
  { id: 'pie', label: 'Pie-crust shield', good: true, w: 2, status: ['shield', 12, 40] },
  { id: 'smoothie', label: 'Smoothie! Healing', good: true, w: 2, status: ['regen', 6, 7] },
  { id: 'candy', label: 'Sugar rush!', good: true, w: 2, status: ['rapid', 8] },
  { id: 'growth', label: 'Giant snack!', good: true, w: 1, status: ['giant', 8] },
  { id: 'syrup', label: 'Syrup! So slow', good: false, w: 2, status: ['slow', 6] },
  { id: 'crash', label: 'Sugar crash', good: false, w: 2, status: ['weak', 6] },
  { id: 'butter', label: 'Butterfingers!', good: false, w: 1, action: 'drop' },
  { id: 'dizzy', label: 'Dizzy!', good: false, w: 1, status: ['stun', 1.2] },
  { id: 'stinky', label: "Stinky! Can't hide", good: false, w: 1, status: ['stinky', 10] },
  { id: 'sticky', label: 'Sticky paws: no dash', good: false, w: 1, status: ['sticky', 8] },
];

export const boxById = (id) => BOXES.find((b) => b.id === id);
