import { Server } from 'socket.io';
import { Game }   from './Game';
import { Player } from './Player';

/* ══════════════════════════════════════════════════════════════
   WORD BANK  — English + 4 more languages, 8 categories each
══════════════════════════════════════════════════════════════ */
type LangBank = Record<string, string[]>;

const WORDS: Record<string, LangBank> = {

  /* ── English ── */
  en: {
    mixed: [
      'apple','guitar','elephant','bicycle','mountain','umbrella','pizza','dragon',
      'robot','ocean','castle','tornado','penguin','spaceship','lighthouse','volcano',
      'compass','submarine','telescope','rainbow','cactus','pirate','wizard','mermaid',
      'dinosaur','cupcake','fireworks','igloo','ninja','trampoline',
    ],
    animals: [
      'elephant','giraffe','penguin','dolphin','kangaroo','octopus','butterfly',
      'crocodile','flamingo','cheetah','zebra','panda','koala','jaguar','pelican',
      'seahorse','platypus','chameleon','narwhal','axolotl','hedgehog','armadillo',
      'chinchilla','capybara','okapi',
    ],
    food: [
      'pizza','spaghetti','hamburger','sushi','croissant','avocado','pancake',
      'burrito','cheesecake','popcorn','taco','waffle','smoothie','doughnut',
      'pretzel','dumpling','lasagna','kebab','fondue','churros','ramen',
      'tiramisu','guacamole','enchilada','baklava',
    ],
    sports: [
      'basketball','volleyball','swimming','cycling','gymnastics','skateboard',
      'archery','wrestling','badminton','surfing','hockey','baseball','tennis',
      'skiing','boxing','fencing','rowing','diving','karate','cricket',
      'snowboard','lacrosse','polo','curling','javelin',
    ],
    technology: [
      'computer','smartphone','keyboard','headphones','satellite','robot','printer',
      'charger','microscope','telescope','drone','laptop','camera','joystick',
      'calculator','scanner','projector','antenna','circuit','algorithm',
      'touchscreen','hologram','microchip','firewall','bandwidth',
    ],
    nature: [
      'mountain','waterfall','volcano','rainbow','tornado','glacier','desert',
      'forest','ocean','canyon','sunrise','lightning','earthquake','blizzard',
      'meteor','hurricane','tsunami','aurora','quicksand','stalactite',
      'mangrove','tundra','savannah','fjord','geyser',
    ],
    objects: [
      'umbrella','compass','lantern','backpack','scissors','calendar','hammer',
      'trophy','candle','anchor','hourglass','magnifier','briefcase','balloon',
      'parachute','pulley','catapult','abacus','boomerang','sundial',
      'periscope','sextant','bellows','crowbar','cauldron',
    ],
    actions: [
      'running','jumping','dancing','swimming','cooking','painting','climbing',
      'fishing','sleeping','laughing','reading','singing','flying','surfing',
      'juggling','sneezing','yawning','whistling','meditating','somersaulting',
      'skateboarding','knitting','sculpting','conducting','eavesdropping',
    ],
  },

  /* ── Hindi ── */
  hi: {
    mixed: [
      'सेब','गिटार','हाथी','साइकिल','पहाड़','छाता','पिज्जा','अजगर',
      'रोबोट','समुद्र','किला','बवंडर','पेंगुइन','अंतरिक्षयान','प्रकाशस्तंभ','ज्वालामुखी',
      'कम्पास','पनडुब्बी','दूरबीन','इंद्रधनुष','कैक्टस','समुद्री डाकू','जादूगर','जलपरी',
      'डायनासोर','कपकेक','आतिशबाजी','इग्लू','निंजा','ट्रैम्पोलिन',
    ],
    animals: [
      'हाथी','जिराफ','पेंगुइन','डॉल्फिन','कंगारू','ऑक्टोपस','तितली',
      'मगरमच्छ','राजहंस','चीता','ज़ेबरा','पांडा','कोआला','तेंदुआ','पेलिकन',
      'समुद्री घोड़ा','प्लैटिपस','गिरगिट','नार्वेल','गधा','हेजहोग','आर्माडिलो',
      'चिनचिला','कैपीबारा','ओकापी',
    ],
    food: [
      'पिज्जा','पास्ता','बर्गर','सुशी','क्रोसां','एवोकाडो','पैनकेक',
      'बरिटो','चीजकेक','पॉपकॉर्न','टाको','वेफल','स्मूदी','डोनट',
      'प्रेट्ज़ेल','डम्पलिंग','लज़ान्या','कबाब','फोंड्यू','चुरोस','रामेन',
      'तिरामिसु','ग्वाकामोल','एनचिलाडा','बकलावा',
    ],
    sports: [
      'बास्केटबॉल','वॉलीबॉल','तैराकी','साइकिलिंग','जिमनास्टिक','स्केटबोर्ड',
      'तीरंदाजी','कुश्ती','बैडमिंटन','सर्फिंग','हॉकी','बेसबॉल','टेनिस',
      'स्कीइंग','मुक्केबाजी','तलवारबाजी','नौकायन','डाइविंग','कराटे','क्रिकेट',
      'स्नोबोर्ड','लैक्रोस','पोलो','कर्लिंग','भाला फेंक',
    ],
    technology: [
      'कंप्यूटर','स्मार्टफोन','कीबोर्ड','हेडफोन','उपग्रह','रोबोट','प्रिंटर',
      'चार्जर','सूक्ष्मदर्शी','दूरबीन','ड्रोन','लैपटॉप','कैमरा','जॉयस्टिक',
      'कैलकुलेटर','स्कैनर','प्रोजेक्टर','एंटीना','सर्किट','एल्गोरिदम',
      'टचस्क्रीन','होलोग्राम','माइक्रोचिप','फ़ायरवॉल','बैंडविड्थ',
    ],
    nature: [
      'पहाड़','झरना','ज्वालामुखी','इंद्रधनुष','बवंडर','हिमनद','रेगिस्तान',
      'जंगल','समुद्र','घाटी','सूर्योदय','बिजली','भूकंप','तूफान',
      'उल्कापिंड','चक्रवात','सुनामी','उत्तरी ध्रुवीय ज्योति','दलदल','स्टैलेक्टाइट',
      'मैंग्रोव','टुंड्रा','सवाना','फजॉर्ड','गीजर',
    ],
    objects: [
      'छाता','कम्पास','लालटेन','बैकपैक','कैंची','कैलेंडर','हथौड़ा',
      'ट्रॉफी','मोमबत्ती','लंगर','रेत घड़ी','आवर्धक कांच','ब्रीफकेस','गुब्बारा',
      'पैराशूट','पुली','गुलेल','अबेकस','बूमरैंग','सूर्य घड़ी',
      'पेरिस्कोप','सेक्सटेंट','धौंकनी','खुरपी','कड़ाही',
    ],
    actions: [
      'दौड़ना','कूदना','नाचना','तैरना','पकाना','चित्रकारी','चढ़ना',
      'मछली पकड़ना','सोना','हँसना','पढ़ना','गाना','उड़ना','सर्फ करना',
      'जगलिंग','छींकना','जम्हाई लेना','सीटी बजाना','ध्यान करना','समरसॉल्ट',
      'स्केटबोर्डिंग','बुनाई','मूर्तिकारी','संचालन करना','छुपकर सुनना',
    ],
  },

  /* ── Spanish ── */
  es: {
    mixed: [
      'manzana','guitarra','elefante','bicicleta','montaña','paraguas','pizza','dragón',
      'robot','océano','castillo','tornado','pingüino','nave espacial','faro','volcán',
      'brújula','submarino','telescopio','arcoíris','cactus','pirata','mago','sirena',
      'dinosaurio','magdalena','fuegos artificiales','iglú','ninja','trampolín',
    ],
    animals: [
      'elefante','jirafa','pingüino','delfín','canguro','pulpo','mariposa',
      'cocodrilo','flamenco','guepardo','cebra','panda','koala','jaguar','pelícano',
      'caballito de mar','ornitorrinco','camaleón','narval','axolotl','erizo','armadillo',
      'chinchilla','capibara','okapi',
    ],
    food: [
      'pizza','espagueti','hamburguesa','sushi','cruasán','aguacate','panqueque',
      'burrito','tarta de queso','palomitas','taco','gofre','batido','rosquilla',
      'pretzel','dumpling','lasaña','kebab','fondue','churros','ramen',
      'tiramisú','guacamole','enchilada','baklava',
    ],
    sports: [
      'baloncesto','voleibol','natación','ciclismo','gimnasia','monopatín',
      'tiro con arco','lucha','bádminton','surf','hockey','béisbol','tenis',
      'esquí','boxeo','esgrima','remo','buceo','kárate','críquet',
      'snowboard','lacrosse','polo','curling','jabalina',
    ],
    technology: [
      'computadora','teléfono inteligente','teclado','auriculares','satélite','robot','impresora',
      'cargador','microscopio','telescopio','drone','portátil','cámara','joystick',
      'calculadora','escáner','proyector','antena','circuito','algoritmo',
      'pantalla táctil','holograma','microchip','cortafuegos','ancho de banda',
    ],
    nature: [
      'montaña','cascada','volcán','arcoíris','tornado','glaciar','desierto',
      'bosque','océano','cañón','amanecer','rayo','terremoto','ventisca',
      'meteoro','huracán','tsunami','aurora','arenas movedizas','estalactita',
      'manglar','tundra','sabana','fiordo','géiser',
    ],
    objects: [
      'paraguas','brújula','linterna','mochila','tijeras','calendario','martillo',
      'trofeo','vela','ancla','reloj de arena','lupa','maletín','globo',
      'paracaídas','polea','catapulta','ábaco','bumerán','reloj solar',
      'periscopio','sextante','fuelle','palanca','caldero',
    ],
    actions: [
      'correr','saltar','bailar','nadar','cocinar','pintar','escalar',
      'pescar','dormir','reír','leer','cantar','volar','surfear',
      'hacer malabarismos','estornudar','bostezar','silbar','meditar','hacer volteretas',
      'monopatín','tejer','esculpir','dirigir','escuchar a escondidas',
    ],
  },

  /* ── French ── */
  fr: {
    mixed: [
      'pomme','guitare','éléphant','vélo','montagne','parapluie','pizza','dragon',
      'robot','océan','château','tornade','pingouin','vaisseau spatial','phare','volcan',
      'boussole','sous-marin','télescope','arc-en-ciel','cactus','pirate','sorcier','sirène',
      'dinosaure','cupcake','feux d artifice','igloo','ninja','trampoline',
    ],
    animals: [
      'éléphant','girafe','pingouin','dauphin','kangourou','pieuvre','papillon',
      'crocodile','flamant rose','guépard','zèbre','panda','koala','jaguar','pélican',
      'hippocampe','ornithorynque','caméléon','narval','axolotl','hérisson','tatou',
      'chinchilla','capybara','okapi',
    ],
    food: [
      'pizza','spaghetti','hamburger','sushi','croissant','avocat','crêpe',
      'burrito','cheesecake','pop-corn','taco','gaufre','smoothie','beignet',
      'bretzel','ravioli','lasagnes','kebab','fondue','churros','ramen',
      'tiramisu','guacamole','enchilada','baklava',
    ],
    sports: [
      'basket','volley','natation','cyclisme','gymnastique','skateboard',
      'tir à l arc','lutte','badminton','surf','hockey','baseball','tennis',
      'ski','boxe','escrime','aviron','plongée','karaté','cricket',
      'snowboard','crosse','polo','curling','lancer de javelot',
    ],
    technology: [
      'ordinateur','smartphone','clavier','casque','satellite','robot','imprimante',
      'chargeur','microscope','télescope','drone','ordinateur portable','appareil photo','manette',
      'calculatrice','scanner','projecteur','antenne','circuit','algorithme',
      'écran tactile','hologramme','micropuce','pare-feu','bande passante',
    ],
    nature: [
      'montagne','cascade','volcan','arc-en-ciel','tornade','glacier','désert',
      'forêt','océan','canyon','lever de soleil','éclair','tremblement de terre','blizzard',
      'météore','ouragan','tsunami','aurore','sables mouvants','stalactite',
      'mangrove','toundra','savane','fjord','geyser',
    ],
    objects: [
      'parapluie','boussole','lanterne','sac à dos','ciseaux','calendrier','marteau',
      'trophée','bougie','ancre','sablier','loupe','mallette','ballon',
      'parachute','poulie','catapulte','boulier','boomerang','cadran solaire',
      'périscope','sextant','soufflet','pied-de-biche','chaudron',
    ],
    actions: [
      'courir','sauter','danser','nager','cuisiner','peindre','grimper',
      'pêcher','dormir','rire','lire','chanter','voler','surfer',
      'jongler','éternuer','bâiller','siffler','méditer','faire la culbute',
      'faire du skate','tricoter','sculpter','diriger','espionner',
    ],
  },

  /* ── German ── */
  de: {
    mixed: [
      'Apfel','Gitarre','Elefant','Fahrrad','Berg','Regenschirm','Pizza','Drache',
      'Roboter','Ozean','Schloss','Tornado','Pinguin','Raumschiff','Leuchtturm','Vulkan',
      'Kompass','U-Boot','Teleskop','Regenbogen','Kaktus','Pirat','Zauberer','Meerjungfrau',
      'Dinosaurier','Muffin','Feuerwerk','Iglu','Ninja','Trampolin',
    ],
    animals: [
      'Elefant','Giraffe','Pinguin','Delfin','Känguru','Oktopus','Schmetterling',
      'Krokodil','Flamingo','Gepard','Zebra','Panda','Koala','Jaguar','Pelikan',
      'Seepferdchen','Schnabeltier','Chamäleon','Narwal','Axolotl','Igel','Gürteltier',
      'Chinchilla','Capybara','Okapi',
    ],
    food: [
      'Pizza','Spaghetti','Hamburger','Sushi','Croissant','Avocado','Pfannkuchen',
      'Burrito','Käsekuchen','Popcorn','Taco','Waffel','Smoothie','Donut',
      'Brezel','Knödel','Lasagne','Kebab','Fondue','Churros','Ramen',
      'Tiramisu','Guacamole','Enchilada','Baklava',
    ],
    sports: [
      'Basketball','Volleyball','Schwimmen','Radfahren','Turnen','Skateboard',
      'Bogenschießen','Ringen','Badminton','Surfen','Hockey','Baseball','Tennis',
      'Skifahren','Boxen','Fechten','Rudern','Tauchen','Karate','Kricket',
      'Snowboard','Lacrosse','Polo','Curling','Speerwerfen',
    ],
    technology: [
      'Computer','Smartphone','Tastatur','Kopfhörer','Satellit','Roboter','Drucker',
      'Ladegerät','Mikroskop','Teleskop','Drohne','Laptop','Kamera','Joystick',
      'Taschenrechner','Scanner','Projektor','Antenne','Schaltkreis','Algorithmus',
      'Touchscreen','Hologramm','Mikrochip','Firewall','Bandbreite',
    ],
    nature: [
      'Berg','Wasserfall','Vulkan','Regenbogen','Tornado','Gletscher','Wüste',
      'Wald','Ozean','Schlucht','Sonnenaufgang','Blitz','Erdbeben','Schneesturm',
      'Meteor','Hurrikan','Tsunami','Nordlicht','Treibsand','Stalaktit',
      'Mangrove','Tundra','Savanne','Fjord','Geysir',
    ],
    objects: [
      'Regenschirm','Kompass','Laterne','Rucksack','Schere','Kalender','Hammer',
      'Pokal','Kerze','Anker','Sanduhr','Lupe','Aktenkoffer','Ballon',
      'Fallschirm','Flaschenzug','Katapult','Abakus','Bumerang','Sonnenuhr',
      'Periskop','Sextant','Blasebalg','Brechstange','Kessel',
    ],
    actions: [
      'laufen','springen','tanzen','schwimmen','kochen','malen','klettern',
      'angeln','schlafen','lachen','lesen','singen','fliegen','surfen',
      'jonglieren','niesen','gähnen','pfeifen','meditieren','purzeln',
      'skateboarden','stricken','skulptieren','dirigieren','lauschen',
    ],
  },
};

