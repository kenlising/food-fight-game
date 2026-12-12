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
  flyingfox: {
    title: 'Golden-crowned flying fox', local: 'Kabog', scientific: 'Acerodon jubatus', status: 'Endangered',
    home: 'Forests across the Philippines',
    desc: 'A giant fruit bat with a golden crown of fur, found only in the Philippines.',
    facts: [
      'It is one of the biggest bats in the world, with wings that can spread about 1.7 metres.',
      'It eats fruit, especially figs, and spreads the seeds as it flies, helping forests regrow.',
      'By day it rests in big colonies, often sharing the roost with large flying foxes.',
      'It is found only in the Philippines.',
    ],
  },
  leopardcat: {
    title: 'Philippine leopard cat', local: 'Maral', scientific: 'Prionailurus bengalensis', status: 'Least Concern (the species)',
    home: 'Forests and farms of Palawan, Panay, Negros and Cebu',
    desc: 'A small spotted wild cat, about the size of a house cat.',
    facts: [
      'It is the only wild cat in the Philippines.',
      'It helps farmers by hunting rats in rice and sugarcane fields.',
      'It is a good swimmer, unlike most cats.',
      'It hunts mostly at night.',
    ],
  },
  hawksbill: {
    title: 'Hawksbill sea turtle', local: 'Pawikan', scientific: 'Eretmochelys imbricata', status: 'Critically Endangered',
    home: 'Coral reefs and nesting beaches around the Philippines',
    desc: 'A sea turtle with a narrow, pointed beak and a shell of beautiful overlapping plates.',
    facts: [
      'Its pointed beak, like a hawk’s, gives it its name.',
      'It eats sponges on coral reefs, which helps keep reefs healthy.',
      'Females come back to the same beaches where they hatched to lay their eggs.',
      'Its shell was once made into "tortoiseshell" jewellery; that trade is now banned worldwide.',
    ],
  },
  pheasant: {
    title: 'Palawan peacock-pheasant', local: 'Tandikan', scientific: 'Polyplectron napoleonis', status: 'Vulnerable',
    home: 'Lowland forests of Palawan',
    desc: 'A shy forest bird; the male shines blue-green and has eyespots on his tail.',
    facts: [
      'To show off, the male fans out his tail and its shining eyespots.',
      'Only males have the shiny crest; females are brown and hard to spot.',
      'It lives on the forest floor and would rather run than fly.',
      'It is found only on Palawan.',
    ],
  },
  dove: {
    title: 'Luzon bleeding-heart', local: 'Puñalada', scientific: 'Gallicolumba luzonica', status: 'Near Threatened',
    home: 'Forest floors of Luzon and Polillo',
    desc: 'A shy ground dove with a red patch on its white chest that looks just like a wound.',
    facts: [
      'Its local name, puñalada, means a stab with a dagger, because of the red patch.',
      'It spends most of its time walking on the forest floor and flies only short distances.',
      'It eats seeds, berries and small insects it finds among fallen leaves.',
      'It is found only in the Philippines.',
    ],
  },
  junglefowl: {
    title: 'Red junglefowl', local: 'Labuyo', scientific: 'Gallus gallus', status: 'Least Concern',
    home: 'Forest edges across the Philippines',
    desc: 'The wild bird that all farm chickens come from.',
    facts: [
      'Every chicken in the world is descended from the red junglefowl.',
      'Roosters have sharp spurs on the backs of their legs for fighting.',
      'Unlike most farm chickens, it can fly well enough to roost up in trees.',
      'Roosters crow loudly at dawn to claim their patch of forest.',
    ],
  },
  dugong: {
    title: 'Dugong', local: 'Duyong', scientific: 'Dugong dugon', status: 'Vulnerable',
    home: 'Shallow seagrass beds, such as around Palawan',
    desc: 'A gentle "sea cow" that grazes on underwater meadows of seagrass.',
    facts: [
      'It eats only seagrass, up to dozens of kilograms a day.',
      'Its closest living relatives are elephants, not whales or seals.',
      'Sailors long ago may have mistaken dugongs for mermaids.',
      'It must come up to breathe, usually every few minutes.',
    ],
  },
  spotdeer: {
    title: 'Visayan spotted deer', local: 'Usa', scientific: 'Rusa alfredi', status: 'Endangered',
    home: 'Forests of Panay and Negros',
    desc: 'A small, dark-brown deer covered in pale spots: one of the rarest deer in the world.',
    facts: [
      'It now lives wild only on the islands of Panay and Negros.',
      'It is mostly active at dawn, dusk and night.',
      'Only the males grow antlers.',
      'It is found only in the Philippines.',
    ],
  },
};
