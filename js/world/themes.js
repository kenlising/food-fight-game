/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Themed maps, each based on a scenic spot in the Philippines. A theme only changes
// looks and which props appear; the rules are the same everywhere.
// shape is what the rules use: tree (a canopy you can walk under, solid trunk),
// round (a solid ball) or crate (a solid box). look picks how the renderers draw it:
// palm, pine, hill, hut or ruin (leave it out for the plain shape).
// decor is the pattern of the flat patches on the ground (woven banig mats, towels, ponds...).
// buildings: the place's buildings and landmarks (see world/buildings.js); count is per
// solo-sized field and grows with the map's area, so a fraction means "now and then".
export const THEMES = {
  chocolate: {
    name: 'Chocolate Hills', place: 'Carmen, Bohol',
    blurb: 'More than a thousand grassy, cone-shaped hills that turn chocolate-brown in the dry season.',
    ground: '#86bf4f', groundSpecks: ['#78b144', '#96cc5e', '#6ca63c'], outside: '#3f6e2a', edge: '#7a5a2b',
    cover: { name: 'Cogon grass', color: '#8ab04a', light: '#b5cf6a', dots: '#efe6a8' },
    wall: { name: 'Bamboo fence', color: '#b08a3e', top: '#d8b45a' },
    burrow: 'Tarsier hollow', decor: { color: 'rgba(200,60,90,.45)', base: '#f4e2b8' },
    props: [
      { name: 'Chocolate hill', shape: 'round', look: 'hill', count: 14, r: [52, 76], solid: 1, base: '#9a6a3a', top: '#c08a50' },
      { name: 'Coconut palm', shape: 'tree', look: 'palm', count: 16, r: [46, 62], solid: 0.4, base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' },
      { name: 'Hay bale', shape: 'crate', look: 'hut', count: 3, r: [26, 28], solid: 1, base: '#c9a05a', top: '#8a6a3a' },
    ],
    buildings: [{ kind: 'kubo', count: 3 }, { kind: 'store', count: 1 }, { kind: 'church', count: 0.4 }],
  },
  boracay: {
    name: 'Boracay White Beach', place: 'Malay, Aklan',
    blurb: 'A long beach of powder-fine white sand beside clear turquoise water.',
    ground: '#f7f0de', groundSpecks: ['#ece2c8', '#fffaf0', '#e4d8ba'], outside: '#29b6c6', edge: '#7fd4dc',
    cover: { name: 'Sea grapes', color: '#5f9e44', light: '#86c060', dots: '#7a3a6a' },
    wall: { name: 'Bamboo fence', color: '#b08a3e', top: '#d8b45a' },
    burrow: 'Crab hole', decor: { color: 'rgba(41,182,198,.5)', base: '#ffffff' },
    props: [
      { name: 'Coconut palm', shape: 'tree', look: 'palm', count: 22, r: [48, 64], solid: 0.4, base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' },
      { name: 'Coral rock', shape: 'round', count: 14, r: [24, 38], solid: 1, base: '#c8b49c', top: '#e8dccb' },
      { name: 'Beach hut', shape: 'crate', look: 'hut', count: 3, r: [30, 32], solid: 1, base: '#d8b070', top: '#a07840' },
    ],
    buildings: [{ kind: 'cottage', count: 3 }, { kind: 'store', count: 1.2 }, { kind: 'lifeguard', count: 0.8 }, { kind: 'banca', count: 2.5 }],
  },
  banaue: {
    name: 'Banaue Rice Terraces', place: 'Ifugao',
    blurb: 'Rice terraces carved into the mountains by hand by the Ifugao people. Nearby terraces are a UNESCO World Heritage Site.',
    ground: '#7cbf52', groundSpecks: ['#6fb048', '#8ccc5e', '#5fa23e'], outside: '#3a6a3a', edge: '#6a5a42', terraces: true,
    cover: { name: 'Rice stalks', color: '#a8c84a', light: '#d4e07a', dots: '#e8c860' },
    wall: { name: 'Stone terrace wall', color: '#7a6a52', top: '#9c8a6a' },
    burrow: 'Stone culvert', decor: { color: 'rgba(255,255,255,.35)', base: '#9fd0e6' },
    props: [
      { name: 'Pine tree', shape: 'tree', look: 'pine', count: 14, r: [44, 58], solid: 0.4, base: '#6b4423', top: '#2f6e3a', light: '#4c9a52' },
      { name: 'Boulder', shape: 'round', count: 14, r: [24, 40], solid: 1, base: '#8c8a84', top: '#b2b0a8' },
      { name: 'Woodpile', shape: 'crate', look: 'hut', count: 3, r: [26, 28], solid: 1, base: '#7a5232', top: '#a88a52' },
    ],
    buildings: [{ kind: 'bale', count: 3 }, { kind: 'granary', count: 1.5 }, { kind: 'kubo', count: 0.8 }],
  },
  mayon: {
    name: 'Mayon Volcano', place: 'Albay',
    blurb: 'An active volcano famous for its near-perfect cone, with the Cagsawa church ruins, left by the 1814 eruption, at its foot.',
    ground: '#a8a090', groundSpecks: ['#9a9282', '#b8b0a0', '#8e8676'], outside: '#4a3a34', edge: '#5a4a40',
    cover: { name: 'Abaca plants', color: '#4f8f3a', light: '#77b85a', dots: '#c8e090' },
    wall: { name: 'Lava rock wall', color: '#4e4644', top: '#6e6462' },
    burrow: 'Lava tube', decor: { color: 'rgba(255,120,40,.4)', base: '#3e3634' },
    props: [
      { name: 'Lava boulder', shape: 'round', count: 18, r: [24, 40], solid: 1, base: '#4e4644', top: '#6e6462' },
      { name: 'Coconut palm', shape: 'tree', look: 'palm', count: 12, r: [46, 60], solid: 0.4, base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' },
      { name: 'Fallen church stones', shape: 'crate', look: 'ruin', count: 4, r: [30, 32], solid: 1, base: '#a8826a', top: '#c8a48a' },
    ],
    buildings: [{ kind: 'ruins', count: 0.4 }, { kind: 'kubo', count: 2 }, { kind: 'store', count: 1 }],
  },
};
export const THEME_IDS = Object.keys(THEMES);