export { WORDS };

/* ══════════════════════════════════════════════════════════════
   Room class
══════════════════════════════════════════════════════════════ */
export class Room {
  id: string;
  players: Player[];
  game: Game;
  io: Server;
  strokes: any[][];
  voteKicks: Map<string, Set<string>>; // targetId → Set of voter socket IDs

  constructor(id: string, io: Server, settings: any) {
    this.id        = id;
    this.players   = [];
    this.game      = new Game(settings);
    this.io        = io;
    this.strokes   = [];
    this.voteKicks = new Map();
  }

  /* ── Player management ── */

  addPlayer(player: Player): void { this.players.push(player); }

  removePlayer(playerId: string): Player | null {
    const idx = this.players.findIndex(p => p.id === playerId);
    if (idx === -1) return null;
    const [removed] = this.players.splice(idx, 1);
    if (this.players.length > 0 && this.game.currentDrawerIndex >= this.players.length)
      this.game.currentDrawerIndex = 0;
    this.voteKicks.delete(playerId);
    this.voteKicks.forEach(voters => voters.delete(playerId));
    return removed;
  }

  getPlayer(playerId: string): Player | null {
    return this.players.find(p => p.id === playerId) ?? null;
  }

  /* ── Broadcast helpers ── */

  broadcast(event: string, data: any): void {
    this.io.to(this.id).emit(event, data);
  }

