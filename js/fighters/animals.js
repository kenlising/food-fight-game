/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The playable animals, all from the Philippines (a match uses 8 of them). Everyone starts with the same
// food; what makes each one different is their role (roles.js: at least two animals per role),
// stats, skill and ultimate (skills.js). Real-life facts are in encyclopedia.js.
// ear and face pick the drawing style (render2d/sprites.js).
export const ANIMALS = [
  { id: 'carabao', role: 'support', name: 'Carabao', skill: 'wallow', ult: 'harvest', hp: 170, speed: 2.95,
    body: '#7d7c86', belly: '#b9b7c0', accent: '#3e3c44', ear: 'crescent', face: 'muzzle' },
  { id: 'tamaraw', role: 'tank', name: 'Tamaraw', skill: 'horncharge', ult: 'mindoropride', hp: 235, speed: 2.85,
    body: '#4a4048', belly: '#7a6e76', accent: '#2a2428', ear: 'vhorns', face: 'muzzle' },
  { id: 'tarsier', role: 'scout', name: 'Tarsier', skill: 'bigleap', ult: 'ultrasound', hp: 160, speed: 3.8,
    body: '#b8946a', belly: '#e8d2ac', accent: '#7a5a3a', ear: 'wide', face: 'tarsier' },
  { id: 'eagle', role: 'assault', name: 'Eagle', skill: 'talondive', ult: 'haringibon', hp: 140, speed: 3.4,
    body: '#d6b682', belly: '#fbf6ec', accent: '#6a4a2e', ear: 'crest', face: 'hookbeak' },
  { id: 'binturong', role: 'support', name: 'Binturong', skill: 'figforage', ult: 'popcornmusk', hp: 175, speed: 3.25,
    body: '#34302f', belly: '#575150', accent: '#b9b2a8', ear: 'tufted', face: 'bearcat' },
  { id: 'crocodile', role: 'assault', name: 'Crocodile', skill: 'ambush', ult: 'deathroll', hp: 150, speed: 3.15,
    body: '#7c9a4c', belly: '#e2e0a6', accent: '#4a6a2c', ear: 'croc', face: 'croc' },
  { id: 'pangolin', role: 'tank', name: 'Pangolin', skill: 'curl', ult: 'antfeast', hp: 220, speed: 2.95,
    body: '#9a6a42', belly: '#efd9bc', accent: '#6e4628', ear: 'none', face: 'pangolin' },
  { id: 'mousedeer', role: 'scout', name: 'Mouse-deer', skill: 'hide', ult: 'pilandoktrick', hp: 160, speed: 3.95,
    body: '#a8743f', belly: '#f4e2c6', accent: '#5a3a1c', ear: 'tall', face: 'deer' },
  { id: 'cockatoo', role: 'assault', name: 'Cockatoo', skill: 'screech', ult: 'flockcall', hp: 160, speed: 3.45,
    body: '#f8f6f0', belly: '#ffffff', accent: '#e8d880', ear: 'cockcrest', face: 'smallbeak' },
  { id: 'wartypig', role: 'tank', name: 'Warty pig', skill: 'tusktoss', ult: 'maneup', hp: 195, speed: 2.95,
    body: '#4e4340', belly: '#6e625e', accent: '#1e1816', ear: 'mane', face: 'pigsnout' },
  { id: 'colugo', role: 'scout', name: 'Flying lemur', skill: 'glide', ult: 'glideraid', hp: 160, speed: 3.75,
    body: '#8e8672', belly: '#b8ae96', accent: '#5e5646', ear: 'membrane', face: 'colugo' },
  { id: 'hornbill', role: 'support', name: 'Hornbill', skill: 'clockcall', ult: 'sealednest', hp: 150, speed: 3.25,
    body: '#c47a44', belly: '#e0a070', accent: '#e8382a', ear: 'none', face: 'hornbill' },
];

export const animalById = (id) => ANIMALS.find((a) => a.id === id);
