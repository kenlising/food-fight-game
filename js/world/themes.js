/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Themed maps, each based on a scenic spot in the Philippines. A theme only changes
// looks and which props appear; the rules are the same everywhere.
// shape is what the rules use: tree (a canopy you can walk under, solid trunk),
// round (a solid ball) or crate (a solid box). look picks how the renderers draw it:
// palm, pine, hill, hut or ruin (leave it out for the plain shape).
// decor is the pattern of the flat patches on the ground (woven banig mats, towels, ponds...).
// buildings: the place's buildings and landmarks (see world/buildings.js); count is per
// solo-sized field and grows with the map's area, so a fraction means "now and then".
// terrain: how the ground rises (world/terrain.js); mesas: raised plateaus with sheer rock cliffs
// (per solo-sized field), only climbable up a ramp; cliff: the colour of their rock.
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
    terrain: { style: 'cone', hills: 12, radius: [150, 240], height: [70, 120], mesas: 3, cliff: '#8a6a44' }, // the Chocolate Hills themselves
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
    terrain: { style: 'dune', hills: 10, radius: [220, 380], height: [20, 42], mesas: 2, cliff: '#c8b49c' }, // low sand dunes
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
    terrain: { style: 'terrace', hills: 6, radius: [320, 520], height: [90, 150], mesas: 3, cliff: '#7a6a52' }, // stepped rice terraces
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
    terrain: { style: 'dune', hills: 8, radius: [200, 320], height: [25, 55], volcano: 170, mesas: 3, cliff: '#4e4644' }, // lava ridges, and Mayon's slope rising to one side
  },
  elnido: {
    name: 'El Nido Lagoons', place: 'El Nido, Palawan',
    blurb: 'Sheer limestone cliffs rising out of hidden lagoons and little white-sand coves.',
    ground: '#d8d0a8', groundSpecks: ['#c8c098', '#e8e0b8', '#a8b878'], outside: '#1fa8b0', edge: '#6a6a62',
    cover: { name: 'Pandan shrubs', color: '#4f8f44', light: '#78b860', dots: '#e8e090' },
    wall: { name: 'Driftwood fence', color: '#9a8a72', top: '#c8b89a' },
    burrow: 'Sea cave', decor: { color: 'rgba(31,168,176,.5)', base: '#bfeff0' },
    props: [
      { name: 'Limestone pillar', shape: 'round', look: 'karst', count: 12, r: [40, 62], solid: 1, base: '#6a6a64', top: '#4f8f44' },
      { name: 'Coconut palm', shape: 'tree', look: 'palm', count: 16, r: [46, 62], solid: 0.4, base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' },
      { name: 'Kayak stack', shape: 'crate', look: 'hut', count: 3, r: [26, 28], solid: 1, base: '#e8a040', top: '#2f7fd8' },
    ],
    buildings: [{ kind: 'cottage', count: 2.5 }, { kind: 'banca', count: 3 }, { kind: 'store', count: 1 }],
    terrain: { style: 'cone', hills: 9, radius: [150, 230], height: [100, 150], mesas: 5, cliff: '#7a7a72' }, // steep limestone knolls
  },
  vigan: {
    name: 'Vigan Heritage Town', place: 'Vigan, Ilocos Sur',
    blurb: 'Cobblestone streets lined with Spanish-era stone houses, horse-drawn calesas and burnay clay jars. A UNESCO World Heritage City.',
    ground: '#b8a082', groundSpecks: ['#a89072', '#c8b092', '#98826a'], outside: '#6a8a4a', edge: '#7a5a3a', cobbles: true,
    cover: { name: 'Bougainvillea', color: '#5a8a3a', light: '#7aaa52', dots: '#e83a8a' },
    wall: { name: 'Brick wall', color: '#a8583a', top: '#c8785a' },
    burrow: 'Old cellar', decor: { color: 'rgba(160,70,40,.35)', base: '#e8d8b8' },
    props: [
      { name: 'Burnay jar', shape: 'round', look: 'jar', count: 16, r: [22, 30], solid: 1, base: '#5e4030', top: '#8a6a4a' },
      { name: 'Acacia tree', shape: 'tree', count: 12, r: [52, 66], solid: 0.4, base: '#6b4423', top: '#4f8a3a', light: '#6aa652' },
      { name: 'Calesa', shape: 'crate', look: 'calesa', count: 4, r: [28, 30], solid: 1, base: '#2a2a2e', top: '#d8b45a' },
    ],
    buildings: [{ kind: 'bahaynabato', count: 3.5 }, { kind: 'church', count: 0.6 }, { kind: 'store', count: 1 }],
    terrain: { style: 'dune', hills: 7, radius: [260, 420], height: [30, 60], mesas: 2, cliff: '#a89070' }, // gentle rises, like the hill under Bantay's bell tower
  },
  batanes: {
    name: 'Batanes Rolling Hills', place: 'Batan Island, Batanes',
    blurb: 'Windswept green hills above the sea, dotted with Ivatan stone houses built with thick walls and grass roofs to stand up to typhoons.',
    ground: '#7cc456', groundSpecks: ['#6eb64a', '#8ad064', '#62a840'], outside: '#2a8ab8', edge: '#8a8676',
    cover: { name: 'Cogon grass', color: '#8ab04a', light: '#b5cf6a', dots: '#efe6a8' },
    wall: { name: 'Stone hedge', color: '#9a968a', top: '#b8b4a6' },
    burrow: 'Stone cellar', decor: { color: 'rgba(255,255,255,.35)', base: '#d8e8c0' },
    props: [
      { name: 'Grazing cow', shape: 'round', look: 'cow', count: 8, r: [24, 28], solid: 1, base: '#8a5a3a', top: '#e8c8b0' },
      { name: 'Limestone boulder', shape: 'round', count: 14, r: [24, 40], solid: 1, base: '#b8b4a6', top: '#d8d4c8' },
      { name: 'Lighthouse', shape: 'round', look: 'lighthouse', count: 1.5, r: [30, 32], solid: 1, base: '#f4f0e8', top: '#5a6a6a' },
    ],
    buildings: [{ kind: 'ivatan', count: 3 }, { kind: 'church', count: 0.5 }, { kind: 'store', count: 1 }],
    terrain: { style: 'dune', hills: 9, radius: [320, 520], height: [70, 120], mesas: 4, cliff: '#8a8676' }, // big rolling hills
  },
  siargao: {
    name: 'Siargao Island', place: 'General Luna, Surigao del Norte',
    blurb: 'The surfing capital of the Philippines: coconut forests, mangroves and the famous Cloud 9 wave with its boardwalk.',
    ground: '#d8d0a0', groundSpecks: ['#c8c090', '#e8e0b8', '#a8b878'], outside: '#1fa0c0', edge: '#8a7a5a',
    cover: { name: 'Mangrove saplings', color: '#3f7a3a', light: '#62a052', dots: '#c8e090' },
    wall: { name: 'Bamboo fence', color: '#b08a3e', top: '#d8b45a' },
    burrow: 'Tidal cave', decor: { color: 'rgba(31,160,192,.45)', base: '#c8f0f4' },
    props: [
      { name: 'Coconut palm', shape: 'tree', look: 'palm', count: 28, r: [48, 64], solid: 0.4, base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' },
      { name: 'Mangrove', shape: 'tree', look: 'mangrove', count: 8, r: [50, 62], solid: 0.5, base: '#5a4030', top: '#2f6a34', light: '#4c8a46' },
      { name: 'Surfboard rack', shape: 'crate', look: 'surfboards', count: 4, r: [26, 28], solid: 1, base: '#8a6038', top: '#e8503a' },
    ],
    buildings: [{ kind: 'cottage', count: 2.5 }, { kind: 'boardwalk', count: 1 }, { kind: 'store', count: 1 }, { kind: 'banca', count: 2 }],
    terrain: { style: 'dune', hills: 8, radius: [200, 340], height: [18, 36], mesas: 2, cliff: '#8a8070' }, // low sandy rises
  },
  apo: {
    name: 'Mount Apo', place: 'Davao and Cotabato, Mindanao',
    blurb: 'The highest mountain in the Philippines: a sleeping volcano with mossy forests and steaming sulfur vents near the top.',
    ground: '#5e9a48', groundSpecks: ['#548e40', '#6ca856', '#4a8238'], outside: '#3a5a3a', edge: '#4a4a3a',
    cover: { name: 'Ferns', color: '#3f8a3a', light: '#64ac56', dots: '#a8d870' },
    wall: { name: 'Fallen log', color: '#6b4a2a', top: '#5e8a3a' },
    burrow: 'Root hollow', decor: { color: 'rgba(216,192,64,.4)', base: '#4a6a3a' },
    props: [
      { name: 'Mossy tree', shape: 'tree', look: 'mossy', count: 18, r: [48, 62], solid: 0.45, base: '#5a4630', top: '#3f7a3a', light: '#7aaa4a' },
      { name: 'Sulfur vent', shape: 'round', look: 'vent', count: 6, r: [26, 34], solid: 1, base: '#d8c040', top: '#f4f0a0' },
      { name: 'Boulder', shape: 'round', count: 12, r: [24, 40], solid: 1, base: '#7a786e', top: '#9a988e' },
    ],
    buildings: [{ kind: 'kubo', count: 3 }, { kind: 'store', count: 1 }],
    terrain: { style: 'cone', hills: 10, radius: [180, 280], height: [60, 110], volcano: 200, mesas: 4, cliff: '#6a665e' }, // forested knolls on the volcano's long slope
  },
};
export const THEME_IDS = Object.keys(THEMES);