  playersForClient(): any[] {
    return this.players.map(p => ({
      id: p.id, name: p.name, score: p.score, isHost: p.isHost,
    }));
  }

  /* ── Votekick ── */

  addVoteKick(targetId: string, voterId: string): { votes: number; needed: number; kicked: boolean } {
    if (!this.voteKicks.has(targetId)) this.voteKicks.set(targetId, new Set());
    this.voteKicks.get(targetId)!.add(voterId);
    const votes  = this.voteKicks.get(targetId)!.size;
    const needed = Math.ceil((this.players.length - 1) * 0.51); // >50% of non-target players
    return { votes, needed, kicked: votes >= needed };
  }

  /* ── Game helpers ── */

  getWordOptions(): string[] {
    const lang  = this.game.settings.language || 'en';
    const cat   = this.game.settings.category || 'mixed';
    const bank  = WORDS[lang]?.[cat] ?? WORDS['en']?.['mixed'] ?? [];
    return [...bank].sort(() => Math.random() - 0.5).slice(0, this.game.settings.wordCount);
  }

  getLeaderboard(): { id: string; name: string; score: number }[] {
    return this.players
      .map(p => ({ id: p.id, name: p.name, score: p.score }))
      .sort((a, b) => b.score - a.score);
  }

  startRound(): void {
    const drawer = this.players[this.game.currentDrawerIndex];
    if (!drawer) return;

    this.game.phase = 'word_select';
    this.strokes    = [];
    this.voteKicks  = new Map();

    // round_start FIRST → then word_options (avoids wordOptions being wiped)
    this.broadcast('round_start', {
      drawerId:    drawer.id,
      drawerName:  drawer.name,
      round:       this.game.currentRound,
      totalRounds: this.game.settings.rounds,
    });

    const wordOptions = this.getWordOptions();
    this.io.to(drawer.id).emit('word_options', { words: wordOptions });
  }
}