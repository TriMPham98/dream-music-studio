// Tri's gear list (last updated Dec 8, 2026) — the text shown in the info card.

export const CATEGORIES = [
  { id: "keys", label: "Piano" },
  { id: "electric", label: "Electric guitars" },
  { id: "acoustic", label: "Acoustic & nylon" },
  { id: "strings", label: "Other strings" },
  { id: "pedals", label: "Pedalboard" },
  { id: "amp", label: "Amp" },
];

export const GEAR = [
  { id: "steinway", cat: "keys", name: "Steinway Grand Piano", detail: "Modelled in Blender (steinway-blender). Click the keys or press Play to use your computer keyboard. Click the lid to open or close it." },

  { id: "helloKittyStrat", cat: "electric", name: "Hello Kitty Stratocaster", detail: "Pink Strat with a single angled pickup and a red bow." },
  { id: "telecaster", cat: "electric", name: "Fender American Deluxe Telecaster", detail: "Cherry Sunburst over ash, with a maple neck and fretboard." },
  { id: "es355", cat: "electric", name: "Epiphone ES-355", detail: "Red semi-hollow with gold hardware, block inlays and a Varitone." },
  { id: "prs277", cat: "electric", name: "PRS 277 Baritone", detail: "27.7-inch scale baritone." },
  { id: "stratKnockoff", cat: "electric", name: "Strat knockoff", detail: "Three single coils, the classic way." },

  { id: "taylor", cat: "acoustic", name: "Taylor 214ce", detail: "Acoustic-electric, grand auditorium with a cutaway." },
  { id: "yamahaFSC", cat: "acoustic", name: "Yamaha FSC-TA TransAcoustic", detail: "Brown Sunburst. Built-in reverb and chorus with no amp. Bought used at Guitar Center on Sep 18, 2026." },
  { id: "yamahaCG", cat: "acoustic", name: "Yamaha CG-TA TransAcoustic Classical", detail: "Nylon-string, Natural. Bought used on Reverb, delivered Nov 4, 2026." },

  { id: "bass", cat: "strings", name: "Ibanez GSR205SM", detail: "5-string bass. Brown Burst, rosewood fretboard." },
  { id: "uke", cat: "strings", name: "Mitchell MU100CE", detail: "Acoustic-electric concert ukulele. Natural Koa." },

  { id: "volume", cat: "pedals", chain: 1, name: "Ernie Ball Volume/Tuner", detail: "1st in the chain." },
  { id: "whitey", cat: "pedals", chain: 2, name: "JHS Whitey Tighty", detail: "Compressor with built-in clean boost. 2nd in the chain." },
  { id: "fuzz69", cat: "pedals", chain: 3, name: "Fulltone '69 Fuzz", detail: "3rd in the chain." },
  { id: "ts9", cat: "pedals", chain: 4, name: "Ibanez TS9 Tube Screamer", detail: "4th in the chain." },
  { id: "mako", cat: "pedals", chain: 5, name: "Walrus Audio Mako Mark II", detail: "Modulation, delay, reverb and filter. 5th in the chain." },
  { id: "dd200", cat: "pedals", chain: 6, name: "Boss DD-200", detail: "Delay. 6th in the chain." },
  { id: "cloudburst", cat: "pedals", chain: 7, name: "Strymon Cloudburst", detail: "Reverb. 7th in the chain." },
  { id: "ditto", cat: "pedals", chain: 8, name: "TC Electronic Ditto Looper Plus", detail: "Looper. Last in the chain, into the amp." },
  { id: "psu", cat: "pedals", name: "Voodoo Lab Pedal Power 2 Plus", detail: "Powers the board, mounted underneath." },

  { id: "amp", cat: "amp", name: "Fender Hot Rod Deluxe IV", detail: "Tube combo, 1×12. The red jewel light is on." },
];

export const GEAR_BY_ID = Object.fromEntries(GEAR.map((g) => [g.id, g]));
