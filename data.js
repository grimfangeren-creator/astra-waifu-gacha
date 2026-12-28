(() => {
  const palettes = {
    R: ['#3b82f6', '#40b8d5', '#4e9bff', '#69a9ee', '#6477dc', '#2fc7bd'],
    SR: ['#a855f7', '#cf72ef', '#9264ed', '#e078bd', '#8d79f2'],
    SSR: ['#eab308', '#f0933d', '#dfc15f', '#f1a94d']
  };
  const roster = [
    ['R','Cyber Cadet','Academy Circuit','A bright-eyed cadet with a talent for radiant tech.','Tech'],
    ['R','Wind Scout','Cloudstep Ranger','Maps the skies and chases every horizon.','Wind'],
    ['R','Aqua Novice','Tideglass Initiate','Finds courage in the calm beneath the waves.','Water'],
    ['R','Flame Apprentice','Cinder Academy','Her little sparks are destined for greatness.','Fire'],
    ['R','Starlight Student','Astral First-Year','Keeps the constellations close to her heart.','Lunar'],
    ['R','Iron Valkyrie','Blue-Steel Recruit','A steadfast shield with an unbreakable spirit.','Metal'],
    ['SR','Shadow Assassin','Silent Moonblade','Moves unseen between the lantern-lit rooftops.','Shadow'],
    ['SR','Chrono Mage','Hourglass Adept','Bends a heartbeat into an eternity.','Time'],
    ['SR','Crimson Blade','Scarlet Oathkeeper','Her crimson edge guards a promise unforgotten.','Fire'],
    ['SR','Neon Hacker','Ghost in the Grid','Turns the city lights into her own constellation.','Tech'],
    ['SR','Astral Priestess','Keeper of the Veil','Hears ancient prayers in the cosmic wind.','Lunar'],
    ['SSR','Empress of Frost','Throne of Winter','A sovereign whose gaze stills the falling snow.','Ice'],
    ['SSR','Celestial Seraph','Wings of the Firmament','Her radiant wings illuminate forgotten worlds.','Radiance'],
    ['SSR','Abyssal Dragon Queen','Crown of the Deep','Rules the abyss with a smile and a storm.','Abyss'],
    ['SSR','Solar Sovereign','Heart of the Sun','A golden flame that will never fade.','Fire']
  ];
  const tierStats={R:[82,720,101,44],SR:[126,1020,108,66],SSR:[184,1450,116,95],SECRET:[238,1870,124,140],ERROR:[420,3300,148,220]};
  const passiveForms=[
    (n,e)=>`${n}'s opening strike carries ${e} resonance, dealing 6% bonus damage.`,
    (n,e)=>`${n} forms a ${e} ward, increasing maximum HP by 4%.`,
    (n,e)=>`${n} channels ${e} energy; ATK rises by 5% after each summon.`,
    (n,e)=>`${n}'s ${e} rhythm sharpens her reflexes, granting 3% SPD.`,
    (n,e)=>`${n} converts ${e} into resolve, reducing incoming damage by 5%.`,
    (n,e)=>`${n}'s perfected ${e} art adds 8% ATK and 8% HP.`
  ];
  const characters = roster.map(([rarity,name,title,lore,element],i)=>({
    id:`${rarity.toLowerCase()}-${i}`,rarity,name,title,lore,element,
    color:palettes[rarity][i % palettes[rarity].length],
    artIndex:i,image:'',
    baseStats:{
      atk:tierStats[rarity][0]+i*5,
      hp:tierStats[rarity][1]+i*29,
      spd:tierStats[rarity][2]+(i%5)*2,
      def:tierStats[rarity][3]+i*3
    },
    awakeningPassives:passiveForms.map(make=>make(name,element))
  }));
  const secretData = [
    ['Mostima','Time Weaver','Deep blue hair, black fur-trimmed hood, halo.','Time'],
    ['Silence Suzuka','Emerald Wind','Long orange hair, horse ears, brown coat, white scarf.','Wind'],
    ['Tanya Degurechaff','Devil of the Rhine','Blonde side-ponytail, piercing blue eyes, black military uniform.','Storm'],
    ['Themis','Golden Arbiter','Platinum blonde hair, golden scale hairpins, glowing amber eyes.','Justice'],
    ['Kiyohime','Violet Serpent','Purple hair, red bow, slit red eyes, purple snakes.','Flame'],
    ['Orfevre','Sovereign Athlete','Orange-platinum hair, toned abs, sporty outfit.','Radiance'],
    ['Lappland','Silver Wolf Maid','Messy white hair, wolf ears, black-and-white maid outfit with purple ribbons and paw gloves.','Shadow']
  ];
  const secrets = secretData.map(([name,title,lore,element],i)=>({
    id:`secret-${i+1}`,rarity:'SECRET',name,title,lore,element,color:'#e8d9ff',
    image:`assets/images/secret_${i+1}.png`,
    baseStats:{
      atk:tierStats.SECRET[0]+i*11,
      hp:tierStats.SECRET[1]+i*54,
      spd:tierStats.SECRET[2]+(i%4)*3,
      def:tierStats.SECRET[3]+i*6
    },
    awakeningPassives:passiveForms.map(make=>make(name,element))
  }));
  const errors = [
    {name:'Shaula',title:'Anomaly 01: Watchtower Keeper',lore:'A star-watcher whose emerald gaze catches impossible signals. Gold star beads flicker as the system loses her coordinates.',element:'Glitch',image:'assets/images/error_1.png'},
    {name:'Mordred',title:'Anomaly 02: Clarent Blood Arthur',lore:'A crimson rebel clad in silver-red armor. Magenta lightning follows every swing of her blade through corrupted space.',element:'Corruption',image:'assets/images/error_2.png'},
    {name:'Shaula Scorpion',title:'Anomaly 03: Scorpion Starfall',lore:'A scorpion-forged anomaly unleashes a crimson-white energy burst that tears through the edges of reality.',element:'Glitch',image:'assets/images/error_shaula_scorpion.gif',fallbackImage:'assets/images/error_shaula_scorpion.png'}
  ].map((entry,i)=>({
    ...entry,id:`error-${i+1}`,rarity:'ERROR',color:i===0?'#00f0ff':'#ff003c',
    baseStats:{atk:tierStats.ERROR[0]+i*55,hp:tierStats.ERROR[1]+i*420,spd:tierStats.ERROR[2]+i*8,def:tierStats.ERROR[3]+i*22},
    awakeningPassives:passiveForms.map(make=>make(entry.name,entry.element))
  }));
  const genericWeapons=[
    {id:'weapon-r-1',name:'Astra Edge',rarity:'R',atk:14,hp:90,passive:'A dependable archive-forged blade.'},
    {id:'weapon-r-2',name:'Wayfinder Bow',rarity:'R',atk:12,hp:110,passive:'A light bow made for long journeys.'},
    {id:'weapon-sr-1',name:'Lunar Glaive',rarity:'SR',atk:32,hp:190,passive:'A crescent-forged weapon humming with moonlight.'},
    {id:'weapon-sr-2',name:'Riftguard Aegis',rarity:'SR',atk:24,hp:280,passive:'A shield-core that steadies its bearer.'},
    {id:'weapon-ssr-1',name:'Stellar Oath',rarity:'SSR',atk:58,hp:360,passive:'A radiant armament tempered in a fallen star.'},
    {id:'weapon-ssr-2',name:'Eventide Cannon',rarity:'SSR',atk:72,hp:290,passive:'A heavy weapon charged with dusk energy.'}
  ];
  const signatureWeapons=[
    ['secret-1','Chrono Staff','SECRET',94,430,'Time folds around each decisive strike.'],
    ['secret-2','Emerald Wind','SECRET',88,470,'A swift current gathers around her allies.'],
    ['secret-3','Type-97 Orb','SECRET',102,390,'A compact relic focused for precise bursts.'],
    ['secret-4','Golden Scales','SECRET',82,520,'A balanced ward turns resolve into strength.'],
    ['secret-5','Twin Serpent Fan','SECRET',96,440,'Twin currents coil around every attack.'],
    ['secret-6','Imperial Rein','SECRET',100,410,'A sovereign charge surges into the next strike.'],
    ['secret-7','Twin Blades','SECRET',108,370,'A mirrored pair punishes every opening.'],
    ['error-1','Scorpion Relic','ERROR',152,660,'An impossible signal sharpens her watch.'],
    ['error-2','Clarent Blood Arthur','ERROR',168,620,'Crimson lightning answers Mordred alone.'],
    ['error-3','Scorpion Starfall','ERROR',188,720,'A falling star amplifies Shaula Scorpion’s counterattacks.']
  ];
  const weapons=[
    ...genericWeapons,
    ...signatureWeapons.map(([characterId,name,rarity,atk,hp,passive])=>({
      id:`signature-${characterId}`,name,rarity,atk,hp,passive,characterId,signature:true
    }))
  ];
  const banners=[
    {id:'celestial',name:'CELESTIAL ARCHIVE',headline:'SEVEN STARS, ONE DESTINY',tagline:'All seven constellations answer the call.',featured:['secret-1','secret-2','secret-3','secret-4','secret-5','secret-6','secret-7'],colors:['#c9a7ff','#f2d47d'],cost:160},
    {id:'corruption',name:'SYSTEM CORRUPTION',headline:'REALITY.EXE HAS STOPPED',tagline:'The archive is no longer in control.',featured:['error-1','error-2','error-3'],colors:['#00f0ff','#ff003c'],rarity:'ERROR',cost:300}
  ];
  const riftStages=[
    {id:1,name:'Cyber Sentinel',recommendedPower:700,firstGems:500,repeatGems:15,repeatDust:40,dust:300},
    {id:2,name:'Prism Warden',recommendedPower:1600,firstGems:900,repeatGems:18,repeatDust:50,dust:700},
    {id:3,name:'Void Harvester',recommendedPower:4200,firstGems:1500,repeatGems:21,repeatDust:60,dust:1200},
    {id:4,name:'Abyssal Core',recommendedPower:8500,firstGems:2200,repeatGems:23,repeatDust:70,dust:1800},
    {id:5,name:'Corrupted Leviathan',recommendedPower:15000,firstGems:3000,repeatGems:25,repeatDust:80,dust:2500}
  ];
  const economy={
    dailyClaim:{gems:600,dust:250},
    farm:{dailyGemClaims:20,minGems:15,maxGems:25,minDust:40,maxDust:80,postCapDust:5},
    pvp:{dailyRewardMatches:10,win:{gems:120,dust:100},loss:{gems:30,dust:40}},
    rankRewards:[
      {id:'silver',name:'Bạc',minRating:1100,gems:600,dust:400},
      {id:'gold',name:'Vàng',minRating:1300,gems:1200,dust:800},
      {id:'diamond',name:'Kim Cương',minRating:1600,gems:2400,dust:1500},
      {id:'champion',name:'Chiến Thần',minRating:2000,gems:4500,dust:3000}
    ],
    characterUpgrade:{maxLevel:20,dustPerLevel:250,statBonusPerLevel:0.05}
  };
  const pvpRules={
    elementMap:{Fire:'Pyro',Flame:'Pyro',Wind:'Anemo',Storm:'Anemo',Tech:'Electro',Time:'Electro',Metal:'Electro',Water:'Hydro',Ice:'Hydro',Aqua:'Hydro',Lunar:'Light',Radiance:'Light',Justice:'Light',Glitch:'Glitch',Corruption:'Glitch',Abyss:'Glitch',Shadow:'Glitch'},
    counters:{Pyro:'Anemo',Anemo:'Electro',Electro:'Hydro',Hydro:'Pyro',Light:'Glitch',Glitch:'Light'},
    icons:{Pyro:'♨',Anemo:'🜁',Electro:'ϟ',Hydro:'💧',Light:'✦',Glitch:'⌁'},
    skills:{
      Pyro:{name:'EMBER STORM',effect:'damage',multiplier:.72,area:true},
      Anemo:{name:'GALE SNARE',effect:'slow',multiplier:.48,area:true},
      Electro:{name:'ARC SURGE',effect:'damage',multiplier:.62,area:true},
      Hydro:{name:'TIDAL REPAIR',effect:'heal',fraction:.2},
      Light:{name:'LUMINOUS BARRIER',effect:'shield',fraction:.22},
      Glitch:{name:'SYSTEM CRASH',effect:'glitch',multiplier:.54,area:true}
    }
  };
  window.GACHA_DATA = {
    firebaseConfig:{
      apiKey:'AIzaSyDssvO5nJIMweaaX88tTvn-NKJ636BgE8o',
      authDomain:'astra-waifu-gacha.firebaseapp.com',
      projectId:'astra-waifu-gacha',
      storageBucket:'astra-waifu-gacha.firebasestorage.app',
      messagingSenderId:'819197910049',
      appId:'1:819197910049:web:e3ff5e2dd042360cdbd760',
      measurementId:'G-5GY9STS8WD'
    },
    characters:[...characters,...secrets,...errors],
    rates:{R:78.52,SR:18,SSR:3,SECRET:0.4,ERROR:0.08},
    pityLimit:120,
    errorPityLimit:300,
    banners,
    dustRewards:{R:15,SR:50,SSR:200,SECRET:1000,ERROR:5000},
    riftStages,
    weapons,
    duplicateShards:10,
    awakeningCosts:[10,15,20,25,30,40],
    economy,
    pvpRules
  };
})();
