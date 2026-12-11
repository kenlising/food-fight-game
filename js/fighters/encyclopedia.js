/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Short encyclopedia entries for the animals: what they really are and a few true facts.
// title is the full common name; status is the IUCN Red List category (how close the species is to dying out).
export const ENCYCLOPEDIA = {
  carabao: {
    title: 'Carabao', local: 'Kalabaw', scientific: 'Bubalus bubalis (swamp buffalo)', status: 'Domestic animal', home: 'Farms all over the Philippines',
    desc: 'A strong, gentle water buffalo that has helped Filipino farmers plow rice fields for centuries.',
    facts: [
      'Widely known as the national animal of the Philippines and a symbol of hard work.',
      'It has few sweat glands, so it wallows in mud and water to keep cool.',
      'Carabao milk is used to make kesong puti (white cheese) and pastillas.',
      'In Pulilan, Bulacan, carabaos kneel in a parade during the Carabao Festival every May.',
    ],
  },
  tamaraw: {
    title: 'Tamaraw', local: 'Tamaraw', scientific: 'Bubalus mindorensis', status: 'Critically Endangered', home: 'Only on the island of Mindoro',
    desc: 'A small, wild buffalo found nowhere else on Earth, famous for being fierce and shy.',
    facts: [
      'It stands only about 1 metre tall at the shoulder.',
      'Its horns grow in a V shape, pointing straight back over its head.',
      'Only a few hundred are left in the wild, many in Mts. Iglit–Baco Natural Park.',
      'October is Tamaraw Month in the Philippines.',
    ],
  },
  tarsier: {
    title: 'Philippine tarsier', local: 'Mawmag', scientific: 'Carlito syrichta', status: 'Near Threatened', home: 'Forests of Bohol, Samar, Leyte and Mindanao',
    desc: 'One of the smallest primates in the world, small enough to sit in your palm.',
    facts: [
      'Each of its eyes is about as big as its brain.',
      'It can turn its head almost all the way around to look behind it.',
      'It can leap many times its own body length from tree to tree.',
      'It calls in pure ultrasound, too high for humans to hear.',
    ],
  },
  eagle: {
    title: 'Philippine eagle', local: 'Haribon (Haring Ibon, "king of birds")', scientific: 'Pithecophaga jefferyi', status: 'Critically Endangered',
    home: 'Rainforests of Luzon, Samar, Leyte and Mindanao',
    desc: 'One of the largest and most powerful eagles in the world, with a shaggy crown of feathers.',
    facts: [
      'Declared the national bird of the Philippines in 1995.',
      'Its wings span about 2 metres from tip to tip.',
      'Also called the monkey-eating eagle; it hunts from high in the forest.',
      'A pair raises only one chick about every two years.',
    ],
  },
  binturong: {
    title: 'Palawan binturong', local: 'Binturong (bearcat)', scientific: 'Arctictis binturong', status: 'Vulnerable', home: 'Forests of Palawan',
    desc: 'A shaggy, sleepy tree-climber nicknamed the bearcat, even though it is neither a bear nor a cat.',
    facts: [
      'Its closest relatives are civets.',
      'It smells like buttered popcorn, thanks to a chemical in its scent marks.',
      'Its tail can grip branches like an extra hand.',
      'It eats mostly fruit, especially figs, and spreads their seeds through the forest.',
    ],
  },
  crocodile: {
    title: 'Philippine crocodile', local: 'Buwaya', scientific: 'Crocodylus mindorensis', status: 'Critically Endangered', home: 'Rivers, lakes and marshes, found only in the Philippines',
    desc: 'A small freshwater crocodile found only in the Philippines, and one of the rarest crocodiles on Earth.',
    facts: [
      'It usually grows to under 3 metres long, small for a crocodile.',
      'It lives in fresh water, not the sea.',
      'Mothers guard their nests and help their hatchlings reach the water.',
      'Like other crocodiles, it can spin in a "death roll" to wrestle its prey.',
    ],
  },
  pangolin: {
    title: 'Philippine pangolin', local: 'Balintong', scientific: 'Manis culionensis', status: 'Critically Endangered', home: 'Palawan and nearby islands',
    desc: 'A shy, ant-eating mammal covered in overlapping scales, like a walking pine cone.',
    facts: [
      'Its scales are made of keratin, the same stuff as your fingernails.',
      'When scared, it rolls into a tight, armoured ball.',
      'It has no teeth: it laps up ants and termites with a long, sticky tongue.',
      'Pangolins are among the most illegally traded mammals in the world.',
    ],
  },
  mousedeer: {
    title: 'Philippine mouse-deer', local: 'Pilandok', scientific: 'Tragulus nigricans', status: 'Endangered', home: 'Only Balabac and nearby islands, Palawan',
    desc: 'A tiny, shy hoofed animal about the size of a cat, with a white-striped throat.',
    facts: [
      'It is not a true deer but a chevrotain, one of the smallest hoofed mammals.',
      'Males have no antlers, but grow small tusk-like teeth.',
      'Pilandok is also the clever trickster hero of Maranao folk tales.',
    ],
  },
  cockatoo: {
    title: 'Philippine cockatoo', local: 'Katala', scientific: 'Cacatua haematuropygia', status: 'Critically Endangered',
    home: 'Lowland forests and mangroves; a stronghold on Rasa Island, Palawan',
    desc: 'A small white cockatoo with a pale crest that it raises when excited, and a loud, harsh call.',
    facts: [
      'The feathers under its tail are bright red.',
      'Catching chicks for the pet trade pushed it close to extinction.',
      'Rasa Island in Palawan is protected as one of its last strongholds.',
    ],
  },
  wartypig: {
    title: 'Visayan warty pig', local: 'Baboy talunon', scientific: 'Sus cebifrons', status: 'Critically Endangered',
    home: 'Forests of Negros and Panay',
    desc: 'A rare wild pig with a pale stripe across its snout and fleshy warts on its face.',
    facts: [
      'It has three pairs of warts on its face.',
      'Males grow a long, spiky mane of hair in the breeding season.',
      'It has died out on most of the islands it once lived on, including Cebu.',
    ],
  },
  colugo: {
    title: 'Philippine flying lemur', local: 'Kagwang', scientific: 'Cynocephalus volans', status: 'Least Concern',
    home: 'Forests of Mindanao, Bohol, Samar and Leyte',
    desc: 'A tree-dwelling glider that is neither a lemur nor able to truly fly.',
    facts: [
      'It glides on a furry skin membrane that stretches from its neck to the tip of its tail.',
      'It can glide more than 100 metres from tree to tree.',
      'Mothers fold their membrane into a hammock to carry their baby.',
    ],
  },
  hornbill: {
    title: 'Rufous hornbill', local: 'Kalaw', scientific: 'Buceros hydrocorax', status: 'Vulnerable',
    home: 'Forests of Luzon, the Visayas and Mindanao',
    desc: 'A large hornbill with a huge red bill, eating mostly fruit and spreading seeds through the forest.',
    facts: [
      'It is called the "clock of the mountains" because it calls at regular times of day.',
      'While nesting, the female seals herself inside a tree hole; the male feeds her through a narrow slit.',
      'Its seed-spreading helps forests regrow.',
    ],
  },
};
