/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Animal roles. Each role is a set of multipliers the rules read with roleMul();
// prefers tells CPUs which kind of food that role likes to fight with.
export const ROLES = {
  assault: {
    name: 'Assault', color: '#d8322a', prefers: 'ranged',
    desc: 'Ranged food hits 35% harder and reloads 14% faster.',
    rangedDamage: 1.35, rangedCooldown: 0.86,
  },
  tank: {
    name: 'Tank', color: '#7a4fb0', prefers: 'melee',
    desc: 'Melee hits 5% harder. Takes 20% less knockback and half as long dizzy.',
    meleeDamage: 1.05, knockbackTaken: 0.8, stunTaken: 0.5,
  },
  scout: {
    name: 'Scout', color: '#1f86c4', prefers: null,
    desc: 'Moves 12% faster, dash recharges 35% faster, melee hits from behind do 30% more, takes 20% less damage from thrown food, spots hidden animals from twice as far, and sees nearby rivals on the minimap.',
    moveSpeed: 1.12, dashCooldown: 0.65, backstab: 1.3, thrownTaken: 0.8, hiddenSight: 2, radar: 900,
  },
  support: {
    name: 'Support', color: '#3f9a4a', prefers: 'support',
    desc: 'Support food effects last 30% longer and each support item gets 30% more uses. Eating heals 10% more.',
    supportTime: 1.3, supportWear: 1 / 1.3, eatHeal: 1.1,
  },
};
export const ROLE_IDS = Object.keys(ROLES);

/** The multiplier a fighter's role gives for one key (1 if the role doesn't change it). */
export const roleMul = (f, key) => ROLES[f.animal?.role]?.[key] ?? 1;
