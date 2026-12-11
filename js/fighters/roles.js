/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Animal roles. Each role is a set of multipliers the rules read with roleMul();
// prefers tells CPUs which kind of food that role likes to fight with.
export const ROLES = {
  assault: {
    name: 'Assault', color: '#d8322a', prefers: 'ranged',
    desc: 'Ranged food hits 15% harder and reloads 10% faster.',
    rangedDamage: 1.15, rangedCooldown: 0.9,
  },
  tank: {
    name: 'Tank', color: '#7a4fb0', prefers: 'melee',
    desc: 'Melee hits 15% harder. Takes 40% less knockback and half as long dizzy.',
    meleeDamage: 1.15, knockbackTaken: 0.6, stunTaken: 0.5,
  },
  scout: {
    name: 'Scout', color: '#1f86c4', prefers: null,
    desc: 'Moves 6% faster, dash recharges 35% faster, spots hidden animals from twice as far, and sees nearby rivals on the minimap.',
    moveSpeed: 1.06, dashCooldown: 0.65, hiddenSight: 2, radar: 900,
  },
  support: {
    name: 'Support', color: '#3f9a4a', prefers: 'support',
    desc: 'Support food effects last 50% longer and each support item gets 50% more uses. Eating heals 15% more.',
    supportTime: 1.5, supportWear: 1 / 1.5, eatHeal: 1.15,
  },
};
export const ROLE_IDS = Object.keys(ROLES);

/** The multiplier a fighter's role gives for one key (1 if the role doesn't change it). */
export const roleMul = (f, key) => ROLES[f.animal?.role]?.[key] ?? 1;
