(() => {
  'use strict';
  function isSafeKey(key){return typeof key==='string'&&key!=='__proto__'&&key!=='constructor'&&key!=='prototype'}
  function deepCloneFreeze(value){
    if(Array.isArray(value))return Object.freeze(value.map(item=>deepCloneFreeze(item)));
    if(value&&typeof value==='object'){
      const clone={};
      for(const key of Object.keys(value))if(isSafeKey(key))clone[key]=deepCloneFreeze(value[key]);
      return Object.freeze(clone)
    }
    return value
  }
  const GAME_DATA=deepCloneFreeze(window.GACHA_DATA);
  const {characters,rates,pityLimit,errorPityLimit,banners,dustRewards,duplicateShards,awakeningCosts,riftStages,weapons,pvpRules,economy}=GAME_DATA;
  const byRarity=Object.freeze(Object.fromEntries(['R','SR','SSR','SECRET','ERROR'].map(r=>[r,Object.freeze(characters.filter(c=>c.rarity===r))])));
  const worldBossCharacters=Object.freeze(characters.filter(character=>['SSR','SECRET','ERROR'].includes(character.rarity)));
  const SAVE_KEY='waifu_gacha_s1_verified',SAVE_VERSION=9,CLOUD_CREATOR_UID='dVEF76RyhLZG3x8HQQY6xQ7mDiI2',MAX_RESOURCE_VALUE=2000000000,CUTSCENE_MS=5000,ERROR_PITY_LIMIT=errorPityLimit,MAX_STAMINA=100,STAMINA_REGEN_MS=5000,RAID_STAMINA_COST=20,EXPEDITION_CYCLE_MS=30000,EXPEDITION_MAX_MS=2*60*60*1000,WORLD_BOSS_COOLDOWN_MS=60*60*1000,WEAPON_REFINEMENT_GEM_COSTS=[500,1000,2000,3500];
  const PVP_BAN_MS=15000,PVP_TURN_MS=20000,PVP_MAX_RATED_PER_OPPONENT_24H=2,PVP_OPPONENT_WINDOW_MS=24*60*60*1000,PVP_ROOM_CODE_RE=/^ASTRA-[A-HJ-NP-Z2-9]{5}$/;
  const DEVICE_REG_KEY='astra_device_reg_v1',DEVICE_REG_SALT='astra:s1:device-reg:v1:7a4d2c9e',DEVICE_REG_MAX_24H=2,DEVICE_REG_COOLDOWN_MS=10*60*1000,DEVICE_REG_WINDOW_MS=24*60*60*1000,AUTH_SUBMIT_COOLDOWN_MS=3000;
  const INTEGRITY_DOMAIN_SEED='astra:s1:archive-integrity:7:9f3b7c2d';
  const LOW_FX_KEY='astra-gacha-low-fx';
  const CLOUD_OWNER_KEY=`${SAVE_KEY}:owner`;
  const defaults={gems:1600,dust:200,pity:0,errorPity:0,bannerId:banners[0].id,collection:{},progression:{},dailyClaimDate:'',farmGemClaimDate:'',farmGemClaims:0,expeditionSlots:['','',''],expeditionLastClaimAt:0,stamina:MAX_STAMINA,staminaUpdatedAt:Date.now(),staminaRefillDate:'',staminaRefillCount:0,clearedRaidStages:[],raidLockUntil:0,raidBattleToken:'',playerId:'',unlockedWeapons:[],weaponDuplicates:{},weaponRefinements:{},equippedWeapons:{},worldBossId:'',worldBossRefreshAt:0,worldBossCooldownUntil:0,worldBossBattleUntil:0,worldBossBattleToken:'',creatorBadge:false,forceNextRarity:'',pvpRating:1000,pvpRewardDate:'',pvpRewardedWins:0,pvpRewardedMatches:0,pvpRewardedMatchIds:[],pvpOpponentHistory:{},lastPvpRoomCode:'',rankRewardsClaimed:[],redeemedGiftcodes:[]};
  let integrityViolation=false;
  let adminAuthenticated=false,logoTapTimes=[];
  let securityLocked=false,securityConsoleProbeActive=false,securityLockStartedAt=0,securityLockdownTimer=0,securityBaseWidthDelta=0,securityBaseHeightDelta=0;
  let cloudSdk=null,cloudFirebaseError=null,cloudUser=null,cloudUsername='',cloudAdminClaim=false,cloudPvpWins=0,cloudPvpMatches=0,cloudLastPvpRoomCode='',cloudOpponentHistory={},cloudAuthBusy=false,accountGoogleBusy=false,lastAuthAttemptAt=0,authInitialized=false,lastAuthUid=null,cloudConnectingUid='',cloudHydratedUid='',cloudSaveTimer=0,cloudSavePending=false,cloudSyncing=false,cloudLastSaveIntegrity='',cloudSnapshotUnsubscribe=null,cloudSelectedPlayer=null,cloudPlayers=[],leaderboardProfiles=new Map(),accountMode='login',accountSuspended=false,localSaveExistedAtBoot=false;
  try{localSaveExistedAtBoot=!!localStorage.getItem(SAVE_KEY)}catch(error){console.warn('Could not inspect local save availability:',error)}
  const pvpEmotes=[{text:'Gà thế!',image:'assets/images/error_1.png',tone:330},{text:'Out trình!',image:'assets/images/error_2.png',tone:590},{text:'Bắt bài rồi!',image:'assets/images/secret_1.png',tone:820},{text:'Hên thôi!',image:'assets/images/secret_2.png',tone:690},{text:'Toang rồi...',image:'assets/images/error_shaula_scorpion.gif',tone:220}];
  const pvpArena={peer:null,connection:null,role:'',roomCode:'',roomRegistered:false,opponentUid:'',opponentUsername:'',friendly:false,friendlyReason:'',opponentMatches24h:0,teamIds:[],match:null,timer:0,localSide:0,targetId:'',activeUnitId:'',banSubmitted:false,botTurnScheduled:0,botTimer:0,emoteReadyAt:0,lastEmoteReceivedAt:0,emoteTimers:[0,0],calloutTimer:0,cutinTimer:0,resultHandledId:'',resultMessage:''};
  let state=loadState(),currentPull=[],busy=false,activeFilter='ALL',toastTimer=0,inspectingId=null,selectedRaidStage=1,raidBattle=null,worldBossBattle=null,raidResultMessage='',lastFarmUiRefresh=0,expeditionClaimed=false;
  let phase='idle',cutsceneStarted=0,cutsceneBest='R',cutsceneHasSecret=false,cutsceneHasError=false,cutsceneStage=0,secretRevealTimer=0,revealTimer=0,revealRun=0,fakeoutDone=false,errorGlitchStarted=0,climaxStarted=false;
  let meteorColor='#55a9ff',lastTrail=0,impactDone=false,errorCanvasSnapshot=null;
  const $=s=>document.querySelector(s);
  const boundParallaxContainers=new WeakSet();
  function setCharacterImage(image,character){image.onerror=null;if(character.fallbackImage){let fallbackUsed=false;image.onerror=()=>{if(!fallbackUsed){fallbackUsed=true;image.src=character.fallbackImage;return}image.onerror=null;console.error(`Portrait fallback failed for ${character.name}: ${character.fallbackImage}`)}}image.src=character.image}
  function decorateMotionPortrait(image,character,frame=image.parentElement){
    const highTier=character.rarity==='SECRET'||character.rarity==='ERROR';
    image.classList.toggle('live2d-portrait',highTier);
    image.classList.toggle('shaula-live2d',character.id==='error-3');
    image.dataset.rarity=highTier?character.rarity:'';
    if(!frame)return;
    frame.classList.remove('live2d-secret-frame','live2d-error-frame','shaula-live2d-frame');
    frame.classList.remove('shaula-scorpion-frame');
    if(character.id!=='error-3')frame.querySelectorAll('.live2d-energy').forEach(layer=>layer.remove());
    if(!highTier){frame.classList.remove('live2d-frame');frame.querySelectorAll('.live2d-foil,.live2d-energy').forEach(layer=>layer.remove());return}
    frame.classList.add('live2d-frame',`live2d-${character.rarity.toLowerCase()}-frame`);
    if(character.id==='error-3'){frame.classList.add('shaula-live2d-frame','shaula-scorpion-frame')}
    if(!frame.querySelector('.live2d-foil')){const foil=document.createElement('span');foil.className='live2d-foil';foil.setAttribute('aria-hidden','true');frame.append(foil)}
    if(character.id==='error-3'&&!frame.querySelector('.live2d-energy')){const energy=document.createElement('span');energy.className='live2d-energy';energy.setAttribute('aria-hidden','true');frame.append(energy)}
  }
  function bindPortraitParallax(container){
    if(!container||boundParallaxContainers.has(container))return;
    boundParallaxContainers.add(container);
    container.addEventListener('pointermove',event=>{container.querySelectorAll('img.live2d-portrait').forEach(image=>{const rect=image.getBoundingClientRect(),x=Math.max(-8,Math.min(8,(event.clientX-(rect.left+rect.width/2))*.035)),y=Math.max(-8,Math.min(8,(event.clientY-(rect.top+rect.height/2))*.035));image.style.setProperty('--parallax-x',`${x.toFixed(2)}px`);image.style.setProperty('--parallax-y',`${y.toFixed(2)}px`)})},{passive:true});
    container.addEventListener('pointerleave',()=>container.querySelectorAll('img.live2d-portrait').forEach(image=>{image.style.setProperty('--parallax-x','0px');image.style.setProperty('--parallax-y','0px')}),{passive:true});
  }
  function initializePortraitMotion(){
    document.querySelectorAll('.celestial-banner-tab .banner-tab-art img').forEach(image=>{const character=byRarity.SECRET.find(item=>image.src.endsWith(item.image.split('/').pop()));if(character)decorateMotionPortrait(image,character,image.parentElement)});
    document.querySelectorAll('.error-banner-tab .error-thumb').forEach((frame,index)=>{const character=byRarity.ERROR[index],image=frame.querySelector('img');if(character&&image){setCharacterImage(image,character);decorateMotionPortrait(image,character,frame)}});
    bindPortraitParallax($('.summon-art'));bindPortraitParallax($('#banner-selector'));bindPortraitParallax($('.inspector-art'));bindPortraitParallax($('.secret-content'));
  }
  const gemCount=$('#gem-count'),dustCount=$('#dust-count'),pityCount=$('#pity-count'),ownedCount=$('#owned-count');
  const canvas=$('#effects'),ctx=canvas.getContext('2d',{alpha:true});
  const pool=Array.from({length:190},()=>({active:false,x:0,y:0,vx:0,vy:0,life:0,maxLife:0,size:1,color:'#fff',kind:0}));
  const shockPool=Array.from({length:6},()=>({active:false,x:0,y:0,radius:0,speed:0,life:0,maxLife:0,color:'#fff'}));
  const boltPool=Array.from({length:4},()=>({active:false,life:0,maxLife:0,count:0,points:new Float32Array(44)}));
  const glitchBars=Array.from({length:18},()=>({x:0,y:0,w:0,h:0,offset:0,color:0,label:'0x004F'}));
  const stars=Array.from({length:65},()=>({x:Math.random(),y:Math.random(),size:.4+Math.random()*1.5,alpha:.22+Math.random()*.65,twinkle:Math.random()*6}));
  let particleCursor=0;
  let lowFxEnabled=false,canvasBackgroundPaused=false,frameScheduled=false,canvasEffectsMayBeActive=false;
  try{lowFxEnabled=localStorage.getItem(LOW_FX_KEY)==='on'}catch(error){console.warn('Could not read Low FX preference:',error)}
  document.body.classList.toggle('low-fx',lowFxEnabled);
  let soundEnabled=true;
  try{soundEnabled=localStorage.getItem('astra-gacha-sound')!=='off'}catch(error){console.warn('Could not read sound preference:',error)}
  const audio={context:null,glitchNoise:null,distortion:null,master:null};
  function renderSoundToggle(){const button=$('#sound-toggle');button.textContent=soundEnabled?'SOUND ON':'SOUND OFF';button.setAttribute('aria-pressed',String(soundEnabled));button.setAttribute('aria-label',soundEnabled?'Mute sound':'Enable sound')}
  function toggleSound(){soundEnabled=!soundEnabled;renderSoundToggle();try{localStorage.setItem('astra-gacha-sound',soundEnabled?'on':'off')}catch(error){console.warn('Could not save sound preference:',error)}if(audio.master&&audio.context)audio.master.gain.setTargetAtTime(soundEnabled?.72:0,audio.context.currentTime,.025);if(soundEnabled)playTone(720,.09,'sine',.035,980)}
  function renderLowFxToggle(){const button=$('#low-fx-toggle');button.textContent=`LOW FX: ${lowFxEnabled?'ON':'OFF'}`;button.setAttribute('aria-pressed',String(lowFxEnabled))}
  function clearCanvasParticles(){for(const particle of pool)particle.active=false;for(const shock of shockPool)shock.active=false;for(const bolt of boltPool)bolt.active=false;canvasEffectsMayBeActive=false;ctx.clearRect(0,0,innerWidth,innerHeight)}
  function toggleLowFx(){lowFxEnabled=!lowFxEnabled;document.body.classList.toggle('low-fx',lowFxEnabled);renderLowFxToggle();if(lowFxEnabled)clearCanvasParticles();try{localStorage.setItem(LOW_FX_KEY,lowFxEnabled?'on':'off')}catch(error){console.warn('Could not save Low FX preference:',error)}}
  function createPlayerId(){return Math.random().toString(16).slice(2,6).toUpperCase().padEnd(4,'0')}
  function randomWorldBossId(exclude=''){const pool=worldBossCharacters.filter(character=>character.id!==exclude);return pool[Math.floor(Math.random()*pool.length)].id}
  function fnv1a(source){let hash=0x811c9dc5;for(let i=0;i<source.length;i++)hash=Math.imul(hash^source.charCodeAt(i),0x01000193)>>>0;return hash.toString(16).padStart(8,'0')}
  function checksumCore(value){const awakeningLevels=Object.entries(value.progression&&typeof value.progression==='object'?value.progression:{}).map(([id,p])=>[id,p&&Number.isFinite(p.awakening)?p.awakening:0]).sort(([a],[b])=>a.localeCompare(b));return [value.gems,value.dust,value.pity,value.errorPity,awakeningLevels]}
  function legacyChecksumFor(value){return fnv1a(JSON.stringify(checksumCore(value)))}
  function checksumForV2(value){const unlocked=[...new Set(Array.isArray(value.unlockedWeapons)?value.unlockedWeapons.filter(id=>typeof id==='string'):[])].sort(),equipped=Object.entries(value.equippedWeapons&&typeof value.equippedWeapons==='object'?value.equippedWeapons:{}).sort(([a],[b])=>a.localeCompare(b)),boss=[value.worldBossId||'',value.worldBossRefreshAt||0,value.worldBossCooldownUntil||0,value.worldBossBattleUntil||0,value.worldBossBattleToken||''];return fnv1a(JSON.stringify([2,checksumCore(value),unlocked,equipped,boss]))}
  function checksumForV3(value){const collection=Object.entries(value.collection&&typeof value.collection==='object'?value.collection:{}).sort(([a],[b])=>a.localeCompare(b)),unlocked=[...new Set(Array.isArray(value.unlockedWeapons)?value.unlockedWeapons.filter(id=>typeof id==='string'):[])].sort(),equipped=Object.entries(value.equippedWeapons&&typeof value.equippedWeapons==='object'?value.equippedWeapons:{}).sort(([a],[b])=>a.localeCompare(b)),boss=[value.worldBossId||'',value.worldBossRefreshAt||0,value.worldBossCooldownUntil||0,value.worldBossBattleUntil||0,value.worldBossBattleToken||''],admin=[value.stamina,value.staminaUpdatedAt,value.creatorBadge===true,value.forceNextRarity||''];return fnv1a(JSON.stringify([3,checksumCore(value),collection,unlocked,equipped,boss,admin]))}
  function checksumForV4(value){const collection=Object.entries(value.collection&&typeof value.collection==='object'?value.collection:{}).sort(([a],[b])=>a.localeCompare(b)),unlocked=[...new Set(Array.isArray(value.unlockedWeapons)?value.unlockedWeapons.filter(id=>typeof id==='string'):[])].sort(),equipped=Object.entries(value.equippedWeapons&&typeof value.equippedWeapons==='object'?value.equippedWeapons:{}).sort(([a],[b])=>a.localeCompare(b)),boss=[value.worldBossId||'',value.worldBossRefreshAt||0,value.worldBossCooldownUntil||0,value.worldBossBattleUntil||0,value.worldBossBattleToken||''],admin=[value.stamina,value.staminaUpdatedAt,value.creatorBadge===true,value.forceNextRarity||''],pvp=[value.pvpRating,value.pvpRewardDate||'',value.pvpRewardedWins,Array.isArray(value.pvpRewardedMatchIds)?value.pvpRewardedMatchIds:[]];return fnv1a(JSON.stringify([4,checksumCore(value),collection,unlocked,equipped,boss,admin,pvp]))}
  function checksumForV5(value){const codes=[...new Set(Array.isArray(value.redeemedGiftcodes)?value.redeemedGiftcodes.filter(code=>typeof code==='string').map(code=>code.toUpperCase()):[])].sort();return fnv1a(JSON.stringify([5,checksumForV4(value),codes]))}
  function checksumForV6(value){const duplicates=Object.entries(value.weaponDuplicates&&typeof value.weaponDuplicates==='object'?value.weaponDuplicates:{}).sort(([a],[b])=>a.localeCompare(b)),refinements=Object.entries(value.weaponRefinements&&typeof value.weaponRefinements==='object'?value.weaponRefinements:{}).sort(([a],[b])=>a.localeCompare(b)),refill=[value.staminaRefillDate||'',value.staminaRefillCount||0];return fnv1a(JSON.stringify([6,checksumForV5(value),refill,duplicates,refinements]))}
  function checksumForV7(value){return fnv1a(`${INTEGRITY_DOMAIN_SEED}:${JSON.stringify([7,checksumForV6(value)])}`)}
  function checksumForV8(value){
    const upgrades=Object.entries(value.progression&&typeof value.progression==='object'?value.progression:{}).map(([id,p])=>[id,p&&Number.isFinite(p.upgradeLevel)?p.upgradeLevel:1]).sort(([a],[b])=>a.localeCompare(b));
    const economyState=[value.dailyClaimDate||'',value.farmGemClaimDate||'',value.farmGemClaims||0,value.pvpRewardDate||'',value.pvpRewardedWins||0,value.pvpRewardedMatches||0,Array.isArray(value.pvpRewardedMatchIds)?value.pvpRewardedMatchIds:[],Array.isArray(value.rankRewardsClaimed)?value.rankRewardsClaimed:[],[...new Set(Array.isArray(value.clearedRaidStages)?value.clearedRaidStages:[])].sort((a,b)=>a-b),Array.isArray(value.expeditionSlots)?value.expeditionSlots:[],value.expeditionLastClaimAt||0];
    return fnv1a(`astra:s1:archive-integrity:8:4ce12a9b:${JSON.stringify([8,checksumForV7(value),upgrades,economyState])}`)
  }
  function canonicalSaveValue(value,root=false){
    if(Array.isArray(value))return value.map(item=>canonicalSaveValue(item));
    if(value&&typeof value==='object'){
      const keys=Object.keys(value).filter(key=>!root||key!=='integrity'&&key!=='integrityVersion').sort();
      return Object.fromEntries(keys.map(key=>[key,canonicalSaveValue(value[key])]))
    }
    return value
  }
  function checksumFor(value){return fnv1a(`astra:s1:archive-integrity:9:all-state:${JSON.stringify([SAVE_VERSION,canonicalSaveValue(value,true)])}`)}
  function lockdownForDevTools(){if(securityLocked||adminAuthenticated)return;securityLocked=true;securityLockStartedAt=performance.now();document.body.classList.add('security-locked');const overlay=$('#security-lockdown');overlay.classList.remove('hidden');overlay.setAttribute('aria-hidden','false')}
  function resumeAfterDevTools(){if(!securityLocked)return;const pausedFor=performance.now()-securityLockStartedAt;securityLocked=false;securityConsoleProbeActive=false;if(phase==='cutscene')cutsceneStarted+=pausedFor;if(raidBattle)raidBattle.startedAt+=pausedFor;if(worldBossBattle)worldBossBattle.startedAt+=pausedFor;if(pvpArena.match&&pvpArena.match.phase!=='finished'){pvpArena.match.turnDeadline+=pausedFor;if(pvpArena.role==='host'||pvpArena.role==='practice')pvpBroadcastMatch()}document.body.classList.remove('security-locked','security-admin-login');const overlay=$('#security-lockdown');overlay.classList.add('hidden');overlay.setAttribute('aria-hidden','true')}
  function securityDimensionsShowDevTools(){if(adminAuthenticated||document.hidden||navigator.maxTouchPoints>0||window.innerWidth<=1024)return false;const touch=window.matchMedia('(pointer: coarse)').matches&&(innerWidth<1100||innerHeight<800),mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);if(touch||mobile||window.visualViewport&&Math.abs(window.visualViewport.scale-1)>.08)return false;return outerWidth-innerWidth-securityBaseWidthDelta>160||outerHeight-innerHeight-securityBaseHeightDelta>160}
  function checkDevToolsState(){if(adminAuthenticated){resumeAfterDevTools();return}if(securityDimensionsShowDevTools()){lockdownForDevTools();return}if(!securityConsoleProbeActive)resumeAfterDevTools()}
  function initializeDevToolsProtection(){
    securityBaseWidthDelta=outerWidth-innerWidth;securityBaseHeightDelta=outerHeight-innerHeight;
    document.addEventListener('contextmenu',event=>{if(adminAuthenticated)return;event.preventDefault();event.stopImmediatePropagation()},true);
    document.addEventListener('keydown',event=>{
      if(adminAuthenticated)return;
      const key=event.key.toLowerCase(),adminShortcut=event.ctrlKey&&event.shiftKey&&event.altKey&&key==='a';
      if(adminShortcut)return;
      const blocked=key==='f12'||event.ctrlKey&&(key==='u'||event.shiftKey&&['i','j','c'].includes(key))||event.metaKey&&event.altKey&&['i','j','c','u'].includes(key);
      if(blocked){event.preventDefault();event.stopImmediatePropagation()}
    },true);
    const probe={};
    Object.defineProperty(probe,'devtoolsInspection',{get(){securityConsoleProbeActive=true;lockdownForDevTools();return 'inspected'}});
    window.addEventListener('blur',()=>{if(!adminAuthenticated&&window.console&&typeof window.console.debug==='function')window.console.debug(probe)});
    window.addEventListener('focus',()=>{if(securityConsoleProbeActive&&!securityDimensionsShowDevTools()){securityConsoleProbeActive=false;resumeAfterDevTools()}else checkDevToolsState()});
    window.addEventListener('resize',checkDevToolsState,{passive:true});
    window.addEventListener('orientationchange',()=>window.setTimeout(checkDevToolsState,250),{passive:true});
    document.addEventListener('visibilitychange',checkDevToolsState);
    securityLockdownTimer=window.setInterval(checkDevToolsState,500);
  }
  function hasValidIntegrity(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.integrity!=='string')return false;
    const extendedKeys=['unlockedWeapons','equippedWeapons','worldBossId','worldBossRefreshAt','worldBossCooldownUntil','worldBossBattleUntil','worldBossBattleToken'];
    const legacy=value.integrityVersion===undefined&&!extendedKeys.some(key=>Object.prototype.hasOwnProperty.call(value,key))&&value.integrity===legacyChecksumFor(value);
    const validV2=value.integrityVersion===2&&!Object.prototype.hasOwnProperty.call(value,'creatorBadge')&&!Object.prototype.hasOwnProperty.call(value,'forceNextRarity')&&value.integrity===checksumForV2(value);
    const pvpSaveKeys=['pvpRating','pvpRewardDate','pvpRewardedWins','pvpRewardedMatchIds'];
    const validV3=value.integrityVersion===3&&!pvpSaveKeys.some(key=>Object.prototype.hasOwnProperty.call(value,key))&&value.integrity===checksumForV3(value);
    const validV4=value.integrityVersion===4&&!Object.prototype.hasOwnProperty.call(value,'redeemedGiftcodes')&&value.integrity===checksumForV4(value);
    const validV5=value.integrityVersion===5&&value.integrity===checksumForV5(value);
    const validV6=value.integrityVersion===6&&value.integrity===checksumForV6(value);
    const validV7=value.integrityVersion===7&&value.integrity===checksumForV7(value);
    const validV8=value.integrityVersion===8&&value.integrity===checksumForV8(value);
    const validV9=value.integrityVersion===SAVE_VERSION&&value.integrity===checksumFor(value);
    return validV9||validV8||validV7||validV6||validV5||validV4||validV3||validV2||legacy
  }
  function sanitizeOpponentHistory(raw,now=Date.now()){
    const clean={};
    if(!isRecord(raw))return clean;
    const entries=[];
    for(const [uid,list] of Object.entries(raw)){
      if(!isSafeKey(uid)||!/^[A-Za-z0-9_-]{3,128}$/.test(uid)||!Array.isArray(list))continue;
      const valid=[...new Set(list.filter(ts=>Number.isFinite(ts)&&ts>0&&ts<=now+60000&&now-ts<PVP_OPPONENT_WINDOW_MS).map(ts=>Math.floor(ts)))].sort((a,b)=>a-b).slice(-10);
      if(valid.length)entries.push([uid,valid])
    }
    entries.sort((a,b)=>b[1][b[1].length-1]-a[1][a[1].length-1]);
    for(const [uid,list] of entries.slice(0,100))clean[uid]=list;
    return clean
  }
  function mergeOpponentHistory(a,b,now=Date.now()){
    const merged={},first=sanitizeOpponentHistory(a,now),second=sanitizeOpponentHistory(b,now);
    const keys=new Set([...Object.keys(first),...Object.keys(second)]);
    for(const uid of keys){
      const combined=[...(first[uid]||[]),...(second[uid]||[])];
      if(combined.length)merged[uid]=combined
    }
    return sanitizeOpponentHistory(merged,now)
  }
  function countRecentOpponentMatches(history,opponentUid,now=Date.now()){
    if(!opponentUid||!isRecord(history))return 0;
    const list=history[opponentUid];
    if(!Array.isArray(list))return 0;
    return list.filter(ts=>Number.isFinite(ts)&&ts>0&&ts<=now+60000&&now-ts<PVP_OPPONENT_WINDOW_MS).length
  }
  function formatRemainingMs(ms){
    const totalSec=Math.max(1,Math.ceil(ms/1000)),hours=Math.floor(totalSec/3600),minutes=Math.floor(totalSec%3600/60),seconds=totalSec%60;
    if(hours>0)return `${hours} giờ ${minutes} phút`;
    if(minutes>0)return `${minutes} phút ${String(seconds).padStart(2,'0')} giây`;
    return `${seconds} giây`
  }
  function deviceRegSignature(deviceId,timestamps){
    return fnv1a(`${DEVICE_REG_SALT}:${deviceId}:${JSON.stringify(timestamps)}`)
  }
  function readDeviceReg(){
    const now=Date.now();
    try{
      const raw=localStorage.getItem(DEVICE_REG_KEY);
      if(!raw)return {deviceId:`dev-${createPlayerId()}-${createPlayerId()}`,timestamps:[],tampered:false};
      const parsed=JSON.parse(raw);
      if(!isRecord(parsed)||parsed.v!==1||typeof parsed.deviceId!=='string'||!Array.isArray(parsed.timestamps)||typeof parsed.sig!=='string'){
        return {deviceId:`dev-${createPlayerId()}-${createPlayerId()}`,timestamps:[now],tampered:true}
      }
      const cleanTs=parsed.timestamps.filter(ts=>Number.isFinite(ts)&&ts>0&&ts<=now+60000).map(ts=>Math.floor(ts)).sort((a,b)=>a-b);
      if(parsed.sig!==deviceRegSignature(parsed.deviceId,parsed.timestamps)){
        return {deviceId:parsed.deviceId,timestamps:[now],tampered:true}
      }
      return {deviceId:parsed.deviceId,timestamps:cleanTs.filter(ts=>now-ts<DEVICE_REG_WINDOW_MS).slice(-20),tampered:false}
    }catch(error){
      console.warn('Could not read device registration trace:',error);
      return {deviceId:`dev-${createPlayerId()}-${createPlayerId()}`,timestamps:[now],tampered:true}
    }
  }
  function writeDeviceReg(record){
    try{
      const timestamps=record.timestamps.slice(-20);
      const payload={v:1,deviceId:record.deviceId,timestamps,sig:deviceRegSignature(record.deviceId,timestamps)};
      localStorage.setItem(DEVICE_REG_KEY,JSON.stringify(payload))
    }catch(error){console.warn('Could not save device registration trace:',error)}
  }
  function checkDeviceRegistrationLimit(now=Date.now()){
    const record=readDeviceReg();
    if(record.tampered){
      writeDeviceReg(record);
      return {allowed:false,reason:'tampered',waitMs:DEVICE_REG_COOLDOWN_MS,count24h:record.timestamps.length}
    }
    const recent=record.timestamps.filter(ts=>now-ts<DEVICE_REG_WINDOW_MS).sort((a,b)=>a-b);
    const lastTs=recent.length?recent[recent.length-1]:0;
    if(lastTs&&now-lastTs<DEVICE_REG_COOLDOWN_MS){
      return {allowed:false,reason:'cooldown',waitMs:DEVICE_REG_COOLDOWN_MS-(now-lastTs),count24h:recent.length}
    }
    if(recent.length>=DEVICE_REG_MAX_24H){
      return {allowed:false,reason:'daily',waitMs:Math.max(1000,DEVICE_REG_WINDOW_MS-(now-recent[0])),count24h:recent.length}
    }
    return {allowed:true,reason:'',waitMs:0,count24h:recent.length}
  }
  function recordDeviceRegistration(now=Date.now()){
    const record=readDeviceReg();
    const recent=record.timestamps.filter(ts=>now-ts<DEVICE_REG_WINDOW_MS);
    recent.push(Math.floor(now));
    record.timestamps=recent.slice(-20);
    record.tampered=false;
    writeDeviceReg(record)
  }
  function freshState(){return {...defaults,collection:{},progression:{},expeditionSlots:['','',''],clearedRaidStages:[],unlockedWeapons:[],weaponDuplicates:{},weaponRefinements:{},equippedWeapons:{},pvpRewardedMatchIds:[],pvpOpponentHistory:{},lastPvpRoomCode:'',rankRewardsClaimed:[],redeemedGiftcodes:[],staminaUpdatedAt:Date.now(),playerId:`PID-${createPlayerId()}`,worldBossId:randomWorldBossId(),worldBossRefreshAt:Date.now()+WORLD_BOSS_COOLDOWN_MS}}
  function normalizeSaveObject(v,allowPrivileged=false){
    const collection={},progression={};
    if(isRecord(v.collection))for(const [id,count] of Object.entries(v.collection))if(isSafeKey(id)&&characters.some(c=>c.id===id)&&Number.isFinite(count)&&count>0)collection[id]=Math.min(99999,Math.floor(count));
    if(isRecord(v.progression))for(const [id,p] of Object.entries(v.progression)){
      if(!isSafeKey(id)||!characters.some(c=>c.id===id)||!isRecord(p))continue;
      progression[id]={level:Number.isFinite(p.level)?Math.max(1,Math.min(100,Math.floor(p.level))):1,upgradeLevel:Number.isFinite(p.upgradeLevel)?Math.max(1,Math.min(economy.characterUpgrade.maxLevel,Math.floor(p.upgradeLevel))):1,awakening:Number.isFinite(p.awakening)?Math.max(0,Math.min(6,Math.floor(p.awakening))):0,shards:Number.isFinite(p.shards)?Math.max(0,Math.min(100000,Math.floor(p.shards))):0}
    }
    const expeditionSlots=Array.isArray(v.expeditionSlots)?v.expeditionSlots.slice(0,3).map(id=>collection[id]&&characters.some(c=>c.id===id)?id:''):[];
    while(expeditionSlots.length<3)expeditionSlots.push('');
    const savedBannerId=typeof v.bannerId==='string'?v.bannerId:typeof v.activeBanner==='string'?v.activeBanner:'';
    const unlockedWeapons=Array.isArray(v.unlockedWeapons)?[...new Set(v.unlockedWeapons.filter(id=>typeof id==='string'&&weapons.some(weapon=>weapon.id===id)))]:[];
    const weaponDuplicates={};
    if(isRecord(v.weaponDuplicates))for(const [id,count] of Object.entries(v.weaponDuplicates))if(isSafeKey(id)&&weapons.some(weapon=>weapon.id===id)&&Number.isFinite(count)&&count>0)weaponDuplicates[id]=Math.min(99,Math.floor(count));
    const weaponRefinements={};
    if(isRecord(v.weaponRefinements))for(const [id,rank] of Object.entries(v.weaponRefinements))if(isSafeKey(id)&&weapons.some(weapon=>weapon.id===id&&weapon.signature)&&Number.isFinite(rank))weaponRefinements[id]=Math.max(1,Math.min(5,Math.floor(rank)));
    const equippedWeapons={};
    if(isRecord(v.equippedWeapons))for(const [characterId,weaponId] of Object.entries(v.equippedWeapons))if(isSafeKey(characterId)&&characters.some(character=>character.id===characterId)&&typeof weaponId==='string'&&unlockedWeapons.includes(weaponId))equippedWeapons[characterId]=weaponId;
    const worldBossId=worldBossCharacters.some(character=>character.id===v.worldBossId)?v.worldBossId:randomWorldBossId();
    const rewardedMatchIds=Array.isArray(v.pvpRewardedMatchIds)?[...new Set(v.pvpRewardedMatchIds.filter(id=>typeof id==='string'))].slice(-50):[];
    const rewardedWins=Number.isFinite(v.pvpRewardedWins)?Math.max(0,Math.min(economy.pvp.dailyRewardMatches,Math.floor(v.pvpRewardedWins))):0;
    const rewardedMatches=Number.isFinite(v.pvpRewardedMatches)?Math.max(0,Math.min(economy.pvp.dailyRewardMatches,Math.floor(v.pvpRewardedMatches))):Math.max(rewardedWins,Math.min(economy.pvp.dailyRewardMatches,rewardedMatchIds.length));
    return {
      gems:Number.isFinite(v.gems)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(v.gems))):defaults.gems,
      dust:Number.isFinite(v.dust)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(v.dust))):defaults.dust,
      pity:Number.isFinite(v.pity)?Math.max(0,Math.min(pityLimit,Math.floor(v.pity))):0,
      errorPity:Number.isFinite(v.errorPity)?Math.max(0,Math.min(ERROR_PITY_LIMIT,Math.floor(v.errorPity))):0,
      bannerId:['chrono','sovereign','serpent','chrono-eclipse','sovereigns-trial','serpent-wind'].includes(savedBannerId)?'celestial':banners.some(b=>b.id===savedBannerId)?savedBannerId:defaults.bannerId,
      collection,progression,dailyClaimDate:typeof v.dailyClaimDate==='string'?v.dailyClaimDate:'',
      farmGemClaimDate:typeof v.farmGemClaimDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.farmGemClaimDate)?v.farmGemClaimDate:'',
      farmGemClaims:Number.isFinite(v.farmGemClaims)?Math.max(0,Math.min(economy.farm.dailyGemClaims,Math.floor(v.farmGemClaims))):0,
      expeditionSlots,expeditionLastClaimAt:Number.isFinite(v.expeditionLastClaimAt)&&v.expeditionLastClaimAt>0?Math.floor(v.expeditionLastClaimAt):0,
      stamina:Number.isFinite(v.stamina)?Math.max(0,Math.min(MAX_STAMINA,Math.floor(v.stamina))):MAX_STAMINA,
      staminaUpdatedAt:Number.isFinite(v.staminaUpdatedAt)?Math.floor(v.staminaUpdatedAt):Date.now(),
      staminaRefillDate:typeof v.staminaRefillDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.staminaRefillDate)?v.staminaRefillDate:'',
      staminaRefillCount:Number.isFinite(v.staminaRefillCount)?Math.max(0,Math.min(99,Math.floor(v.staminaRefillCount))):0,
      clearedRaidStages:Array.isArray(v.clearedRaidStages)?[...new Set(v.clearedRaidStages.filter(id=>riftStages.some(stage=>stage.id===id)))]:[],
      raidLockUntil:Number.isFinite(v.raidLockUntil)?Math.floor(v.raidLockUntil):0,
      raidBattleToken:typeof v.raidBattleToken==='string'?v.raidBattleToken.slice(0,64):'',
      playerId:typeof v.playerId==='string'&&/^PID-[0-9A-F]{4}$/.test(v.playerId)?v.playerId:`PID-${createPlayerId()}`,
      unlockedWeapons,weaponDuplicates,weaponRefinements,equippedWeapons,worldBossId,
      worldBossRefreshAt:Number.isFinite(v.worldBossRefreshAt)&&v.worldBossRefreshAt>0?Math.floor(v.worldBossRefreshAt):Date.now()+WORLD_BOSS_COOLDOWN_MS,
      worldBossCooldownUntil:Number.isFinite(v.worldBossCooldownUntil)?Math.floor(v.worldBossCooldownUntil):0,
      worldBossBattleUntil:Number.isFinite(v.worldBossBattleUntil)?Math.floor(v.worldBossBattleUntil):0,
      worldBossBattleToken:typeof v.worldBossBattleToken==='string'?v.worldBossBattleToken.slice(0,64):'',
      creatorBadge:allowPrivileged&&v.creatorBadge===true,
      forceNextRarity:allowPrivileged&&(v.forceNextRarity==='SECRET'||v.forceNextRarity==='ERROR')?v.forceNextRarity:'',
      pvpRating:Number.isFinite(v.pvpRating)?Math.max(0,Math.min(100000,Math.floor(v.pvpRating))):defaults.pvpRating,
      pvpRewardDate:typeof v.pvpRewardDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.pvpRewardDate)?v.pvpRewardDate:'',
      pvpRewardedWins:rewardedWins,
      pvpRewardedMatches:rewardedMatches,
      pvpRewardedMatchIds:rewardedMatchIds,
      pvpOpponentHistory:sanitizeOpponentHistory(v.pvpOpponentHistory),
      lastPvpRoomCode:typeof v.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(v.lastPvpRoomCode)?v.lastPvpRoomCode:'',
      rankRewardsClaimed:Array.isArray(v.rankRewardsClaimed)?[...new Set(v.rankRewardsClaimed.filter(id=>economy.rankRewards.some(reward=>reward.id===id)))]:[],
      redeemedGiftcodes:Array.isArray(v.redeemedGiftcodes)?[...new Set(v.redeemedGiftcodes.filter(code=>typeof code==='string').map(code=>code.toUpperCase()))].slice(0,50):[]
    }
  }
  function loadState(){
    let raw;
    try{raw=localStorage.getItem(SAVE_KEY)}catch(error){console.warn('Could not read saved game state:',error);return freshState()}
    if(!raw)return freshState();
    try{
      const v=JSON.parse(raw);
      if(!v||typeof v!=='object'||Array.isArray(v)){integrityViolation=true;return freshState()}
      if(!hasValidIntegrity(v)){integrityViolation=true;return freshState()}
      return normalizeSaveObject(v,!!cloudUser&&canManageCloudPlayers())
    }catch(error){console.warn('Could not parse saved game state:',error);integrityViolation=true;return freshState()}
  }
  function save(){try{const payload={...state,integrityVersion:SAVE_VERSION,integrity:checksumFor(state)};localStorage.setItem(SAVE_KEY,JSON.stringify(payload));if(cloudUser&&!cloudSyncing)scheduleCloudSave(payload)}catch(error){console.error('Could not save game state:',error);showToast('Save failed. Check browser storage permissions.')}}
  function accountStatus(message,isError=false){const status=$('#account-status');status.textContent=message;status.classList.toggle('error',isError)}
  function cloudErrorMessage(error){return error&&typeof error.message==='string'?error.message.replace(/^Firebase:\s*/,'').slice(0,220):'Cloud service request failed.'}
  function cloudProfileFields(payload,username,includeModeration=false,allowPrivileged=canManageCloudPlayers()){
    const cleanSave=normalizeSaveObject(payload,allowPrivileged);
    cleanSave.integrityVersion=SAVE_VERSION;
    cleanSave.integrity=checksumFor(cleanSave);
    const normalizedUsername=String(username||'player').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,24);
    const profile={
      username:normalizedUsername.length>=3?normalizedUsername:'player',
      gems:cleanSave.gems,
      dust:cleanSave.dust,
      pitySecret:cleanSave.pity,
      pityError:cleanSave.errorPity,
      inventory:cleanSave.collection,
      weapons:{
        unlockedWeapons:cleanSave.unlockedWeapons,
        weaponDuplicates:cleanSave.weaponDuplicates,
        weaponRefinements:cleanSave.weaponRefinements,
        equippedWeapons:cleanSave.equippedWeapons
      },
      pvpRating:cleanSave.pvpRating,
      usedCodes:cleanSave.redeemedGiftcodes.slice(0,50),
      pvpOpponentHistory:sanitizeOpponentHistory(cleanSave.pvpOpponentHistory),
      lastPvpRoomCode:cleanSave.lastPvpRoomCode||'',
      showcaseTeam:buildShowcaseTeam(cleanSave),
      savedState:cleanSave,
      saveIntegrity:cleanSave.integrity,
      updatedAt:cloudSdk.serverTimestamp()
    };
    if(includeModeration){
      profile.isBanned=false;
      profile.banReason='';
      profile.pvpWins=0;
      profile.pvpMatches=0;
      profile.pvpRecentMatchIds=[];
      profile.pvpOpponentHistory={};
      profile.lastPvpRoomCode=''
    }
    return profile
  }
  async function reserveCloudUsername(user,username){
    const normalized=username.toLowerCase(),reference=cloudSdk.doc(cloudSdk.db,'usernames',normalized);
    await cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
      const reservation=await transaction.get(reference);
      if(reservation.exists()&&reservation.data().uid!==user.uid)throw new Error('That username is already reserved.');
      if(!reservation.exists())transaction.set(reference,{uid:user.uid,username:normalized,createdAt:Date.now()})
    })
  }
  function setAccountUi(username){
    $('#account-username').textContent=username||'OFFLINE';
    $('#account-logout').classList.toggle('hidden',!username);
    document.body.classList.toggle('account-required',!username);
    if(username)$('#account-modal').classList.add('hidden');
    else $('#account-modal').classList.remove('hidden')
  }
  function isGoogleLinked(user){
    return !!user&&Array.isArray(user.providerData)&&user.providerData.some(provider=>provider&&provider.providerId==='google.com')
  }
  function googleEmail(user){
    if(!user)return '';
    const entry=Array.isArray(user.providerData)?user.providerData.find(provider=>provider&&provider.providerId==='google.com'):null;
    return entry&&entry.email?entry.email:isGoogleLinked(user)?(user.email||''):''
  }
  function renderAccountLinkUi(user=cloudUser){
    const status=$('#account-link-status'),button=$('#account-link-google');
    if(!status||!button)return;
    if(!user){status.textContent='CHƯA ĐĂNG NHẬP';status.classList.remove('linked');button.classList.add('hidden');button.disabled=true;return}
    if(isGoogleLinked(user)){
      const mail=googleEmail(user);
      status.textContent=`✓ ĐÃ LIÊN KẾT GMAIL${mail?`: ${mail}`:''}`;
      status.classList.add('linked');
      button.classList.add('hidden');
      button.disabled=true
    }else{
      status.textContent='CHƯA LIÊN KẾT GMAIL (NÊN LIÊN KẾT ĐỂ BẢO VỆ TÀI KHOẢN)';
      status.classList.remove('linked');
      button.classList.remove('hidden');
      button.disabled=accountGoogleBusy||!cloudSdk
    }
  }
  function resetAccountForm(){
    $('#account-username-input').classList.remove('hidden');$('#account-password').classList.remove('hidden');
    document.querySelectorAll('#account-form label[for="account-username-input"],#account-form label[for="account-password"]').forEach(label=>label.classList.remove('hidden'));
    $('#account-submit').classList.remove('hidden');$('#account-mode').classList.remove('hidden');
    const divider=$('#account-oauth-divider'),googleBtn=$('#account-google'),googleHint=$('#account-google-hint');
    if(divider)divider.classList.remove('hidden');
    if(googleBtn)googleBtn.classList.remove('hidden');
    if(googleHint)googleHint.classList.remove('hidden');
    $('#account-import-local').classList.add('hidden');$('#account-import-logout').classList.add('hidden');
    accountMode='login';$('#account-submit').textContent='LOG IN';$('#account-mode').textContent='CREATE ACCOUNT';
    $('#account-password').setAttribute('autocomplete','current-password')
  }
  function setAccountSuspended(reason){
    accountSuspended=!!reason;
    document.body.classList.toggle('account-suspended-active',accountSuspended);
    const overlay=$('#account-suspended');
    overlay.classList.toggle('hidden',!accountSuspended);
    overlay.setAttribute('aria-hidden',String(!accountSuspended));
    $('#account-ban-reason').textContent=accountSuspended?`ACCOUNT SUSPENDED // ${reason}`:'';
  }
  function cloudPayload(){return {...state,integrityVersion:SAVE_VERSION,integrity:checksumFor(state)}}
  function isRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value)}
  function mergeCloudCounts(...sources){
    const merged={};
    for(const source of sources)if(isRecord(source))for(const [id,count] of Object.entries(source))if(isSafeKey(id)&&Number.isFinite(count)&&count>0)merged[id]=Math.max(merged[id]||0,Math.floor(count));
    return merged
  }
  function recoverCloudSave(profile){
    const saved=isRecord(profile.savedState)?profile.savedState:{},cloudWeapons=isRecord(profile.weapons)?profile.weapons:{};
    const gems=Number.isFinite(profile.gems)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(profile.gems))):Number.isFinite(saved.gems)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(saved.gems))):null;
    const dust=Number.isFinite(profile.dust)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(profile.dust))):Number.isFinite(saved.dust)?Math.max(0,Math.min(MAX_RESOURCE_VALUE,Math.floor(saved.dust))):null;
    if(gems===null||dust===null)return null;
    const savedCollection=isRecord(saved.collection)?saved.collection:{},cloudCollection=isRecord(profile.inventory)?profile.inventory:{};
    const collection={...mergeCloudCounts(savedCollection,cloudCollection)};
    const unlockedWeapons=[...new Set([
      ...(Array.isArray(saved.unlockedWeapons)?saved.unlockedWeapons:[]),
      ...(Array.isArray(cloudWeapons.unlockedWeapons)?cloudWeapons.unlockedWeapons:[])
    ].filter(id=>typeof id==='string'&&weapons.some(weapon=>weapon.id===id)))];
    const recovered=normalizeSaveObject({
      ...freshState(),
      ...saved,
      gems,dust,
      pity:Number.isFinite(profile.pitySecret)?profile.pitySecret:Number.isFinite(saved.pity)?saved.pity:0,
      errorPity:Number.isFinite(profile.pityError)?profile.pityError:Number.isFinite(saved.errorPity)?saved.errorPity:0,
      collection,
      progression:isRecord(saved.progression)?saved.progression:{},
      unlockedWeapons,
      weaponDuplicates:mergeCloudCounts(saved.weaponDuplicates,cloudWeapons.weaponDuplicates),
      weaponRefinements:mergeCloudCounts(saved.weaponRefinements,cloudWeapons.weaponRefinements),
      equippedWeapons:{
        ...(isRecord(saved.equippedWeapons)?saved.equippedWeapons:{}),
        ...(isRecord(cloudWeapons.equippedWeapons)?cloudWeapons.equippedWeapons:{})
      },
      pvpRating:Math.max(Number.isFinite(profile.pvpRating)?profile.pvpRating:0,Number.isFinite(saved.pvpRating)?saved.pvpRating:0),
      pvpOpponentHistory:mergeOpponentHistory(profile.pvpOpponentHistory,saved.pvpOpponentHistory),
      lastPvpRoomCode:typeof profile.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(profile.lastPvpRoomCode)?profile.lastPvpRoomCode:(typeof saved.lastPvpRoomCode==='string'?saved.lastPvpRoomCode:''),
      redeemedGiftcodes:[...new Set([
        ...(Array.isArray(saved.redeemedGiftcodes)?saved.redeemedGiftcodes:[]),
        ...(Array.isArray(profile.usedCodes)?profile.usedCodes:[])
      ].filter(code=>typeof code==='string').map(code=>code.toUpperCase()))]
    },!!cloudUser&&canManageCloudPlayers());
    recovered.integrityVersion=SAVE_VERSION;recovered.integrity=checksumFor(recovered);
    return recovered
  }
  function isInitialSave(payload){
    return payload.gems===defaults.gems&&payload.dust===defaults.dust&&payload.pity===0&&payload.errorPity===0
      &&!Object.keys(payload.collection||{}).length&&!Object.keys(payload.progression||{}).length
      &&!(payload.unlockedWeapons||[]).length
  }
  function cloudProfileHasProgress(profile){
    const saved=isRecord(profile.savedState)?profile.savedState:{},cloudWeapons=isRecord(profile.weapons)?profile.weapons:{};
    const hasCounts=value=>isRecord(value)&&Object.values(value).some(count=>Number.isFinite(count)&&count>0);
    return [profile.gems,saved.gems].some(value=>Number.isFinite(value)&&value!==defaults.gems)
      ||[profile.dust,saved.dust].some(value=>Number.isFinite(value)&&value!==defaults.dust)
      ||[profile.pvpRating,saved.pvpRating].some(value=>Number.isFinite(value)&&value!==defaults.pvpRating)
      ||Number(profile.pitySecret)>0||Number(profile.pityError)>0||Number(saved.pity)>0||Number(saved.errorPity)>0
      ||hasCounts(profile.inventory)||hasCounts(saved.collection)||hasCounts(saved.progression)
      ||!!((cloudWeapons.unlockedWeapons||[]).length)||!!((saved.unlockedWeapons||[]).length)
      ||hasCounts(cloudWeapons.weaponDuplicates)||hasCounts(cloudWeapons.weaponRefinements)||hasCounts(saved.weaponDuplicates)||hasCounts(saved.weaponRefinements)
      ||!!((cloudWeapons.equippedWeapons&&Object.keys(cloudWeapons.equippedWeapons).length)||(saved.equippedWeapons&&Object.keys(saved.equippedWeapons).length))
      ||Number(profile.pvpWins)>0||Number(profile.pvpMatches)>0
      ||!!((profile.usedCodes||[]).length)||!!((saved.redeemedGiftcodes||[]).length)||!!((saved.rankRewardsClaimed||[]).length)
      ||!!saved.dailyClaimDate||Number(saved.farmGemClaims)>0||!!saved.farmGemClaimDate
      ||Number(saved.pvpRewardedMatches)>0||Number(saved.pvpRewardedWins)>0||!!saved.pvpRewardDate
      ||(Array.isArray(saved.expeditionSlots)&&saved.expeditionSlots.some(Boolean))||Number(saved.expeditionLastClaimAt)>0
      ||(Number.isFinite(saved.stamina)&&saved.stamina<MAX_STAMINA)||Number(saved.staminaRefillCount)>0
      ||!!(Array.isArray(saved.clearedRaidStages)&&saved.clearedRaidStages.length)
      ||Number(saved.raidLockUntil)>0||Number(saved.worldBossCooldownUntil)>0||Number(saved.worldBossBattleUntil)>0
      ||saved.creatorBadge===true||!!saved.forceNextRarity
      ||!!(Array.isArray(profile.showcaseTeam)&&profile.showcaseTeam.length)
  }
  function localSaveCanMigrate(uid){
    if(!localSaveExistedAtBoot)return false;
    try{return hasValidIntegrity(JSON.parse(localStorage.getItem(SAVE_KEY)||'null'))&&(!localStorage.getItem(CLOUD_OWNER_KEY)||localStorage.getItem(CLOUD_OWNER_KEY)===uid)}
    catch(error){console.warn('Could not validate local save for cloud migration:',error);return false}
  }
  function showLocalMigrationPrompt(username){
    setAccountUi('');
    $('#account-username-input').classList.add('hidden');$('#account-password').classList.add('hidden');
    document.querySelectorAll('#account-form label[for="account-username-input"],#account-form label[for="account-password"]').forEach(label=>label.classList.add('hidden'));
    $('#account-submit').classList.add('hidden');$('#account-mode').classList.add('hidden');
    const divider=$('#account-oauth-divider'),googleBtn=$('#account-google'),googleHint=$('#account-google-hint');
    if(divider)divider.classList.add('hidden');
    if(googleBtn)googleBtn.classList.add('hidden');
    if(googleHint)googleHint.classList.add('hidden');
    $('#account-import-local').classList.remove('hidden');$('#account-import-local').disabled=false;
    $('#account-import-logout').classList.remove('hidden');
    accountStatus(`SIGNED IN AS ${username.toUpperCase()} · IMPORT YOUR VERIFIED LOCAL SAVE TO CONTINUE.`);
  }
  function scheduleCloudSave(){
    if(!cloudUser||cloudHydratedUid!==cloudUser.uid||cloudSyncing||accountSuspended)return;
    cloudSavePending=true;window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer=window.setTimeout(()=>cloudSaveNow().catch(error=>{accountStatus(`CLOUD SAVE FAILED · ${cloudErrorMessage(error)}`,true);console.error('Cloud profile save failed:',error)}),1500)
  }
  async function cloudSaveNow(payload=cloudPayload()){
    if(!cloudUser||!cloudSdk||accountSuspended)return;
    if(cloudHydratedUid!==cloudUser.uid)throw new Error('Cloud save blocked until this account has been hydrated from Firestore.');
    window.clearTimeout(cloudSaveTimer);cloudSavePending=false;cloudSyncing=true;
    const uid=cloudUser.uid,reference=cloudSdk.doc(cloudSdk.db,'users',uid);
    let outcome;
    try{
      outcome=await cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
        const snapshot=await transaction.get(reference);
        if(snapshot.exists()){
          const previous=snapshot.data();
          if(previous.isBanned===true)return {banned:previous.banReason||'Account suspended.'};
          if(previous.savedState&&hasValidIntegrity(previous.savedState)){
            if(previous.savedState.integrity!==cloudLastSaveIntegrity){
              return {restore:previous.savedState,status:'NEWER FIRESTORE SAVE RESTORED',profile:previous}
            }
          }else if(previous.savedState||cloudProfileHasProgress(previous)){
            const recovered=recoverCloudSave(previous);
            if(!recovered)throw new Error('Existing Firestore save cannot be recovered; refusing to overwrite it.');
            if(recovered.integrity!==cloudLastSaveIntegrity)return {restore:recovered,status:'EXISTING FIRESTORE DATA RECOVERED · DEFAULT OVERWRITE BLOCKED',profile:previous}
          }
          if(isInitialSave(payload)&&cloudProfileHasProgress(previous)){
            const authoritative=previous.savedState&&hasValidIntegrity(previous.savedState)?previous.savedState:recoverCloudSave(previous);
            if(!authoritative)throw new Error('Existing Firestore data cannot be recovered; refusing to overwrite it.');
            if(!isInitialSave(authoritative))return {restore:authoritative,status:'EXISTING FIRESTORE SAVE RESTORED · DEFAULT OVERWRITE BLOCKED',profile:previous}
          }
          const prevRating=Number.isSafeInteger(previous.pvpRating)?Math.max(0,Math.min(100000,previous.pvpRating)):defaults.pvpRating;
          const prevWins=Number.isSafeInteger(previous.pvpWins)?Math.max(0,previous.pvpWins):0;
          const prevMatches=Number.isSafeInteger(previous.pvpMatches)?Math.max(prevWins,previous.pvpMatches):prevWins;
          const prevRecent=Array.isArray(previous.pvpRecentMatchIds)?previous.pvpRecentMatchIds.filter(id=>typeof id==='string').slice(-100):[];
          const prevHistory=mergeOpponentHistory(previous.pvpOpponentHistory,payload.pvpOpponentHistory);
          const prevRoomCode=typeof previous.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(previous.lastPvpRoomCode)?previous.lastPvpRoomCode:'';
          const prevSaved=isRecord(previous.savedState)?previous.savedState:{};
          const mergedPayload={
            ...payload,
            pvpRating:prevRating,
            pvpOpponentHistory:prevHistory,
            lastPvpRoomCode:prevRoomCode,
            redeemedGiftcodes:[...new Set([...(Array.isArray(previous.usedCodes)?previous.usedCodes:[]),...(Array.isArray(prevSaved.redeemedGiftcodes)?prevSaved.redeemedGiftcodes:[]),...(Array.isArray(payload.redeemedGiftcodes)?payload.redeemedGiftcodes:[])].filter(c=>typeof c==='string').map(c=>c.toUpperCase()))].slice(0,50),
            rankRewardsClaimed:[...new Set([...(Array.isArray(prevSaved.rankRewardsClaimed)?prevSaved.rankRewardsClaimed:[]),...(Array.isArray(payload.rankRewardsClaimed)?payload.rankRewardsClaimed:[])].filter(id=>economy.rankRewards.some(r=>r.id===id)))],
            clearedRaidStages:[...new Set([...(Array.isArray(prevSaved.clearedRaidStages)?prevSaved.clearedRaidStages:[]),...(Array.isArray(payload.clearedRaidStages)?payload.clearedRaidStages:[])].filter(id=>riftStages.some(s=>s.id===id)))]
          };
          const fields=cloudProfileFields(mergedPayload,previous.username||cloudUsername.toLowerCase(),false,canManageCloudPlayers());
          fields.pvpWins=prevWins;
          fields.pvpMatches=prevMatches;
          fields.pvpRecentMatchIds=prevRecent;
          fields.pvpOpponentHistory=prevHistory;
          fields.lastPvpRoomCode=prevRoomCode;
          transaction.update(reference,fields);
          return {saved:true,committedSave:fields.savedState,wins:prevWins,matches:prevMatches,lastRoomCode:prevRoomCode,history:prevHistory}
        }else{
          const isAdm=canManageCloudPlayers();
          const createPayload={
            ...payload,
            gems:isAdm?payload.gems:Math.min(500000,Math.max(0,Math.floor(payload.gems))),
            dust:isAdm?payload.dust:Math.min(500000,Math.max(0,Math.floor(payload.dust))),
            pvpRating:isAdm?payload.pvpRating:Math.min(1000,Math.max(0,Math.floor(payload.pvpRating))),
            pvpOpponentHistory:{},
            lastPvpRoomCode:'',
            creatorBadge:isAdm&&payload.creatorBadge===true,
            forceNextRarity:isAdm?payload.forceNextRarity:''
          };
          const fields=cloudProfileFields(createPayload,cloudUsername.toLowerCase(),true,isAdm);
          transaction.set(reference,fields);
          return {saved:true,committedSave:fields.savedState,wins:0,matches:0,lastRoomCode:'',history:{}}
        }
      });
      if(outcome.banned){setAccountSuspended(outcome.banned);throw new Error(outcome.banned)}
      if(outcome.restore){
        if(outcome.profile){
          cloudPvpWins=Number.isSafeInteger(outcome.profile.pvpWins)?Math.max(0,outcome.profile.pvpWins):cloudPvpWins;
          cloudPvpMatches=Number.isSafeInteger(outcome.profile.pvpMatches)?Math.max(cloudPvpWins,outcome.profile.pvpMatches):cloudPvpMatches;
          cloudLastPvpRoomCode=typeof outcome.profile.lastPvpRoomCode==='string'?outcome.profile.lastPvpRoomCode:'';
          cloudOpponentHistory=sanitizeOpponentHistory(outcome.profile.pvpOpponentHistory)
        }
        applyCloudSave(outcome.restore,uid);accountStatus(outcome.status);
        return
      }
      cloudPvpWins=outcome.wins;cloudPvpMatches=outcome.matches;
      cloudLastPvpRoomCode=outcome.lastRoomCode;cloudOpponentHistory=outcome.history;
      if(outcome.committedSave&&outcome.committedSave.integrity!==payload.integrity){
        applyCloudSave(outcome.committedSave,uid)
      }else{
        cloudLastSaveIntegrity=outcome.committedSave?outcome.committedSave.integrity:payload.integrity;
        try{localStorage.setItem(CLOUD_OWNER_KEY,uid)}catch(error){console.warn('Could not record cloud profile owner:',error)}
      }
      accountStatus('CLOUD SAVE SYNCED');
    }catch(error){
      throw error
    }finally{
      cloudSyncing=false;
      if(cloudUser&&cloudUser.uid===uid&&!accountSuspended&&cloudPayload().integrity!==cloudLastSaveIntegrity)scheduleCloudSave()
    }
    if(outcome.saved&&cloudUser&&!accountSuspended)syncPvpLeaderboard().catch(error=>{console.error('Could not refresh the public showcase team:',error)})
  }
  function applyCloudSave(payload,uid){
    if(!hasValidIntegrity(payload))throw new Error('Cloud save integrity verification failed.');
    const normalized=normalizeSaveObject(payload,!!cloudUser&&canManageCloudPlayers());
    const stored={...normalized,integrityVersion:SAVE_VERSION,integrity:checksumFor(normalized)};
    localStorage.setItem(SAVE_KEY,JSON.stringify(stored));localStorage.setItem(CLOUD_OWNER_KEY,uid);
    state=loadState();integrityViolation=false;$('#integrity-warning').classList.add('hidden');renderAll();cloudLastSaveIntegrity=payload.integrity
  }
  async function cloudImportLocalSave(){
    if(!cloudUser)return;
    let localPayload;
    try{localPayload=JSON.parse(localStorage.getItem(SAVE_KEY)||'null')}catch(error){accountStatus('LOCAL SAVE CANNOT BE PARSED.',true);return}
    if(!hasValidIntegrity(localPayload)){accountStatus('LOCAL SAVE FAILED INTEGRITY CHECK. IT WAS NOT UPLOADED.',true);return}
    $('#account-import-local').disabled=true;accountStatus('IMPORTING VERIFIED LOCAL SAVE…');
    try{
      const isAdm=canManageCloudPlayers();
      const sanitized=normalizeSaveObject(localPayload,isAdm);
      if(!isAdm){
        sanitized.pvpRating=Math.min(1000,sanitized.pvpRating);
        sanitized.gems=Math.min(500000,sanitized.gems);
        sanitized.dust=Math.min(500000,sanitized.dust);
        sanitized.pvpOpponentHistory={};
        sanitized.lastPvpRoomCode=''
      }
      state=sanitized;cloudHydratedUid=cloudUser.uid;
      await cloudSaveNow(cloudPayload());
      localStorage.setItem(CLOUD_OWNER_KEY,cloudUser.uid);
      resetAccountForm();setAccountUi(cloudUsername.toUpperCase());setAccountSuspended('');renderAccountLinkUi(cloudUser);renderAll();
      await cloudConnectUser(cloudUser)
    }
    catch(error){$('#account-import-local').disabled=false;accountStatus(`IMPORT FAILED · ${cloudErrorMessage(error)}`,true);console.error('Local save migration failed:',error)}
  }
  function googleFriendlyError(error){
    const code=error&&typeof error.code==='string'?error.code:'';
    if(code==='auth/popup-closed-by-user')return 'Bạn đã đóng cửa sổ đăng nhập Google.';
    if(code==='auth/cancelled-popup-request')return 'Yêu cầu đăng nhập Google đã bị hủy.';
    if(code==='auth/popup-blocked')return 'Trình duyệt đã chặn popup Google. Hãy cho phép popup cho trang web này.';
    if(code==='auth/credential-already-in-use')return 'Gmail này đã được liên kết với một tài khoản khác. Hãy chọn Gmail khác hoặc đăng nhập bằng Gmail đó.';
    if(code==='auth/provider-already-linked')return 'Tài khoản này đã được liên kết với Google trước đó.';
    if(code==='auth/account-exists-with-different-credential')return 'Email này đã tồn tại với phương thức đăng nhập khác. Hãy đăng nhập tài khoản cũ rồi vào Menu → Liên kết Google.';
    if(code==='auth/operation-not-allowed')return 'Google Sign-In chưa được bật trong Firebase Authentication Console.';
    if(code==='auth/unauthorized-domain')return 'Tên miền hiện tại chưa được cấp phép (Authorized Domains) trong Firebase Console.';
    if(code==='auth/requires-recent-login')return 'Vui lòng đăng xuất và đăng nhập lại trước khi liên kết Google.';
    if(code==='auth/network-request-failed')return 'Lỗi mạng khi kết nối Google. Vui lòng thử lại.';
    return cloudErrorMessage(error)
  }
  async function ensureGoogleUsername(user){
    const rawBase=((user.email||'').split('@')[0]||user.displayName||'player').toLowerCase().replace(/[^a-z0-9]/g,'');
    let base=rawBase.slice(0,18);
    if(base.length<3)base=`${base}astra`.slice(0,8);
    const alphabet='abcdefghijklmnopqrstuvwxyz0123456789';
    for(let attempt=0;attempt<6;attempt++){
      let candidate=base;
      if(attempt>0){
        let suffix='';
        for(let i=0;i<4;i++)suffix+=alphabet[Math.floor(Math.random()*alphabet.length)];
        candidate=`${base.slice(0,20)}${suffix}`
      }
      try{await reserveCloudUsername(user,candidate);return candidate}
      catch(error){if(!/already reserved/i.test(String(error&&error.message||'')))throw error}
    }
    throw new Error('Không thể tạo tên hiển thị duy nhất cho tài khoản Google. Vui lòng thử lại.')
  }
  async function cloudConnectUser(user){
    if(!user||!cloudSdk||cloudConnectingUid===user.uid)return;
    cloudConnectingUid=user.uid;
    try{
      const token=await cloudSdk.getIdTokenResult(user,true);
      cloudAdminClaim=token.claims.admin===true;
      const email=(user.email||'').toLowerCase();
      cloudUsername=email.endsWith('@astra.game')?email.slice(0,-'@astra.game'.length):'';
      cloudUser=user;cloudHydratedUid='';
      if(cloudSnapshotUnsubscribe){cloudSnapshotUnsubscribe();cloudSnapshotUnsubscribe=null}
      const reference=cloudSdk.doc(cloudSdk.db,'users',user.uid),snapshot=await cloudSdk.getDoc(reference),ownerUid=localStorage.getItem(CLOUD_OWNER_KEY);
      if(snapshot.exists()){
        const profile=snapshot.data();
        if(typeof profile.username==='string'&&/^[a-z0-9]{3,24}$/.test(profile.username))cloudUsername=profile.username;
        else if(!cloudUsername)cloudUsername=await ensureGoogleUsername(user);
        cloudPvpWins=Number.isSafeInteger(profile.pvpWins)?Math.max(0,profile.pvpWins):0;
        cloudPvpMatches=Number.isSafeInteger(profile.pvpMatches)?Math.max(cloudPvpWins,profile.pvpMatches):cloudPvpWins;
        cloudLastPvpRoomCode=typeof profile.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(profile.lastPvpRoomCode)?profile.lastPvpRoomCode:'';
        cloudOpponentHistory=sanitizeOpponentHistory(profile.pvpOpponentHistory);
        if(profile.isBanned===true){setAccountUi(cloudUsername.toUpperCase());renderAccountLinkUi(user);setAccountSuspended(profile.banReason||'Account suspended by an administrator.');return}
        let authoritative=null;
        if(profile.savedState&&hasValidIntegrity(profile.savedState))authoritative=profile.savedState;
        else authoritative=recoverCloudSave(profile);
        if(authoritative){
          applyCloudSave(authoritative,user.uid);
          if(Object.keys(cloudOpponentHistory).length){state.pvpOpponentHistory=mergeOpponentHistory(state.pvpOpponentHistory,cloudOpponentHistory)}
          if(cloudLastPvpRoomCode&&!state.lastPvpRoomCode)state.lastPvpRoomCode=cloudLastPvpRoomCode;
          cloudHydratedUid=user.uid;
          const canonicalHash=checksumFor(normalizeSaveObject(authoritative,canManageCloudPlayers()));
          const needsMigration=!profile.savedState||profile.savedState.integrityVersion!==SAVE_VERSION||profile.savedState.integrity!==authoritative.integrity||authoritative.integrity!==canonicalHash||(!canManageCloudPlayers()&&(profile.savedState.creatorBadge===true||!!profile.savedState.forceNextRarity));
          if(needsMigration)await cloudSaveNow(cloudPayload())
        }else if(cloudProfileHasProgress(profile)){
          throw new Error('Existing Firestore data is incomplete and cannot be safely recovered. No default save was written.')
        }else if(localSaveCanMigrate(user.uid)){
          showLocalMigrationPrompt(cloudUsername);renderAccountLinkUi(user);return
        }else{
          if(ownerUid&&ownerUid!==user.uid)state=freshState();
          cloudHydratedUid=user.uid;
          await cloudSaveNow(cloudPayload())
        }
      }else{
        cloudPvpWins=0;cloudPvpMatches=0;cloudLastPvpRoomCode='';cloudOpponentHistory={};
        if(!cloudUsername||!/^[a-z0-9]{3,24}$/.test(cloudUsername))cloudUsername=await ensureGoogleUsername(user);
        if(localSaveCanMigrate(user.uid)){showLocalMigrationPrompt(cloudUsername);renderAccountLinkUi(user);return}
        if(ownerUid&&ownerUid!==user.uid)state=freshState();
        cloudHydratedUid=user.uid;
        await cloudSaveNow(cloudPayload())
      }
      setAccountUi(cloudUsername.toUpperCase());renderAccountLinkUi(user);setAccountSuspended('');
      cloudSnapshotUnsubscribe=cloudSdk.onSnapshot(reference,change=>{
        if(!change.exists())return;
        const data=change.data();
        if(data.isBanned===true){setAccountSuspended(data.banReason||'Account suspended by an administrator.');return}
        if(accountSuspended)setAccountSuspended('');
        if(cloudHydratedUid!==user.uid||cloudSyncing)return;
        cloudPvpWins=Number.isSafeInteger(data.pvpWins)?Math.max(0,data.pvpWins):cloudPvpWins;
        cloudPvpMatches=Number.isSafeInteger(data.pvpMatches)?Math.max(cloudPvpWins,data.pvpMatches):cloudPvpMatches;
        if(typeof data.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(data.lastPvpRoomCode))cloudLastPvpRoomCode=data.lastPvpRoomCode;
        if(isRecord(data.pvpOpponentHistory))cloudOpponentHistory=sanitizeOpponentHistory(data.pvpOpponentHistory);
        const saved=data.savedState;
        if(saved&&hasValidIntegrity(saved)&&saved.integrity!==cloudLastSaveIntegrity){
          window.clearTimeout(cloudSaveTimer);cloudSavePending=false;applyCloudSave(saved,user.uid);
          if(saved.integrityVersion!==SAVE_VERSION)cloudSaveNow(cloudPayload()).catch(error=>{accountStatus(`CLOUD SAVE MIGRATION FAILED · ${cloudErrorMessage(error)}`,true);console.error('Cloud save version migration failed:',error)})
        }else if(!saved||!hasValidIntegrity(saved)){
          const recovered=recoverCloudSave(data);
          if(!recovered){accountStatus('CLOUD SAVE FAILED INTEGRITY AND RECOVERY.',true);return}
          applyCloudSave(recovered,user.uid);
          cloudSaveNow(cloudPayload()).catch(error=>{accountStatus(`CLOUD SAVE RECOVERY FAILED · ${cloudErrorMessage(error)}`,true);console.error('Cloud snapshot recovery failed:',error)})
        }
      },error=>{accountStatus(`CLOUD LISTENER FAILED · ${cloudErrorMessage(error)}`,true);console.error('Cloud profile listener failed:',error)});
      accountStatus('CLOUD ACCOUNT CONNECTED');
      syncPvpLeaderboard().catch(error=>{console.error('Could not initialize PvP leaderboard profile:',error)})
    }finally{cloudConnectingUid=''}
  }
  async function accountSubmit(event){
    event.preventDefault();
    const now=Date.now();
    if(now-lastAuthAttemptAt<AUTH_SUBMIT_COOLDOWN_MS){
      accountStatus(`VUI LÒNG CHỜ ${Math.ceil((AUTH_SUBMIT_COOLDOWN_MS-(now-lastAuthAttemptAt))/1000)} GIÂY TRƯỚC KHI THỬ LẠI.`,true);
      return
    }
    const username=$('#account-username-input').value.trim(),password=$('#account-password').value;
    if(!/^[A-Za-z0-9]{3,24}$/.test(username)){accountStatus('USERNAME MUST BE 3–24 LETTERS OR NUMBERS.',true);return}
    if(password.length<6){accountStatus('PASSWORD MUST BE AT LEAST 6 CHARACTERS.',true);return}
    if(!cloudSdk){accountStatus(`FIREBASE UNAVAILABLE · ${cloudErrorMessage(cloudFirebaseError)}`,true);return}
    if(accountMode==='register'){
      const limitCheck=checkDeviceRegistrationLimit(now);
      if(!limitCheck.allowed){
        const wait=formatRemainingMs(limitCheck.waitMs);
        const msg=limitCheck.reason==='daily'
          ?`CHẶN SPAM CLONE: Trình duyệt này đã tạo tối đa ${DEVICE_REG_MAX_24H} tài khoản trong 24 giờ. Thử lại sau ${wait} hoặc dùng Google (Gmail).`
          :limitCheck.reason==='tampered'
          ?`PHÁT HIỆN CAN THIỆP DẤU VẾT THIẾT BỊ: Vui lòng chờ ${wait} trước khi đăng ký mới hoặc dùng Google (Gmail).`
          :`Vui lòng chờ ${wait} trước khi tạo thêm tài khoản mới trên trình duyệt này (hoặc dùng Google/Gmail).`;
        accountStatus(msg,true);
        return
      }
    }
    lastAuthAttemptAt=now;
    const email=`${username.toLowerCase()}@astra.game`,submit=$('#account-submit'),googleBtn=$('#account-google');
    submit.disabled=true;$('#account-mode').disabled=true;if(googleBtn)googleBtn.disabled=true;
    accountStatus(accountMode==='register'?'CREATING SECURE ACCOUNT…':'SIGNING IN…');cloudAuthBusy=true;
    try{
      let credential;
      if(accountMode==='register'){
        credential=await cloudSdk.createUserWithEmailAndPassword(cloudSdk.auth,email,password);
        try{await reserveCloudUsername(credential.user,username)}
        catch(error){await cloudSdk.deleteUser(credential.user).catch(()=>{});throw error}
        recordDeviceRegistration()
      }else credential=await cloudSdk.signInWithEmailAndPassword(cloudSdk.auth,email,password);
      $('#account-password').value='';cloudAuthBusy=false;authInitialized=true;lastAuthUid=credential.user.uid;await cloudConnectUser(credential.user)
    }catch(error){
      cloudAuthBusy=false;$('#account-password').value='';accountStatus(`AUTHENTICATION FAILED · ${cloudErrorMessage(error)}`,true);console.error('Firebase account authentication failed:',error)
    }finally{submit.disabled=false;$('#account-mode').disabled=false;if(googleBtn)googleBtn.disabled=false}
  }
  async function accountGoogleSignIn(){
    if(!cloudSdk||!cloudSdk.GoogleAuthProvider||!cloudSdk.signInWithPopup){accountStatus('GOOGLE SIGN-IN KHÔNG KHẢ DỤNG. KIỂM TRA CẤU HÌNH FIREBASE.',true);return}
    if(accountGoogleBusy||cloudAuthBusy)return;
    accountGoogleBusy=true;cloudAuthBusy=true;
    const submit=$('#account-submit'),modeBtn=$('#account-mode'),googleBtn=$('#account-google');
    submit.disabled=true;modeBtn.disabled=true;if(googleBtn)googleBtn.disabled=true;
    accountStatus('ĐANG MỞ ĐĂNG NHẬP GOOGLE (GMAIL)…');
    try{
      const provider=new cloudSdk.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      const credential=await cloudSdk.signInWithPopup(cloudSdk.auth,provider);
      $('#account-password').value='';
      cloudAuthBusy=false;authInitialized=true;lastAuthUid=credential.user.uid;
      await cloudConnectUser(credential.user)
    }catch(error){
      cloudAuthBusy=false;
      accountStatus(`GOOGLE LOGIN FAILED · ${googleFriendlyError(error)}`,true);
      console.error('Google Sign-In failed:',error)
    }finally{
      accountGoogleBusy=false;
      submit.disabled=false;modeBtn.disabled=false;if(googleBtn)googleBtn.disabled=false;
      renderAccountLinkUi(cloudUser)
    }
  }
  async function accountLinkGoogle(){
    if(!cloudSdk||!cloudUser||!cloudSdk.GoogleAuthProvider||!cloudSdk.linkWithPopup){showToast('Google linking is unavailable right now.');return}
    if(isGoogleLinked(cloudUser)){showToast('Tài khoản này đã được liên kết với Google rồi.');renderAccountLinkUi(cloudUser);return}
    if(accountGoogleBusy)return;
    accountGoogleBusy=true;renderAccountLinkUi(cloudUser);
    try{
      const provider=new cloudSdk.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      const result=await cloudSdk.linkWithPopup(cloudUser,provider);
      await cloudSdk.getIdTokenResult(result.user,true);
      cloudUser=result.user;
      showToast('Đã liên kết thành công với Google (Gmail)! Save v9 của bạn được giữ nguyên.')
    }catch(error){
      showToast(googleFriendlyError(error));
      console.error('Google account linking failed:',error)
    }finally{
      accountGoogleBusy=false;renderAccountLinkUi(cloudUser)
    }
  }
  function initializeFirebaseAccount(event){
    if(cloudSdk)return;
    const detail=event&&isRecord(event.detail)?event.detail:{};
    cloudSdk=detail.sdk||null;
    cloudFirebaseError=detail.error||null;
    if(!cloudSdk){accountStatus(`FIREBASE INITIALIZATION FAILED · ${cloudErrorMessage(cloudFirebaseError)}`,true);return}
    $('#account-submit').disabled=false;$('#account-mode').disabled=false;
    const googleBtn=$('#account-google');if(googleBtn)googleBtn.disabled=false;
    accountStatus('SIGN IN OR CREATE YOUR ASTRA ACCOUNT.');
    renderAccountLinkUi(cloudUser);
    cloudSdk.onAuthStateChanged(cloudSdk.auth,user=>{
      if(cloudAuthBusy)return;
      const nextUid=user?user.uid:null;
      if(authInitialized&&nextUid===lastAuthUid)return;
      authInitialized=true;lastAuthUid=nextUid;
      if(user)cloudConnectUser(user).catch(error=>{accountStatus(`CLOUD LOGIN FAILED · ${cloudErrorMessage(error)}`,true);console.error('Cloud account initialization failed:',error)});
      else{cloudUser=null;cloudHydratedUid='';cloudLastSaveIntegrity='';cloudUsername='';cloudAdminClaim=false;cloudPvpWins=0;cloudPvpMatches=0;cloudLastPvpRoomCode='';cloudOpponentHistory={};if(cloudSnapshotUnsubscribe){cloudSnapshotUnsubscribe();cloudSnapshotUnsubscribe=null}setAccountUi('');renderAccountLinkUi(null);setAccountSuspended('');resetAccountForm();accountStatus('SIGN IN OR CREATE YOUR ASTRA ACCOUNT.')}
    },error=>{accountStatus(`AUTH STATE FAILED · ${cloudErrorMessage(error)}`,true);console.error('Firebase auth listener failed:',error)})
  }
  async function accountLogout(){
    if(!cloudSdk||!cloudUser)return;
    const button=$('#account-logout');button.disabled=true;
    try{
      if(cloudSavePending)await cloudSaveNow();
      await cloudSdk.signOut(cloudSdk.auth)
    }catch(error){accountStatus(`LOGOUT SAVE FAILED · ${cloudErrorMessage(error)}`,true);console.error('Could not finish cloud logout:',error)}
    finally{button.disabled=false}
  }
  function saveToBase64(payload){
    const bytes=new TextEncoder().encode(JSON.stringify(payload));let binary='';
    for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
    return btoa(binary)
  }
  function decodeSaveTransfer(input){
    const text=input.trim();if(!text)throw new Error('Paste a transfer code or raw save JSON first.');
    if(text.length>5_000_000)throw new Error('The supplied save is too large to import.');
    if(text.startsWith('{'))return text;
    const compact=text.replace(/\s+/g,'');
    if(!/^[A-Za-z0-9+/]*={0,2}$/.test(compact)||compact.length%4===1)throw new Error('This is not valid Base64 or raw save JSON.');
    const binary=atob(compact.padEnd(Math.ceil(compact.length/4)*4,'='));
    const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  }
  function exportSaveTransfer(){
    syncStateFromStorage();
    const payload={...state,integrityVersion:SAVE_VERSION,integrity:checksumFor(state)};
    $('#save-export-code').value=saveToBase64(payload);
    $('#save-transfer-status').textContent='Save exported with its verified integrity checksum.'
  }
  async function importSaveTransfer(){
    const status=$('#save-transfer-status');
    try{
      const raw=decodeSaveTransfer($('#save-import-code').value),payload=JSON.parse(raw);
      if(!hasValidIntegrity(payload))throw new Error('Integrity check failed. The save is invalid or has been modified.');
      const isAdm=!!cloudUser&&canManageCloudPlayers();
      const sanitized=normalizeSaveObject(payload,isAdm);
      if(cloudUser){
        if(!isAdm&&(sanitized.gems>state.gems+12000||sanitized.dust>state.dust+50000)){
          throw new Error('Không thể nhập file save có chênh lệch Gems/Dust quá lớn vào tài khoản Cloud đang hoạt động.')
        }
        sanitized.pvpRating=state.pvpRating;
        sanitized.pvpRewardDate=state.pvpRewardDate;
        sanitized.pvpRewardedWins=state.pvpRewardedWins;
        sanitized.pvpRewardedMatches=state.pvpRewardedMatches;
        sanitized.pvpRewardedMatchIds=[...state.pvpRewardedMatchIds];
        sanitized.pvpOpponentHistory=mergeOpponentHistory(state.pvpOpponentHistory,cloudOpponentHistory);
        sanitized.lastPvpRoomCode=cloudLastPvpRoomCode||state.lastPvpRoomCode;
        sanitized.rankRewardsClaimed=[...new Set([...state.rankRewardsClaimed,...sanitized.rankRewardsClaimed])];
        sanitized.clearedRaidStages=[...new Set([...state.clearedRaidStages,...sanitized.clearedRaidStages])];
        sanitized.redeemedGiftcodes=[...new Set([...state.redeemedGiftcodes,...sanitized.redeemedGiftcodes])].slice(0,50)
      }
      state=sanitized;save();if(cloudUser){await cloudSaveNow();localStorage.setItem(CLOUD_OWNER_KEY,cloudUser.uid)}
      status.textContent='Save verified and imported. The game has been updated.';
      renderAll();$('#transfer-modal').classList.add('hidden')
    }catch(error){
      status.textContent=error instanceof SyntaxError?'The supplied text is not valid save JSON.':error.message;
      if(!(error instanceof SyntaxError))console.warn('Save import rejected:',error)
    }
  }
  function grantShaulaFull(source){
    const granted={
      ...source,
      collection:{...(isRecord(source.collection)?source.collection:{})},
      progression:{...(isRecord(source.progression)?source.progression:{})},
      unlockedWeapons:Array.isArray(source.unlockedWeapons)?[...source.unlockedWeapons]:[],
      weaponRefinements:{...(isRecord(source.weaponRefinements)?source.weaponRefinements:{})},
      equippedWeapons:{...(isRecord(source.equippedWeapons)?source.equippedWeapons:{})},
      redeemedGiftcodes:Array.isArray(source.redeemedGiftcodes)?[...source.redeemedGiftcodes]:[],
      pvpRating:Number.isFinite(source.pvpRating)?source.pvpRating:defaults.pvpRating
    };
    const shaulaCharacters=characters.filter(character=>character.name==='Shaula'||character.name==='Shaula Scorpion');
    if(!shaulaCharacters.length)throw new Error('Shaula characters are missing from the roster.');
    for(const character of characters){
      const current=granted.progression[character.id]||{};
      granted.collection[character.id]=Math.max(13,Number.isFinite(granted.collection[character.id])?granted.collection[character.id]:0);
      granted.progression[character.id]={...current,level:100,upgradeLevel:economy.characterUpgrade.maxLevel,awakening:6}
    }
    for(const character of shaulaCharacters){
      const signature=weapons.find(weapon=>weapon.signature&&weapon.characterId===character.id);
      if(!signature)throw new Error(`Missing signature weapon for ${character.name}.`);
      if(!granted.unlockedWeapons.includes(signature.id))granted.unlockedWeapons.push(signature.id);
      granted.weaponRefinements[signature.id]=5;
      granted.equippedWeapons[character.id]=signature.id
    }
    if(!granted.redeemedGiftcodes.includes('SHAULAFULL'))granted.redeemedGiftcodes.push('SHAULAFULL');
    granted.integrityVersion=SAVE_VERSION;granted.integrity=checksumFor(granted);
    return granted
  }
  async function redeemShaulaFullCloud(){
    if(!cloudUser||!cloudSdk||cloudHydratedUid!==cloudUser.uid)throw new Error('Wait for your Cloud save to finish loading before redeeming this code.');
    const reference=cloudSdk.doc(cloudSdk.db,'users',cloudUser.uid);
    return cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
      const snapshot=await transaction.get(reference);
      if(!snapshot.exists())throw new Error('Cloud profile is not ready.');
      const profile=snapshot.data();
      if(profile.isBanned===true)throw new Error(profile.banReason||'Account suspended.');
      const base=profile.savedState&&hasValidIntegrity(profile.savedState)?profile.savedState:recoverCloudSave(profile);
      if(!base)throw new Error('Existing Cloud save cannot be safely recovered.');
      if((Array.isArray(base.redeemedGiftcodes)&&base.redeemedGiftcodes.includes('SHAULAFULL'))
        ||(Array.isArray(profile.usedCodes)&&profile.usedCodes.includes('SHAULAFULL')))return {already:true,payload:base};
      const payload=grantShaulaFull(base),fields=cloudProfileFields(payload,profile.username||cloudUsername.toLowerCase(),false,canManageCloudPlayers());
      fields.pvpRating=Number.isSafeInteger(profile.pvpRating)?Math.max(0,Math.min(100000,profile.pvpRating)):defaults.pvpRating;
      fields.pvpWins=Number.isSafeInteger(profile.pvpWins)?Math.max(0,profile.pvpWins):0;
      fields.pvpMatches=Number.isSafeInteger(profile.pvpMatches)?Math.max(fields.pvpWins,profile.pvpMatches):fields.pvpWins;
      fields.pvpRecentMatchIds=Array.isArray(profile.pvpRecentMatchIds)?profile.pvpRecentMatchIds.filter(id=>typeof id==='string').slice(-100):[];
      fields.pvpOpponentHistory=sanitizeOpponentHistory(profile.pvpOpponentHistory);
      fields.lastPvpRoomCode=typeof profile.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(profile.lastPvpRoomCode)?profile.lastPvpRoomCode:'';
      fields.savedState.pvpRating=fields.pvpRating;
      fields.savedState.pvpOpponentHistory=fields.pvpOpponentHistory;
      fields.savedState.lastPvpRoomCode=fields.lastPvpRoomCode;
      fields.savedState.integrityVersion=SAVE_VERSION;
      fields.savedState.integrity=checksumFor(fields.savedState);
      fields.saveIntegrity=fields.savedState.integrity;
      transaction.update(reference,fields);
      return {already:false,payload:fields.savedState}
    })
  }
  async function redeemGiftcode(){
    const code=$('#giftcode-input').value.trim().toUpperCase(),status=$('#giftcode-status');
    if(!code){status.textContent='Enter a giftcode to redeem.';return}
    syncStateFromStorage();
    if(code!=='GITHUB'&&code!=='SHAULAFULL'){status.textContent='Giftcode not recognized.';return}
    if(state.redeemedGiftcodes.includes(code)){status.textContent=`${code} has already been redeemed on this save.`;return}
    if(code==='SHAULAFULL'){
      try{
        if(cloudUser){
          const result=await redeemShaulaFullCloud();
          applyCloudSave(result.payload,cloudUser.uid);
          if(!result.already)syncPvpLeaderboard().catch(error=>console.error('Could not refresh showcase after SHAULAFULL:',error));
          status.textContent=result.already?'SHAULAFULL has already been redeemed on this Cloud save.':'SHAULAFULL redeemed: all characters at A6 / Lv.100, plus Shaula Signature weapons at R5.';
          if(!result.already)showToast('SHAULAFULL redeemed: full roster, A6 / Lv.100, and Shaula Signature weapons at R5.')
        }else{
          const payload=grantShaulaFull(cloudPayload());
          localStorage.setItem(SAVE_KEY,JSON.stringify(payload));state=loadState();save();renderAll();
          status.textContent='SHAULAFULL redeemed: all characters at A6 / Lv.100, plus Shaula Signature weapons at R5.';
          showToast('SHAULAFULL redeemed: full roster, A6 / Lv.100, and Shaula Signature weapons at R5.')
        }
      }catch(error){
        status.textContent=`SHAULAFULL REDEMPTION FAILED · ${cloudErrorMessage(error)}`;
        console.error('SHAULAFULL redemption failed:',error)
      }
      return
    }
    state.redeemedGiftcodes.push(code);state.gems=Math.min(MAX_RESOURCE_VALUE,state.gems+3000);state.dust=Math.min(MAX_RESOURCE_VALUE,state.dust+1000);save();renderResources();
    status.textContent='GITHUB redeemed: +3,000 Gems and +1,000 Starlight Dust.';
    showToast('Migration reward claimed: +3,000 Gems and +1,000 Starlight Dust.')
  }
  function syncStateFromStorage(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return false;const latest=loadState();if(integrityViolation&&cloudUser){integrityViolation=false;showIntegrityWarning();return false}state=latest;if(integrityViolation){integrityViolation=false;save();showIntegrityWarning()}return true}catch(error){console.warn('Could not synchronize saved game state:',error);return false}}
  function showIntegrityWarning(){$('#integrity-warning').textContent='SYSTEM INTEGRITY VIOLATION: TAMPERED SAVE RESET';$('#integrity-warning').classList.remove('hidden')}
  function renderResources(){gemCount.textContent=state.gems.toLocaleString();dustCount.textContent=state.dust.toLocaleString();pityCount.textContent=`${state.pity}/${pityLimit}`;$('#error-pity-count').textContent=`${state.errorPity}/${ERROR_PITY_LIMIT}`;$('#secret-pity-fill').style.transform=`scaleX(${Math.min(1,state.pity/pityLimit)})`;$('#error-pity-fill').style.transform=`scaleX(${Math.min(1,state.errorPity/ERROR_PITY_LIMIT)})`;ownedCount.textContent=String(Object.values(state.collection).reduce((a,b)=>a+b,0)).padStart(2,'0');renderDailyClaim();renderFarmGemCap();if(!$('#rift-modal').classList.contains('hidden')){renderExpeditionSlots();renderRaidSquad();renderWorldBoss()}if(inspectingId)renderInspector()}
  function renderAll(){
    renderBanner();renderBannerRateDetails();renderResources();renderPvpRating();
    if(!$('#archive-modal').classList.contains('hidden'))renderArchive();
    if(!$('#rift-modal').classList.contains('hidden'))renderFarm();
    if(!$('#pvp-modal').classList.contains('hidden'))pvpRenderRoster();
    if(!$('#pvp-leaderboard-modal').classList.contains('hidden'))renderPvpLeaderboardSelf();
    if(!$('#admin-console-modal').classList.contains('hidden')&&adminAuthenticated)renderAdminConsole()
  }
  function utcDay(){return new Date().toISOString().slice(0,10)}
  function renderDailyClaim(){const button=$('#daily-claim'),claimed=state.dailyClaimDate===utcDay(),remaining=new Date();remaining.setUTCHours(24,0,0,0);const seconds=Math.max(0,Math.ceil((remaining.getTime()-Date.now())/1000)),hours=String(Math.floor(seconds/3600)).padStart(2,'0'),minutes=String(Math.floor(seconds%3600/60)).padStart(2,'0');button.disabled=claimed;button.classList.toggle('claimed',claimed);button.querySelector('b').textContent=claimed?'CLAIMED':'DAILY CLAIM';button.querySelector('small').textContent=claimed?`RESET IN ${hours}H ${minutes}M`:'READY TO CLAIM'}
  function weaponById(id){return weapons.find(weapon=>weapon.id===id)||null}
  function equippedWeapon(characterId,source=state){return weaponById(source.equippedWeapons&&source.equippedWeapons[characterId])}
  function signatureBonus(weapon,source=state){const rank=weapon?Math.max(1,Math.min(5,source.weaponRefinements&&source.weaponRefinements[weapon.id]||1)):1;return .35+(rank-1)*.0625}
  function characterStats(character,source=state){const progression=progressionFor(character.id,source),levelMultiplier=1+(progression.level-1)*.025,upgradeMultiplier=1+(progression.upgradeLevel-1)*economy.characterUpgrade.statBonusPerLevel,awakeningMultiplier=1+progression.awakening*.15,weapon=equippedWeapon(character.id,source),atk=Math.floor(character.baseStats.atk*levelMultiplier*upgradeMultiplier*awakeningMultiplier)+(weapon?weapon.atk:0),hp=Math.floor(character.baseStats.hp*levelMultiplier*upgradeMultiplier*awakeningMultiplier)+(weapon?weapon.hp:0),spd=Math.floor(character.baseStats.spd*levelMultiplier*upgradeMultiplier*awakeningMultiplier),def=Math.floor((character.baseStats.def||0)*levelMultiplier*upgradeMultiplier*awakeningMultiplier),signature=!!(weapon&&weapon.signature&&weapon.characterId===character.id),signaturePowerBonus=signature?signatureBonus(weapon,source):0;return {atk,hp,spd,def,power:Math.floor((atk+hp+spd+def)*(1+signaturePowerBonus)),awakening:progression.awakening,upgradeLevel:progression.upgradeLevel,weapon,signature,signaturePowerBonus}}
  function buildShowcaseTeam(source=state){return characters.filter(character=>source.collection&&source.collection[character.id]).sort((a,b)=>characterStats(b,source).power-characterStats(a,source).power).slice(0,5).map(character=>({id:character.id,name:character.name,rarity:character.rarity,level:progressionFor(character.id,source).upgradeLevel,image:character.image}))}
  function ownedCharacters(){return characters.filter(character=>state.collection[character.id])}
  function expeditionTeam(){return state.expeditionSlots.map(id=>characters.find(character=>character.id===id)).filter(Boolean)}
  function farmGemClaimsToday(){return state.farmGemClaimDate===utcDay()?state.farmGemClaims:0}
  function renderFarmGemCap(){const count=farmGemClaimsToday();$('#farm-gem-cap').textContent=`${count}/${economy.farm.dailyGemClaims}`;$('#farm-gem-cap').classList.toggle('cap-reached',count>=economy.farm.dailyGemClaims)}
  function applyFarmReward(gems,dust,firstClear=false){
    if(firstClear)return {gems,dust,capReached:false};
    if(state.farmGemClaimDate!==utcDay()){state.farmGemClaimDate=utcDay();state.farmGemClaims=0}
    if(state.farmGemClaims>=economy.farm.dailyGemClaims)return {gems:0,dust:Math.min(dust,economy.farm.postCapDust),capReached:true};
    state.farmGemClaims++;
    return {gems:Math.max(economy.farm.minGems,Math.min(economy.farm.maxGems,gems)),dust:Math.max(economy.farm.minDust,Math.min(economy.farm.maxDust,dust)),capReached:false}
  }
  function expeditionReward(team,cycles){if(!team.length||cycles<1)return {gems:0,dust:0};const power=team.reduce((total,character)=>total+characterStats(character).power,0),rawGems=Math.floor(Math.sqrt(power)*.15*cycles),rawDust=Math.floor((Math.sqrt(power)*.75+team.length*2)*cycles);if(farmGemClaimsToday()>=economy.farm.dailyGemClaims)return {gems:0,dust:economy.farm.postCapDust};return {gems:Math.max(economy.farm.minGems,Math.min(economy.farm.maxGems,rawGems)),dust:Math.max(economy.farm.minDust,Math.min(economy.farm.maxDust,rawDust))}}
  function updateStamina(now=Date.now()){if(state.stamina>=MAX_STAMINA){state.stamina=MAX_STAMINA;state.staminaUpdatedAt=now;return}const elapsed=Math.max(0,now-state.staminaUpdatedAt),recovered=Math.floor(elapsed/STAMINA_REGEN_MS);if(recovered){state.stamina=Math.min(MAX_STAMINA,state.stamina+recovered);state.staminaUpdatedAt+=recovered*STAMINA_REGEN_MS;if(state.stamina===MAX_STAMINA)state.staminaUpdatedAt=now;save()}}
  function autoSquad(){return ownedCharacters().sort((a,b)=>characterStats(b).power-characterStats(a).power).slice(0,4)}
  function unlockedStage(stageId){return stageId===1||state.clearedRaidStages.includes(stageId-1)}
  function renderExpeditionSlots(){const container=$('#expedition-slots'),teamIds=state.expeditionSlots,active=!!state.expeditionLastClaimAt;container.replaceChildren();ownedCharacters().forEach(character=>{const button=document.createElement('button'),portrait=document.createElement('img'),name=document.createElement('span'),rank=progressionFor(character.id).awakening,slot=teamIds.indexOf(character.id);button.type='button';button.className=`expedition-character${slot>=0?' selected':''}`;button.dataset.character=character.id;button.disabled=active;button.setAttribute('aria-pressed',String(slot>=0));button.setAttribute('aria-label',`${character.name}, ${character.rarity}${rank?`, Awakening ${rank}`:''}${slot>=0?`, slot ${slot+1}`:''}`);button.style.setProperty('--rarity-color',rarityColor(character.rarity));setCharacterImage(portrait,character);portrait.alt='';name.textContent=character.name;button.append(portrait);if(rank){const awakening=document.createElement('b');awakening.className='expedition-awakening';awakening.textContent=`A${rank}`;button.append(awakening)}if(slot>=0){const slotBadge=document.createElement('i');slotBadge.className='expedition-slot-number';slotBadge.textContent=String(slot+1);button.append(slotBadge)}button.append(name);container.append(button)});$('#expedition-deploy').textContent=active?'FORFEIT & CHANGE TEAM':'START EXPEDITION'}
  function renderRaidStages(){const container=$('#raid-stage-list');container.replaceChildren();riftStages.forEach(stage=>{const button=document.createElement('button'),cleared=state.clearedRaidStages.includes(stage.id),locked=!unlockedStage(stage.id);button.type='button';button.className='raid-stage'+(stage.id===selectedRaidStage?' active':'')+(cleared?' cleared':'');button.dataset.stage=String(stage.id);button.disabled=locked;button.innerHTML=`<span>STAGE ${stage.id}</span><b>${escapeHtml(stage.name)}</b><small>${cleared?'CLEARED · REPEAT':locked?'LOCKED':`${stage.recommendedPower.toLocaleString()} POWER`}</small>`;container.append(button)})}
  function renderRaidSquad(){const team=autoSquad(),power=team.reduce((total,character)=>total+characterStats(character).power,0),stage=riftStages.find(item=>item.id===selectedRaidStage);$('#raid-squad-power').textContent=power.toLocaleString();$('#raid-power-note').textContent=team.length?`${team.length} / 4 deployed`:'Summon a Waifu to deploy';$('#raid-stage-name').textContent=`Stage ${stage.id}: ${stage.name}`;$('#raid-recommended').textContent=stage.recommendedPower.toLocaleString();$('#raid-battle-squad').replaceChildren();team.forEach((character,index)=>{const unit=document.createElement('div'),image=document.createElement('img');unit.className='raid-unit';unit.style.setProperty('--unit-index',String(index));setCharacterImage(image,character);image.alt=character.name;unit.title=`${character.name} · ${characterStats(character).power.toLocaleString()} power`;unit.append(image);$('#raid-battle-squad').append(unit)});return {team,power,stage}}
  function updateExpeditionStatus(now=Date.now()){const team=expeditionTeam(),elapsed=state.expeditionLastClaimAt?Math.max(0,Math.min(EXPEDITION_MAX_MS,now-state.expeditionLastClaimAt)):0,cycles=Math.min(EXPEDITION_MAX_MS/EXPEDITION_CYCLE_MS,Math.floor(elapsed/EXPEDITION_CYCLE_MS)),left=cycles?0:Math.max(0,EXPEDITION_CYCLE_MS-elapsed),reward=expeditionReward(team,Math.max(1,cycles)),status=$('#expedition-status');if(!team.length){status.textContent='Assign at least one owned character to begin.';$('#expedition-estimate').textContent='';$('#expedition-claim').disabled=true;return}if(!state.expeditionLastClaimAt){status.textContent=`${team.length} character${team.length===1?'':'s'} assigned · deploy to start your first 30-second cycle.`;$('#expedition-estimate').textContent='';$('#expedition-claim').disabled=true;return}status.textContent=cycles>=EXPEDITION_MAX_MS/EXPEDITION_CYCLE_MS?'2-hour storage cap reached · progress paused until claim.':cycles?`${cycles} cycle${cycles===1?'':'s'} ready to claim · team locked until claim or forfeit.`:`Next reward cycle in ${Math.ceil(left/1000)}s`;$('#expedition-estimate').textContent=cycles?`Available: +${reward.gems.toLocaleString()} Gems · +${reward.dust.toLocaleString()} Dust`:`Per cycle: +${reward.gems.toLocaleString()} Gems · +${reward.dust.toLocaleString()} Dust`;$('#expedition-claim').disabled=cycles<1}
  function renderFarm(){updateStamina();renderFarmGemCap();renderExpeditionSlots();renderRaidStages();renderRaidSquad();renderWorldBoss();updateFarmTimers()}
  function updateFarmTimers(){const now=Date.now();renderDailyClaim();renderFarmGemCap();updateStamina(now);$('#raid-stamina').textContent=`${state.stamina} / ${MAX_STAMINA}`;$('#stamina-timer').textContent=state.stamina>=MAX_STAMINA?'READY':`+1 IN ${Math.ceil((STAMINA_REGEN_MS-(now-state.staminaUpdatedAt))/1000)}s`;renderStaminaRefill();updateExpeditionStatus(now);updateWorldBossStatus(now);const team=autoSquad(),power=team.reduce((total,character)=>total+characterStats(character).power,0),stage=riftStages.find(item=>item.id===selectedRaidStage),stageLocked=!unlockedStage(stage.id);$('#raid-squad-power').textContent=power.toLocaleString();$('#raid-power-note').textContent=team.length?`${team.length} / 4 deployed`:'Summon a Waifu to deploy';$('#raid-start').disabled=!!raidBattle||!team.length||state.stamina<RAID_STAMINA_COST||stageLocked;$('#raid-start').textContent=raidBattle?'BATTLE IN PROGRESS':`RAID · ${RAID_STAMINA_COST} STAMINA`;if(raidBattle)return;if(raidResultMessage){$('#raid-battle-status').textContent=raidResultMessage;return}if(!team.length)$('#raid-battle-status').textContent='Summon a Waifu before entering the Rift.';else if(stageLocked)$('#raid-battle-status').textContent='Clear the previous stage to unlock this encounter.';else if(power<stage.recommendedPower)$('#raid-battle-status').textContent='Power is below recommendation; victory is not guaranteed.';else $('#raid-battle-status').textContent='Squad ready. Deploy when you are prepared.'}
  function claimDaily(){syncStateFromStorage();if(state.dailyClaimDate===utcDay())return;state.dailyClaimDate=utcDay();state.gems+=economy.dailyClaim.gems;state.dust+=economy.dailyClaim.dust;save();renderResources();showToast(`Daily claim: +${economy.dailyClaim.gems.toLocaleString()} Gems and +${economy.dailyClaim.dust.toLocaleString()} Starlight Dust.`);playTone(720,.18,'triangle',.04,1120)}
  function renderStaminaRefill(){const today=utcDay(),count=state.staminaRefillDate===today?state.staminaRefillCount:0,cost=[50,100,200][Math.min(count,2)],button=$('#stamina-refill');button.textContent=`REFILL +50 · ${cost} GEMS`;button.disabled=state.stamina>=MAX_STAMINA||state.gems<cost;$('#stamina-refill-status').textContent=state.stamina>=MAX_STAMINA?'Stamina is already full.':`${count} refill${count===1?'':'s'} used today · costs rise to 100, then 200 Gems.`}
  function refillStamina(){syncStateFromStorage();updateStamina();const today=utcDay(),count=state.staminaRefillDate===today?state.staminaRefillCount:0,cost=[50,100,200][Math.min(count,2)];if(state.stamina>=MAX_STAMINA){showToast('Stamina is already full.');return}if(state.gems<cost){showToast(`Need ${cost} Gems to refill Stamina.`);return}state.gems-=cost;state.stamina=Math.min(MAX_STAMINA,state.stamina+50);state.staminaUpdatedAt=Date.now();state.staminaRefillDate=today;state.staminaRefillCount=count+1;save();renderResources();updateFarmTimers();showToast(`Stamina refilled by 50 for ${cost} Gems.`)}
  function floatReward(text,target='.expedition-panel'){const item=document.createElement('span');item.className='resource-float';item.textContent=text;$(target).append(item);window.setTimeout(()=>item.remove(),1500)}
  function toggleExpeditionCharacter(id){syncStateFromStorage();if(state.expeditionLastClaimAt){showToast('Claim your Expedition rewards or forfeit progress before changing the team.');renderExpeditionSlots();return}if(!state.collection[id])return;const slots=[...state.expeditionSlots],selectedIndex=slots.indexOf(id);if(selectedIndex>=0)slots[selectedIndex]='';else{const openSlot=slots.indexOf('');if(openSlot<0){showToast('Expeditions support up to three characters.');return}slots[openSlot]=id}state.expeditionSlots=slots;save();renderExpeditionSlots();updateExpeditionStatus()}
  function deployExpedition(){syncStateFromStorage();if(state.expeditionLastClaimAt){if(!window.confirm('Forfeit all unclaimed Expedition progress and unlock the team?'))return;state.expeditionLastClaimAt=0;save();renderExpeditionSlots();updateExpeditionStatus();showToast('Unclaimed Expedition progress forfeited. Edit your team, then start again.');return}const slots=[...state.expeditionSlots],selected=slots.filter(Boolean);if(!selected.length){showToast('Assign at least one owned Waifu first.');return}if(new Set(selected).size!==selected.length){showToast('Each Expedition slot needs a unique Waifu.');return}state.expeditionLastClaimAt=Date.now();save();renderExpeditionSlots();updateFarmTimers();showToast('Expedition deployed. Rewards arrive every 30 seconds.')}
  function claimExpedition(){if(expeditionClaimed)return;syncStateFromStorage();const now=Date.now(),elapsed=state.expeditionLastClaimAt?Math.max(0,Math.min(EXPEDITION_MAX_MS,now-state.expeditionLastClaimAt)):0,cycles=Math.min(EXPEDITION_MAX_MS/EXPEDITION_CYCLE_MS,Math.floor(elapsed/EXPEDITION_CYCLE_MS));if(!state.expeditionLastClaimAt||cycles<1)return;expeditionClaimed=true;const reward=expeditionReward(expeditionTeam(),cycles);if(!reward.gems&&!reward.dust){expeditionClaimed=false;return}state.expeditionLastClaimAt=now;const payout=applyFarmReward(reward.gems,reward.dust);state.gems+=payout.gems;state.dust+=payout.dust;save();expeditionClaimed=false;renderResources();updateFarmTimers();floatReward(`+${payout.gems} ✧  +${payout.dust} ✦`);showToast(`Expedition claimed: +${payout.gems} Gems and +${payout.dust} Dust.`);playTone(820,.22,'triangle',.045,1280)}
  function spawnRaidDamage(){const arena=$('#raid-arena'),number=document.createElement('span');number.className='raid-damage-number';number.textContent=`-${Math.max(120,Math.floor(raidBattle.damagePerSecond*.45)).toLocaleString()}`;number.style.left=`${50+Math.random()*27-13}%`;number.style.top=`${35+Math.random()*28}%`;$('#raid-damage-layer').append(number);window.setTimeout(()=>number.remove(),850);arena.classList.remove('skill-hit');void arena.offsetWidth;arena.classList.add('skill-hit')}
  function beginRaid(){syncStateFromStorage();updateStamina();if(state.raidLockUntil>Date.now()){showToast('A Rift Raid is already being resolved in another tab.');return}const {team,power,stage}=renderRaidSquad();if(raidBattle||!team.length||state.stamina<RAID_STAMINA_COST||!unlockedStage(stage.id)){updateFarmTimers();showToast(state.stamina<RAID_STAMINA_COST?'Not enough Stamina for a raid.':'The raid squad is not ready.');return}raidResultMessage='';state.stamina-=RAID_STAMINA_COST;state.staminaUpdatedAt=Date.now();state.raidLockUntil=Date.now()+14000;state.raidBattleToken=`${Date.now()}-${createPlayerId()}`;save();const attack=team.reduce((sum,character)=>sum+characterStats(character).atk,0),damagePerSecond=Math.max(90,attack*1.5),maxHp=stage.recommendedPower*3.5,duration=Math.max(3000,Math.min(13000,maxHp/damagePerSecond*1000)),won=power>=stage.recommendedPower;raidBattle={stage,power,team,startedAt:performance.now(),duration,damagePerSecond,maxHp,won,lastDamageAt:0,token:state.raidBattleToken};$('#raid-arena').classList.add('battle-active');$('#raid-arena').classList.remove('battle-victory','battle-defeat');$('#raid-damage-layer').replaceChildren();$('#raid-boss-hp-fill').style.transform='scaleX(1)';$('#raid-boss-hp-label').textContent='BOSS INTEGRITY';$('#raid-battle-status').textContent=`${stage.name} engaged · Auto-squad power ${power.toLocaleString()}.`;updateFarmTimers();playTone(90,.34,'sawtooth',.07,38)}
  function completeRaid(){const battle=raidBattle;if(!battle)return;raidBattle=null;syncStateFromStorage();if(state.raidBattleToken!==battle.token){raidResultMessage='Raid result already synchronized from another tab.';updateFarmTimers();return}const arena=$('#raid-arena');arena.classList.remove('battle-active');arena.classList.add(battle.won?'battle-victory':'battle-defeat');state.raidLockUntil=0;state.raidBattleToken='';if(!battle.won){raidResultMessage=`Defeat · The ${battle.stage.name} repelled the squad. Upgrade or awaken characters and retry.`;save();$('#raid-battle-status').textContent=raidResultMessage;$('#raid-boss-hp-label').textContent='BOSS SURVIVED';showToast('Raid failed. Your Stamina was spent; strengthen your squad and try again.');updateFarmTimers();return}const cleared=state.clearedRaidStages.includes(battle.stage.id),rewardScale=Math.max(.75,Math.min(2,battle.power/battle.stage.recommendedPower)),rawGems=Math.floor((cleared?battle.stage.repeatGems:battle.stage.firstGems)*rewardScale),rawDust=Math.floor((cleared?(battle.stage.repeatDust||economy.farm.minDust):battle.stage.dust)*rewardScale),payout=applyFarmReward(rawGems,rawDust,!cleared),gems=payout.gems,dust=payout.dust;state.gems+=gems;state.dust+=dust;if(!cleared)state.clearedRaidStages.push(battle.stage.id);save();renderResources();renderRaidStages();raidResultMessage=`VICTORY · +${gems.toLocaleString()} Gems · +${dust.toLocaleString()} Starlight Dust${cleared?'':' · FIRST CLEAR BONUS!'}${payout.capReached?' · DAILY FARM GEM CAP REACHED':''}`;$('#raid-battle-status').textContent=raidResultMessage;$('#raid-boss-hp-label').textContent='BOSS DEFEATED';$('#raid-boss-hp-fill').style.transform='scaleX(0)';showToast(`Raid victory: +${gems} Gems and +${dust} Starlight Dust${payout.capReached?' · daily farm cap reached':''}.`);floatReward(`RAID +${gems} ✧ +${dust} ✦`,'.raid-panel');playTone(440,.28,'triangle',.06,880);updateFarmTimers()}
  function updateRaidBattle(now){if(!raidBattle)return;const elapsed=Math.max(0,now-raidBattle.startedAt),progress=Math.min(1,elapsed/raidBattle.duration),remaining=raidBattle.won?1-progress:1-progress*.82;$('#raid-boss-hp-fill').style.transform=`scaleX(${remaining})`;if(elapsed-raidBattle.lastDamageAt>=520){raidBattle.lastDamageAt=elapsed;spawnRaidDamage()}if(progress>=1)completeRaid()}
  function formatCooldown(milliseconds){const seconds=Math.ceil(Math.max(0,milliseconds)/1000),hours=Math.floor(seconds/3600),minutes=String(Math.floor(seconds%3600/60)).padStart(2,'0'),remainder=String(seconds%60).padStart(2,'0');return `${hours}H ${minutes}M ${remainder}S`}
  function renderWorldBoss(){const boss=worldBossCharacters.find(character=>character.id===state.worldBossId)||worldBossCharacters[0],portrait=$('#world-boss-portrait'),squad=$('#world-boss-squad');setCharacterImage(portrait,boss);portrait.alt=boss.name;$('#world-boss-heading').textContent=boss.name;$('#world-boss-title').textContent=boss.title;$('#world-boss-stage').style.setProperty('--boss-color',rarityColor(boss.rarity));squad.replaceChildren();autoSquad().forEach((character,index)=>{const unit=document.createElement('div'),image=document.createElement('img');unit.className='world-boss-unit';unit.style.setProperty('--unit-index',String(index));unit.title=character.name;setCharacterImage(image,character);image.alt=character.name;unit.append(image);squad.append(unit)});const maxHp=worldBossBattle?worldBossBattle.maxHp:1000000+autoSquad().reduce((sum,character)=>sum+characterStats(character).power,0)*250;$('#world-boss-hp-fill').style.transform=worldBossBattle?'scaleX(1)':'scaleX(1)';$('#world-boss-hp-label').textContent=`${maxHp.toLocaleString()} HP · ANOMALY INTEGRITY`;$('#world-boss-stage').classList.toggle('battle-active',!!worldBossBattle)}
  function updateWorldBossStatus(now=Date.now()){
    if(state.worldBossRefreshAt&&now>=state.worldBossRefreshAt&&state.worldBossBattleUntil<=now){
      state.worldBossId=randomWorldBossId(state.worldBossId);
      state.worldBossRefreshAt=now+WORLD_BOSS_COOLDOWN_MS;
      if(state.worldBossCooldownUntil<=now)state.worldBossCooldownUntil=0;
      save();
      renderWorldBoss()
    }
    const remaining=Math.max(0,state.worldBossCooldownUntil-now),remoteBattle=state.worldBossBattleUntil>now&&!worldBossBattle,hasSquad=autoSquad().length>0,button=$('#world-boss-start');
    if(worldBossBattle){$('#world-boss-cooldown').textContent='BATTLE IN PROGRESS';$('#world-boss-status').textContent='Your squad is breaking the anomaly barrier.';button.textContent='BOSS BATTLE IN PROGRESS'}
    else if(remoteBattle){$('#world-boss-cooldown').textContent='SQUAD DEPLOYED IN ANOTHER TAB';$('#world-boss-status').textContent='This World Boss encounter is already being resolved.';button.textContent='BATTLE IN PROGRESS'}
    else if(remaining){$('#world-boss-cooldown').textContent=`NEXT ENCOUNTER IN ${formatCooldown(remaining)}`;$('#world-boss-status').textContent='The anomaly is regenerating. Your cooldown is shared across tabs.';button.textContent='ANOMALY COOLDOWN'}
    else if(!hasSquad){$('#world-boss-cooldown').textContent='BOSS READY';$('#world-boss-status').textContent='Summon a Waifu before deploying a World Boss squad.';button.textContent='SQUAD REQUIRED'}
    else{$('#world-boss-cooldown').textContent='BOSS READY';$('#world-boss-status').textContent='A corrupted signal awaits your squad.';button.textContent='FIGHT WORLD BOSS'}
    button.disabled=!!worldBossBattle||remoteBattle||remaining>0||!hasSquad
  }
  function spawnWorldBossDamage(){const number=document.createElement('span');number.className='world-boss-damage';number.textContent=`-${Math.max(1000,Math.floor(worldBossBattle.maxHp/worldBossBattle.duration*480))}`;number.style.left=`${45+Math.random()*32}%`;number.style.top=`${38+Math.random()*24}%`;$('#world-boss-damage-layer').append(number);window.setTimeout(()=>number.remove(),850)}
  function rollWorldBossWeapon(){const roll=Math.random()*100,rarity=roll<60?'R':roll<85?'SR':roll<97?'SSR':'SIGNATURE',pool=weapons.filter(weapon=>rarity==='SIGNATURE'?weapon.signature:!weapon.signature&&weapon.rarity===rarity);return pool[Math.floor(Math.random()*pool.length)]}
  function showWeaponDrop(weapon,duplicate){const panel=$('.weapon-drop-panel'),signature=!!weapon.signature;panel.style.setProperty('--weapon-rarity',rarityColor(weapon.rarity));$('#weapon-drop-rarity').textContent=signature?`SIGNATURE ${weapon.rarity} WEAPON`:`${weapon.rarity} WEAPON`;$('#weapon-drop-name').textContent=weapon.name;$('#weapon-drop-description').textContent=weapon.passive;$('#weapon-drop-extra').textContent=duplicate?'Duplicate added to Weapon Refinement materials.':signature?'A matching bearer unlocks its +35% R1 Signature Passive.':'Added to your Weapon Inventory.';openModal('weapon-drop-modal')}
  function completeWorldBoss(){const battle=worldBossBattle;if(!battle)return;worldBossBattle=null;syncStateFromStorage();if(state.worldBossBattleToken!==battle.token){renderWorldBoss();updateFarmTimers();return}const now=Date.now(),reward=applyFarmReward(20,60),gems=reward.gems,dust=reward.dust,weapon=rollWorldBossWeapon(),duplicate=state.unlockedWeapons.includes(weapon.id);state.gems+=gems;state.dust+=dust;if(duplicate)state.weaponDuplicates[weapon.id]=Math.min(99,(state.weaponDuplicates[weapon.id]||0)+1);else state.unlockedWeapons.push(weapon.id);state.worldBossCooldownUntil=now+WORLD_BOSS_COOLDOWN_MS;state.worldBossRefreshAt=state.worldBossCooldownUntil;state.worldBossId=randomWorldBossId(battle.characterId);state.worldBossBattleUntil=0;state.worldBossBattleToken='';save();renderResources();renderWorldBoss();updateFarmTimers();showToast(`World Boss defeated: +${gems.toLocaleString()} Gems · +${dust.toLocaleString()} Dust${reward.capReached?' · daily farm cap reached':''}.`);floatReward(`BOSS +${gems} ✧ +${dust} ✦`,'#world-boss-stage');showWeaponDrop(weapon,duplicate);playTone(620,.35,'triangle',.06,1320)}
  function startWorldBoss(){syncStateFromStorage();updateWorldBossStatus();if($('#world-boss-start').disabled)return;const team=autoSquad(),boss=worldBossCharacters.find(character=>character.id===state.worldBossId);if(!team.length||!boss)return;const power=team.reduce((sum,character)=>sum+characterStats(character).power,0),now=Date.now(),maxHp=1000000+power*250,duration=12000;state.worldBossBattleUntil=now+15000;state.worldBossBattleToken=`${now}-${createPlayerId()}`;save();worldBossBattle={characterId:boss.id,team,startedAt:performance.now(),duration,maxHp,lastHitAt:0,token:state.worldBossBattleToken};$('#world-boss-stage').classList.add('battle-active');$('#world-boss-hp-fill').style.transform='scaleX(1)';$('#world-boss-status').textContent=`${boss.name} engaged · Top ${team.length} squad deployed.`;updateWorldBossStatus(now);playTone(105,.35,'sawtooth',.06,42)}
  function updateWorldBossBattle(now){if(!worldBossBattle)return;const elapsed=Math.max(0,now-worldBossBattle.startedAt),progress=Math.min(1,elapsed/worldBossBattle.duration);$('#world-boss-hp-fill').style.transform=`scaleX(${1-progress})`;$('#world-boss-hp-label').textContent=`${Math.max(0,Math.floor(worldBossBattle.maxHp*(1-progress))).toLocaleString()} / ${worldBossBattle.maxHp.toLocaleString()} HP`;if(elapsed-worldBossBattle.lastHitAt>=450){worldBossBattle.lastHitAt=elapsed;spawnWorldBossDamage()}if(progress>=1)completeWorldBoss()}
  function currentBanner(){return banners.find(b=>b.id===state.bannerId)||banners[0]}
  function progressionFor(id,source=state){return source.progression&&source.progression[id]||{level:1,upgradeLevel:1,awakening:0,shards:0}}
  function ensureProgression(id){if(!state.progression[id])state.progression[id]={level:1,upgradeLevel:1,awakening:0,shards:0};if(!Number.isFinite(state.progression[id].upgradeLevel))state.progression[id].upgradeLevel=1;return state.progression[id]}
  function characterDisplayName(id){const character=characters.find(item=>item.id===id);if(!character)return '???';return character.rarity==='ERROR'&&!state.collection[id]?`ANOMALY ${String(Number(id.split('-')[1])).padStart(2,'0')}`:character.name}
  function renderBanner(){const banner=currentBanner(),area=$('.summon-area');area.style.setProperty('--banner-a',banner.colors[0]);area.style.setProperty('--banner-b',banner.colors[1]);area.classList.toggle('error-banner-active',banner.id==='corruption');area.classList.toggle('celestial-banner-active',banner.id==='celestial');$('#active-banner-label').textContent=banner.name;$('#banner-headline').textContent=banner.headline;$('#banner-tagline').textContent=banner.tagline;const names=banner.featured.map(characterDisplayName);$('#banner-featured').textContent=banner.id==='corruption'&&banner.featured.some(id=>!state.collection[id])?'Featured: '+names.filter((name,index)=>state.collection[banner.featured[index]]).concat(names.some((name,index)=>!state.collection[banner.featured[index]])?['[CLASSIFIED // ???]']:[]).join(' · '):'Featured: '+names.join(' · ');document.querySelectorAll('.banner-tab').forEach(button=>{const selected=button.dataset.banner===banner.id,definition=banners.find(b=>b.id===button.dataset.banner);button.classList.toggle('active',selected);button.setAttribute('aria-selected',String(selected));button.style.setProperty('--banner-a',definition.colors[0]);button.style.setProperty('--banner-b',definition.colors[1]);if(definition.id==='corruption'){button.querySelector('.banner-tab-copy small').textContent=definition.featured.map(characterDisplayName).join(' · ');button.querySelectorAll('.error-thumb').forEach((thumb,index)=>thumb.classList.toggle('is-redacted',!state.collection[definition.featured[index]]))}});const showcase=$('#banner-showcase');showcase.classList.remove('banner-change');showcase.replaceChildren();banner.featured.forEach((id,index)=>{const character=characters.find(c=>c.id===id),wrap=document.createElement('span'),image=document.createElement('img'),badge=document.createElement('b'),redacted=character.rarity==='ERROR'&&!state.collection[id];wrap.className='banner-portrait-wrap'+(redacted?' is-redacted':'');wrap.style.setProperty('--portrait-index',String(index));setCharacterImage(image,character);image.alt='';image.className='banner-portrait';decorateMotionPortrait(image,character,wrap);badge.className='redacted-badge';badge.textContent='[REDACTED]';wrap.append(image);if(redacted)wrap.append(badge);showcase.append(wrap)});void showcase.offsetWidth;showcase.classList.add('banner-change');renderSummonPricing()}
  function renderSummonPricing(){const banner=currentBanner(),cost=banner.cost,premium=cost>160;$('#cost-one').textContent=cost.toLocaleString();$('#cost-ten').textContent=(cost*10).toLocaleString();$('.summon-area').classList.toggle('anomaly-pricing',premium);document.querySelectorAll('.anomaly-cost-badge').forEach(badge=>badge.classList.toggle('hidden',!premium))}
  function renderBannerRateDetails(){const banner=currentBanner(),bannerRates=ratesForBanner();['R','SR','SSR','SECRET','ERROR'].forEach(rarity=>{const value=`${bannerRates[rarity]}%`,rate=$(`#rate-${rarity.toLowerCase()}`),liveRate=$(`#live-rate-${rarity.toLowerCase()}`);if(rate)rate.textContent=value;if(liveRate)liveRate.textContent=value});$('#rate-error-detail').textContent=banner.rarity==='ERROR'?`${byRarity.ERROR.length} anomalies`:'Unavailable on this banner';$('#rates-pity-note').textContent=`A SECRET character is guaranteed within ${pityLimit} summons (0.4% base rate). ERROR is exclusive to SYSTEM CORRUPTION and guaranteed within ${ERROR_PITY_LIMIT} pulls (0.08% base rate) on that banner. Ten summons guarantee at least one SR or higher.`;$('#banner-rate-details').textContent=banner.rarity==='ERROR'?`ERROR characters are exclusive to this banner. All ${byRarity.ERROR.length} anomalies have equal odds when an ERROR is pulled.`:'All 7 SECRET characters share the pool equally (1/7 each). ERROR characters are unavailable on this banner.'}
  function ratesForBanner(){if(currentBanner().rarity==='ERROR')return rates;return {...rates,R:rates.R+rates.ERROR,ERROR:0}}
  function chooseOne(forceSR){const anomalyBanner=currentBanner().rarity==='ERROR';if(anomalyBanner&&state.errorPity>=ERROR_PITY_LIMIT-1)return pickError();if(state.pity>=pityLimit-1)return pickSecret();const bannerRates=ratesForBanner(),roll=Math.random()*100;let rarity=roll<bannerRates.ERROR?'ERROR':roll<bannerRates.ERROR+bannerRates.SECRET?'SECRET':roll<bannerRates.ERROR+bannerRates.SECRET+bannerRates.SSR?'SSR':roll<bannerRates.ERROR+bannerRates.SECRET+bannerRates.SSR+bannerRates.SR?'SR':'R';if(forceSR&&rarity==='R')rarity='SR';return rarity==='ERROR'?pickError():rarity==='SECRET'?pickSecret():pick(byRarity[rarity])}
  function pickSecret(){return pick(byRarity.SECRET)}
  function pickError(){return pick(byRarity.ERROR)}
  function pick(list){return list[Math.floor(Math.random()*list.length)]}
  function applyPull(n){const result=[],forcedRarity=canManageCloudPlayers()?state.forceNextRarity:'';state.forceNextRarity='';for(let i=0;i<n;i++){const banner=currentBanner(),c=forcedRarity&&i===0?forcedRarity==='ERROR'?pickError():pickSecret():chooseOne(n===10&&i===9),owned=state.collection[c.id]||0,progress=ensureProgression(c.id);result.push(c);state.collection[c.id]=owned+1;state.dust=Math.min(MAX_RESOURCE_VALUE,state.dust+dustRewards[c.rarity]);if(owned>0)progress.shards=Math.min(100000,progress.shards+duplicateShards);state.pity=c.rarity==='SECRET'?0:state.pity+1;if(banner.rarity==='ERROR')state.errorPity=c.rarity==='ERROR'?0:state.errorPity+1}return result}
  function summon(n){if(busy)return;const cost=currentBanner().cost*n;if(state.gems<cost){showToast(`You need ${cost.toLocaleString()} gems to summon.`);playTone(180,.09,'sawtooth',.035);return}state.gems-=cost;currentPull=applyPull(n);save();renderResources();renderBanner();busy=true;playClick();startCutscene(currentPull)}
  function rarityColor(r){return ({R:'#3b82f6',SR:'#a855f7',SSR:'#eab308',SECRET:'#f45ad8',ERROR:'#ff003c'})[r]}
  function startCutscene(list){phase='cutscene';document.body.classList.add('cutscene-active');document.body.classList.remove('error-glitch','error-invert','cutscene-r','cutscene-sr','cutscene-ssr','cutscene-secret','cutscene-error');$('#cutscene-hud').classList.remove('hidden');$('#skip-cutscene').classList.remove('hidden');cutsceneStarted=performance.now();lastTrail=0;impactDone=false;climaxStarted=false;fakeoutDone=false;errorGlitchStarted=0;errorCanvasSnapshot=null;cutsceneStage=0;cutsceneHasSecret=list.some(c=>c.rarity==='SECRET');cutsceneHasError=list.some(c=>c.rarity==='ERROR');const rank={R:0,SR:1,SSR:2,SECRET:3,ERROR:4};cutsceneBest=list.reduce((best,c)=>rank[c.rarity]>rank[best]?c.rarity:best,'R');document.body.classList.add(`cutscene-${cutsceneBest.toLowerCase()}`);meteorColor=rarityColor(cutsceneBest==='SECRET'?'SSR':cutsceneBest);$('#error-glitch-overlay').classList.remove('active');setCutsceneCaption(0);playBuildUp()}
  function setCutsceneCaption(stage){const labels=[
    ['PHASE 01 / RIFT IGNITION','THE VEIL IS THINNING'],
    ['PHASE 02 / METEOR DESCENT',cutsceneHasError?'ANOMALY DETECTED IN THE VOID':cutsceneHasSecret?'A RARE LIGHT IN THE VOID':'YOUR WISH CROSSES THE STARS'],
    ['PHASE 03 / REALITY BREAK','THE STARS ANSWER'],
    ['PHASE 04 / FATE REVEALED','YOUR WISHES HAVE ANSWERED']
  ][stage];$('#cutscene-stage').textContent=labels[0];$('#cutscene-caption').textContent=labels[1]}
  function setStage(stage){if(stage===cutsceneStage)return;cutsceneStage=stage;setCutsceneCaption(stage)}
  function finishCutscene(){phase='cards';document.body.classList.remove('cutscene-active','error-glitch','error-invert','cutscene-r','cutscene-sr','cutscene-ssr','cutscene-secret','cutscene-error');$('#cutscene-hud').classList.add('hidden');$('#error-glitch-overlay').classList.remove('active');$('#skip-cutscene').classList.add('hidden');showCards(currentPull)}
  function skipSequence(){if(!busy)return;if(phase==='cutscene'){finishCutscene();if(cutsceneHasError||cutsceneHasSecret){const stage=$('#reveal-stage');stage.classList.remove('rare-hint-error','rare-hint-secret');void stage.offsetWidth;stage.classList.add(cutsceneHasError?'rare-hint-error':'rare-hint-secret');window.setTimeout(()=>stage.classList.remove('rare-hint-error','rare-hint-secret'),1250)}return}if(phase==='spotlight'){closeSecret();revealAll();return}if(phase==='cards')revealAll()}
  function showCards(list){const stage=$('#reveal-stage'),grid=$('#result-cards');grid.innerHTML='';grid.classList.toggle('single-card',list.length===1);stage.classList.remove('hidden');document.body.classList.remove('reveal-active');phase='cards';$('#skip-cutscene').classList.remove('hidden');$('#skip-cutscene').innerHTML='SKIP REVEAL <span>»</span>';$('#reveal-hint').textContent='CHOOSE A CARD TO REVEAL';$('#reveal-all').classList.remove('hidden');$('#continue').classList.add('hidden');
    list.forEach((c,i)=>{const card=document.createElement('article');card.className='result-card';card.dataset.rarity=c.rarity;card.dataset.index=String(i);card.style.setProperty('--rarity',rarityColor(c.rarity));card.style.setProperty('--float-delay',`${-i*.31}s`);card.style.animationDelay=`${i*.035}s`;card.setAttribute('role','button');card.setAttribute('tabindex','0');card.setAttribute('aria-label',`Reveal card ${i+1}`);const rank=progressionFor(c.id).awakening,badge=rank?`<span class="awakening-badge">★ A${rank}</span>`:'';card.innerHTML=`<div class="card-inner"><div class="card-face card-front"><span class="card-rarity">${c.rarity}</span><span class="card-seal">✳</span></div><div class="card-face card-back"><img src="${c.image}" alt="${escapeHtml(c.name)}"><span class="card-rarity">${c.rarity}</span>${badge}<div class="card-name">${escapeHtml(c.name)}<span class="card-title">${escapeHtml(c.title)}</span></div></div></div>`;setCharacterImage(card.querySelector('.card-back img'),c);card.addEventListener('click',()=>flipCard(card,c));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flipCard(card,c)}});card.addEventListener('pointermove',e=>tiltCard(card,e));card.addEventListener('pointerleave',()=>{if(!card.classList.contains('flipped'))card.style.transform=''});grid.append(card)});
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
  function tiltCard(card,e){if(card.classList.contains('flipped'))return;const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.transform=`rotateY(${x*11}deg) rotateX(${-y*9}deg)`;card.style.setProperty('--glare-x',`${(x+.5)*100}%`)}
  function flipCard(card,c){if(card.classList.contains('flipped'))return;card.classList.add('flipped');card.style.transform='';playCardFlip(c.rarity);if(c.rarity==='SECRET'||c.rarity==='ERROR'){phase='spotlight';screenShake(c.rarity==='ERROR'?12:8);if(c.rarity==='ERROR'){playRareFanfare('ERROR');spawnBurst(innerWidth*.5,innerHeight*.47,'#ff003c',90,1);spawnBurst(innerWidth*.5,innerHeight*.47,'#00f0ff',70,1)}else{playRareFanfare('SECRET');spawnBurst(innerWidth*.5,innerHeight*.47,'#fa79e6',145)}window.clearTimeout(secretRevealTimer);secretRevealTimer=window.setTimeout(()=>{secretRevealTimer=0;showSecret(c)},c.rarity==='ERROR'?650:450)}checkRevealed()}
  function checkRevealed(){const cards=[...$('#result-cards').children];if(cards.length&&cards.every(x=>x.classList.contains('flipped'))){$('#reveal-hint').textContent='YOUR COLLECTION GROWS STRONGER';$('#reveal-all').classList.add('hidden');$('#continue').classList.remove('hidden')}}
  function revealAll(){if(phase!=='cards')return;window.clearTimeout(revealTimer);const run=++revealRun;function revealNext(){if(run!==revealRun||phase!=='cards')return;const cards=[...$('#result-cards').children],index=cards.findIndex(card=>!card.classList.contains('flipped'));if(index<0){checkRevealed();return}const character=currentPull[index];flipCard(cards[index],character);if(character.rarity==='SECRET'||character.rarity==='ERROR')return;revealTimer=window.setTimeout(revealNext,120)}revealNext()}
  function showSecret(c){const isError=c.rarity==='ERROR',image=$('#secret-image');if(!image.parentElement.classList.contains('live2d-frame')){const frame=document.createElement('span');frame.className='live2d-frame';image.before(frame);frame.append(image)}setCharacterImage(image,c);image.alt=c.name;decorateMotionPortrait(image,c,image.parentElement);$('#secret-name').textContent=c.name;$('#secret-name').dataset.glitch=isError?c.name:' ';$('#secret-title').textContent=c.title;$('#secret-overlay').setAttribute('aria-label',`${c.rarity} character showcase`);$('#secret-overlay').classList.toggle('error-showcase',isError);$('#secret-overlay').classList.toggle('secret-showcase',!isError);$('.secret-kicker').textContent=isError?'SYSTEM OVERRIDE // FATAL ERROR 0x004F':'✦  A STAR HAS CHOSEN YOU  ✦';$('.secret-info>span').textContent=isError?'ERROR TIER · SYSTEM ANOMALY':'SECRET · CELESTIAL ARCHIVE';$('#secret-close').innerHTML='CONTINUE <span>↗</span>';$('#secret-overlay').classList.remove('hidden');$('#skip-cutscene').classList.remove('hidden');$('#skip-cutscene').innerHTML=isError?'SKIP ERROR SHOWCASE <span>»</span>':'SKIP SHOWCASE <span>»</span>';phase='spotlight'}
  function closeSecret(){window.clearTimeout(secretRevealTimer);secretRevealTimer=0;$('#secret-overlay').classList.add('hidden');$('#secret-overlay').classList.remove('error-showcase','secret-showcase');checkRevealed();if(phase==='spotlight')phase='cards'}
  function finishReveal(){closeSecret();$('#skip-cutscene').classList.add('hidden');$('#reveal-stage').classList.add('hidden');$('#cutscene-hud').classList.add('hidden');document.body.classList.remove('cutscene-active','reveal-active','error-glitch');$('#secret-overlay').classList.remove('error-showcase');phase='idle';busy=false}
  function openModal(id){$(`#${id}`).classList.remove('hidden')}
  function closeModal(id){$(`#${id}`).classList.add('hidden');if(id==='inspector-modal')inspectingId=null;if(id==='admin-login-modal'){clearAdminPassphrase();document.body.classList.remove('security-admin-login')}}
  const ADMIN_HASH='c29701fb2efb96071fdcc06b510fb50317c892c05952b5d498df67f5a742b252';
  function populateAdminOptions(){const characterSelect=$('#admin-character-select'),weaponSelect=$('#admin-weapon-select');if(!characterSelect.options.length)characters.forEach(character=>{const option=document.createElement('option');option.value=character.id;option.textContent=`${character.name} · ${character.rarity}`;characterSelect.append(option)});if(!weaponSelect.options.length)weapons.filter(weapon=>weapon.signature).forEach(weapon=>{const option=document.createElement('option');option.value=weapon.id;option.textContent=`${weapon.name} · ${weapon.rarity}`;weaponSelect.append(option)})}
  function renderAdminConsole(){if(!adminAuthenticated)return;populateAdminOptions();$('#admin-force-secret').classList.toggle('active',state.forceNextRarity==='SECRET');$('#admin-force-secret').setAttribute('aria-pressed',String(state.forceNextRarity==='SECRET'));$('#admin-force-error').classList.toggle('active',state.forceNextRarity==='ERROR');$('#admin-force-error').setAttribute('aria-pressed',String(state.forceNextRarity==='ERROR'));$('#admin-force-status').textContent=state.forceNextRarity?`${state.forceNextRarity} GUARANTEED ON NEXT SUMMON`:'NO FORCED RARITY';$('#admin-creator-badge').classList.toggle('active',state.creatorBadge);$('#admin-creator-badge').setAttribute('aria-pressed',String(state.creatorBadge));$('#admin-creator-badge').textContent=state.creatorBadge?'CREATOR BADGE · ENABLED':'CREATOR BADGE · DISABLED';renderCloudPlayerManager()}
  function openAdminConsole(){if(!adminAuthenticated||!canManageCloudPlayers())return;renderAdminConsole();openModal('admin-console-modal')}
  function openAdminLogin(){if(!canManageCloudPlayers()){showToast('Restricted: server-verified Creator/Admin account required.');return}if(adminAuthenticated){openAdminConsole();return}$('#admin-passphrase').value='';$('#admin-login-status').textContent='AUTHENTICATION REQUIRED';if(securityLocked)document.body.classList.add('security-admin-login');openModal('admin-login-modal');$('#admin-passphrase').focus()}
  function clearAdminPassphrase(){$('#admin-passphrase').value=''}
  async function authenticateAdmin(event){event.preventDefault();const input=$('#admin-passphrase'),status=$('#admin-login-status'),passphrase=input.value;status.textContent='VERIFYING CREDENTIAL';try{if(!cloudUser||!cloudSdk)throw new Error('Sign in to a Creator/Admin account first.');const token=await cloudSdk.getIdTokenResult(cloudUser,true);cloudAdminClaim=token.claims.admin===true;if(!canManageCloudPlayers()){input.value='';status.textContent='ACCESS DENIED · NO SERVER ADMIN CLAIM';return}if(!window.crypto||!window.crypto.subtle)throw new Error('Web Crypto is unavailable. Open the game through localhost or HTTPS.');const digest=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(passphrase)),hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');input.value='';if(hash!==ADMIN_HASH){status.textContent='ACCESS DENIED · INVALID CREDENTIAL';input.focus();return}adminAuthenticated=true;resumeAfterDevTools();closeModal('admin-login-modal');openAdminConsole()}catch(error){input.value='';status.textContent=`AUTHENTICATION ERROR · ${error.message}`;console.error('Admin authentication failed:',error)}}
  function commitAdminChange(change,message){if(!adminAuthenticated||!canManageCloudPlayers()){showToast('Denied: server-verified Creator/Admin claim required.');return}syncStateFromStorage();change();save();renderResources();renderBanner();renderBannerRateDetails();if(inspectingId)renderInspector();if(!$('#archive-modal').classList.contains('hidden'))renderArchive();updateFarmTimers();renderAdminConsole();if(message)showToast(message)}
  function toggleAdminForceRarity(rarity){if(!adminAuthenticated)return;commitAdminChange(()=>{state.forceNextRarity=state.forceNextRarity===rarity?'':rarity},`${rarity} force-next-pull ${state.forceNextRarity===rarity?'cleared':'armed'}.`)}
  function adminUnlockCharacter(){const id=$('#admin-character-select').value,character=characters.find(item=>item.id===id);if(!character)return;commitAdminChange(()=>{state.collection[id]=Math.max(1,state.collection[id]||0);ensureProgression(id)},`${character.name} unlocked.`)}
  function adminAwakenCharacter(){const id=$('#admin-character-select').value,character=characters.find(item=>item.id===id);if(!character)return;if(progressionFor(id).awakening>=6){showToast(`${character.name} is already at A6.`);return}commitAdminChange(()=>{state.collection[id]=Math.max(1,state.collection[id]||0);const progression=ensureProgression(id);progression.awakening=Math.min(6,progression.awakening+1)},`${character.name} awakened.`)}
  function adminGrantSignatureWeapon(){const weapon=weaponById($('#admin-weapon-select').value);if(!weapon||!weapon.signature)return;commitAdminChange(()=>{if(!state.unlockedWeapons.includes(weapon.id))state.unlockedWeapons.push(weapon.id)},`${weapon.name} granted.`)}
  function adminRefillAndReset(){commitAdminChange(()=>{state.stamina=MAX_STAMINA;state.staminaUpdatedAt=Date.now();state.worldBossCooldownUntil=0;state.worldBossRefreshAt=Date.now()+WORLD_BOSS_COOLDOWN_MS},'Stamina refilled; World Boss cooldown reset.')}
  function adminToggleCreatorBadge(){commitAdminChange(()=>{state.creatorBadge=!state.creatorBadge},`Creator badge ${state.creatorBadge?'disabled':'enabled'}.`)}
  function adminToggleLogoTrigger(){const now=Date.now();logoTapTimes=logoTapTimes.filter(time=>now-time<=2000);logoTapTimes.push(now);if(logoTapTimes.length>=7){logoTapTimes=[];openAdminLogin()}}
  function populateCloudManagerOptions(){
    const characterSelect=$('#cloud-character-select'),weaponSelect=$('#cloud-weapon-select');
    if(!characterSelect.options.length)characters.forEach(character=>{const option=document.createElement('option');option.value=character.id;option.textContent=`${character.name} · ${character.rarity}`;characterSelect.append(option)});
    if(!weaponSelect.options.length)weapons.forEach(weapon=>{const option=document.createElement('option');option.value=weapon.id;option.textContent=`${weapon.name} · ${weapon.rarity}`;weaponSelect.append(option)})
  }
  function canManageCloudPlayers(){return !!cloudUser&&(cloudUser.uid===CLOUD_CREATOR_UID||cloudAdminClaim)}
  function renderCloudPlayerManager(){
    populateCloudManagerOptions();
    const status=$('#cloud-manager-status'),refresh=$('#cloud-player-refresh');
    refresh.disabled=!canManageCloudPlayers();
    if(!cloudUser){status.textContent='SIGN IN TO AN ADMINISTRATOR ACCOUNT.';return}
    if(!canManageCloudPlayers()){status.textContent='CLOUD ADMIN CLAIM REQUIRED · SHA-256 LOGIN ALONE CANNOT AUTHORIZE CLOUD WRITES.';return}
    if(!cloudPlayers.length&&status.textContent.startsWith('CREATOR AUTHENTICATION'))status.textContent='PRESS REFRESH TO LOAD PLAYER DIRECTORY.'
  }
  function renderCloudPlayerList(){
    const container=$('#cloud-player-list');container.replaceChildren();
    cloudPlayers.forEach(player=>{
      const button=document.createElement('button');button.type='button';button.className=`cloud-player-row${cloudSelectedPlayer===player.uid?' selected':''}`;button.dataset.uid=player.uid;
      const identity=document.createElement('span'),username=document.createElement('b'),summary=document.createElement('small'),status=document.createElement('i');
      username.textContent=player.username;summary.textContent=`${player.gems.toLocaleString()} G · ${player.dust.toLocaleString()} D · ${player.highTierCount} SECRET/ERROR · ${player.pvpRating} RATING`;status.textContent=player.isBanned?'BANNED':'ACTIVE';status.className=player.isBanned?'banned':'active';
      identity.append(username,summary);button.append(identity,status);container.append(button)
    });
    const selected=cloudPlayers.find(player=>player.uid===cloudSelectedPlayer),editor=$('#cloud-player-editor');
    editor.classList.toggle('hidden',!selected);
    if(selected){$('#cloud-player-name').textContent=`${selected.username} · ${selected.uid}`;$('#cloud-player-summary').textContent=`${selected.gems.toLocaleString()} Gems · ${selected.dust.toLocaleString()} Dust · ${selected.highTierCount} high-tier copies · ${selected.isBanned?'BANNED':'ACTIVE'}`;$('#cloud-toggle-ban').textContent=selected.isBanned?'UNBAN PLAYER':'BAN PLAYER';$('#cloud-ban-reason').disabled=selected.isBanned}
  }
  function freshWipedCloudSave(){
    const wiped={
      gems:0,dust:0,pity:0,errorPity:0,bannerId:'celestial',collection:{},progression:{},dailyClaimDate:'',farmGemClaimDate:'',farmGemClaims:0,
      expeditionSlots:['','',''],expeditionLastClaimAt:0,stamina:0,staminaUpdatedAt:Date.now(),
      staminaRefillDate:'',staminaRefillCount:0,clearedRaidStages:[],raidLockUntil:0,raidBattleToken:'',
      playerId:`PID-${createPlayerId()}`,unlockedWeapons:[],weaponDuplicates:{},weaponRefinements:{},equippedWeapons:{},
      worldBossId:'',worldBossRefreshAt:0,worldBossCooldownUntil:0,worldBossBattleUntil:0,worldBossBattleToken:'',
      creatorBadge:false,forceNextRarity:'',pvpRating:0,pvpRewardDate:'',pvpRewardedWins:0,pvpRewardedMatches:0,pvpRewardedMatchIds:[],rankRewardsClaimed:[],redeemedGiftcodes:[]
    };
    wiped.integrityVersion=SAVE_VERSION;wiped.integrity=checksumFor(wiped);return wiped
  }
  function cloudManagerProfile(save,previous,resetPvp=false){
    const profile=cloudProfileFields(save,previous.username||'unknown',false,false);
    profile.isBanned=previous.isBanned===true;profile.banReason=previous.banReason||'';
    profile.pvpWins=resetPvp?0:Number.isSafeInteger(previous.pvpWins)?Math.max(0,previous.pvpWins):0;
    profile.pvpMatches=resetPvp?0:Number.isSafeInteger(previous.pvpMatches)?Math.max(profile.pvpWins,previous.pvpMatches):profile.pvpWins;
    profile.pvpRecentMatchIds=resetPvp?[]:Array.isArray(previous.pvpRecentMatchIds)?previous.pvpRecentMatchIds.filter(id=>typeof id==='string').slice(-100):[];
    profile.pvpOpponentHistory=resetPvp?{}:sanitizeOpponentHistory(previous.pvpOpponentHistory);
    profile.lastPvpRoomCode=resetPvp?'':(typeof previous.lastPvpRoomCode==='string'?previous.lastPvpRoomCode:'');
    return profile
  }
  async function refreshCloudPlayers(){
    const status=$('#cloud-manager-status');
    if(!cloudUser||!cloudSdk){status.textContent='SIGN IN TO AN ADMINISTRATOR ACCOUNT.';return}
    try{
      const token=await cloudSdk.getIdTokenResult(cloudUser,true);cloudAdminClaim=token.claims.admin===true;
      if(!canManageCloudPlayers()){status.textContent='DENIED · THIS ACCOUNT HAS NO SERVER-VERIFIED ADMIN CLAIM.';renderCloudPlayerManager();return}
      status.textContent='LOADING REGISTERED ACCOUNTS…';
      const directory=await cloudSdk.getDocs(cloudSdk.collection(cloudSdk.db,'users'));
      cloudPlayers=directory.docs.map(document=>{
        const data=document.data(),inventory=data.inventory&&typeof data.inventory==='object'?data.inventory:{};
        const highTierCount=Object.entries(inventory).reduce((sum,[id,count])=>sum+(/^secret-|^error-/.test(id)&&Number.isFinite(count)?count:0),0);
        return {uid:document.id,username:data.username||'unknown',gems:Number(data.gems)||0,dust:Number(data.dust)||0,highTierCount,pvpRating:Number(data.pvpRating)||0,isBanned:data.isBanned===true,banReason:data.banReason||''}
      }).sort((a,b)=>a.username.localeCompare(b.username));
      if(!cloudPlayers.some(player=>player.uid===cloudSelectedPlayer))cloudSelectedPlayer='';
      status.textContent=`${cloudPlayers.length} ACCOUNT${cloudPlayers.length===1?'':'S'} LOADED · CLOUD ADMIN ACCESS VERIFIED`;
      renderCloudPlayerList()
    }catch(error){status.textContent=`DIRECTORY ERROR · ${cloudErrorMessage(error)}`;console.error('Could not load cloud player directory:',error)}
  }
  async function manageCloudPlayer(action,details={}){
    if(!cloudSdk||!cloudUser||!canManageCloudPlayers()||!cloudSelectedPlayer){$('#cloud-manager-status').textContent='SELECT A PLAYER WITH CLOUD ADMIN ACCESS.';return}
    const status=$('#cloud-manager-status');status.textContent='APPLYING FIRESTORE ADMIN CHANGE…';
    try{
      const token=await cloudSdk.getIdTokenResult(cloudUser,true);
      cloudAdminClaim=token.claims.admin===true;
      if(!canManageCloudPlayers()){status.textContent='DENIED · THIS ACCOUNT HAS NO SERVER-VERIFIED ADMIN CLAIM.';renderCloudPlayerManager();return}
      const reference=cloudSdk.doc(cloudSdk.db,'users',cloudSelectedPlayer),snapshot=await cloudSdk.getDoc(reference);
      if(!snapshot.exists())throw new Error('Player account was not found.');
      const previous=snapshot.data();
      if(action==='ban'){
        const reason=typeof details.reason==='string'?details.reason.trim().slice(0,180):'Account suspended by an administrator.';
        await cloudSdk.updateDoc(reference,{isBanned:!details.unban,banReason:details.unban?'':reason,updatedAt:cloudSdk.serverTimestamp()})
      }else{
        let save;
        if(action==='wipe')save=freshWipedCloudSave();
        else{
          if(previous.savedState&&!hasValidIntegrity(previous.savedState))throw new Error('Player save failed integrity verification.');
          save=previous.savedState?JSON.parse(JSON.stringify(previous.savedState)):freshState();
          if(!Number.isSafeInteger(save.gems)||save.gems<0||save.gems>2000000000||!Number.isSafeInteger(save.dust)||save.dust<0||save.dust>2000000000)throw new Error('Player save contains invalid resource values.');
          if(!save.collection||typeof save.collection!=='object'||Array.isArray(save.collection)||!save.progression||typeof save.progression!=='object')throw new Error('Player save contains invalid roster data.');
          save.collection=save.collection||{};save.progression=save.progression||{};save.unlockedWeapons=Array.isArray(save.unlockedWeapons)?save.unlockedWeapons:[];save.weaponDuplicates=save.weaponDuplicates&&typeof save.weaponDuplicates==='object'?save.weaponDuplicates:{};save.weaponRefinements=save.weaponRefinements&&typeof save.weaponRefinements==='object'?save.weaponRefinements:{};save.equippedWeapons=save.equippedWeapons&&typeof save.equippedWeapons==='object'?save.equippedWeapons:{};
          if(action==='resources'){
            const gemsDelta=Number(details.gemsDelta),dustDelta=Number(details.dustDelta);
            if(!Number.isSafeInteger(gemsDelta)||!Number.isSafeInteger(dustDelta)||Math.abs(gemsDelta)>100000000||Math.abs(dustDelta)>100000000)throw new Error('Resource changes are invalid.');
            save.gems=Math.max(0,Math.min(2000000000,save.gems+gemsDelta));save.dust=Math.max(0,Math.min(2000000000,save.dust+dustDelta))
          }else if(action==='grant-character'){
            const character=characters.find(item=>item.id===details.characterId);
            if(!character)throw new Error('Character selection is invalid.');
            save.collection[character.id]=(save.collection[character.id]||0)+1;
            if(!save.progression[character.id])save.progression[character.id]={level:1,awakening:0,shards:0}
          }else if(action==='grant-weapon'){
            const weapon=weaponById(details.weaponId);
            if(!weapon)throw new Error('Weapon selection is invalid.');
            if(!save.unlockedWeapons.includes(weapon.id))save.unlockedWeapons.push(weapon.id);
            else save.weaponDuplicates[weapon.id]=Math.min(99,(save.weaponDuplicates[weapon.id]||0)+1)
          }else if(action==='reset-pity'){
            save.pity=0;save.errorPity=0
          }else throw new Error('Unknown player management action.');
          save.integrityVersion=SAVE_VERSION;save.integrity=checksumFor(save)
        }
        const updatedProfile=cloudManagerProfile(save,previous,action==='wipe');
        await cloudSdk.updateDoc(reference,updatedProfile);
        if(action==='wipe'){
          const leaderRef=cloudSdk.doc(cloudSdk.db,'pvpLeaderboard',cloudSelectedPlayer);
          await cloudSdk.setDoc(leaderRef,{username:updatedProfile.username,pvpRating:0,pvpWins:0,pvpMatches:0,showcaseTeam:[],updatedAt:cloudSdk.serverTimestamp()})
        }
      }
      status.textContent='PLAYER UPDATE COMMITTED.';
      await refreshCloudPlayers()
    }catch(error){status.textContent=`PLAYER UPDATE FAILED · ${cloudErrorMessage(error)}`;console.error(`Cloud player action ${action} failed:`,error)}
  }
  async function cloudEditResources(){
    const gemsDelta=Number($('#cloud-gems-delta').value),dustDelta=Number($('#cloud-dust-delta').value);
    if(!Number.isSafeInteger(gemsDelta)||!Number.isSafeInteger(dustDelta)){showToast('Enter whole-number resource adjustments.');return}
    await manageCloudPlayer('resources',{gemsDelta,dustDelta})
  }
  function cloudToggleBan(){
    const selected=cloudPlayers.find(player=>player.uid===cloudSelectedPlayer);if(!selected)return;
    const unban=selected.isBanned,reason=$('#cloud-ban-reason').value.trim();
    if(!unban&&!reason){showToast('Enter a ban reason first.');return}
    manageCloudPlayer('ban',{unban,reason})
  }
  function cloudWipeSelected(){
    if(!cloudSelectedPlayer||!window.confirm('Permanently wipe this player’s cloud save, roster, weapons, resources, and PvP progress?'))return;
    manageCloudPlayer('wipe')
  }
  function pvpSetStatus(message){$('#pvp-status').textContent=message}
  function pvpCharacter(id){return characters.find(character=>character.id===id)||null}
  function pvpWeapon(id){return weaponById(id)}
  function getPvpRank(rating){
    if(rating<1100)return {name:'Đồng',className:'rank-bronze'};
    if(rating<1300)return {name:'Bạc',className:'rank-silver'};
    if(rating<1600)return {name:'Vàng',className:'rank-gold'};
    if(rating<2000)return {name:'Kim Cương',className:'rank-diamond'};
    return {name:'Chiến Thần',className:'rank-champion'}
  }
  function renderPvpLeaderboardSelf(){
    const rating=Number.isFinite(state.pvpRating)?state.pvpRating:1000,rank=getPvpRank(rating);
    $('#pvp-leaderboard-self-name').textContent=cloudUsername||$('#account-username').textContent||'OFFLINE';
    const badge=$('#pvp-leaderboard-self-rank');badge.textContent=rank.name;badge.className=`leaderboard-rank ${rank.className}`;
    $('#pvp-leaderboard-self-rating').textContent=`${rating.toLocaleString()} RP`;
    $('#pvp-leaderboard-self-record').textContent=`${cloudPvpWins.toLocaleString()} / ${cloudPvpMatches.toLocaleString()}`;
    renderPvpRankRewards()
  }
  async function syncPvpLeaderboard(matchId='',won=false,options={}){
    if(!cloudSdk||!cloudUser||cloudHydratedUid!==cloudUser.uid)return null;
    if(matchId&&cloudSavePending)await cloudSaveNow();
    const userRef=cloudSdk.doc(cloudSdk.db,'users',cloudUser.uid),leaderRef=cloudSdk.doc(cloudSdk.db,'pvpLeaderboard',cloudUser.uid);
    const roomCode=typeof options.roomCode==='string'&&PVP_ROOM_CODE_RE.test(options.roomCode)?options.roomCode:'';
    const hintedOpponentUid=typeof options.opponentUid==='string'&&options.opponentUid!==cloudUser.uid?options.opponentUid:'';
    const result=await cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
      const profileSnapshot=await transaction.get(userRef);
      if(!profileSnapshot.exists())throw new Error('Your cloud profile is not ready for leaderboard sync.');
      let roomSnap=null,pairSnap=null,pairRef=null;
      if(matchId){
        if(!roomCode||!hintedOpponentUid)return {friendly:true,rewarded:false,ratingDelta:0,wins:0,matches:0,reason:'Thiếu xác thực phòng đấu — không tính RP.'};
        const roomRef=cloudSdk.doc(cloudSdk.db,'pvpRooms',roomCode);
        pairRef=cloudSdk.doc(cloudSdk.db,'pvpPairLimits',`${cloudUser.uid}_${hintedOpponentUid}`);
        [roomSnap,pairSnap]=await Promise.all([transaction.get(roomRef),transaction.get(pairRef)])
      }
      const profile=profileSnapshot.data();
      if(profile.isBanned===true)throw new Error(profile.banReason||'Account suspended.');
      const previousWins=Number.isSafeInteger(profile.pvpWins)?Math.max(0,profile.pvpWins):0;
      const previousMatches=Number.isSafeInteger(profile.pvpMatches)?Math.max(previousWins,profile.pvpMatches):previousWins;
      const previousRating=Number.isSafeInteger(profile.pvpRating)?Math.max(0,Math.min(100000,profile.pvpRating)):defaults.pvpRating;
      const recent=Array.isArray(profile.pvpRecentMatchIds)?profile.pvpRecentMatchIds.filter(id=>typeof id==='string').slice(-100):[];
      const now=Date.now();
      const baseHistory=sanitizeOpponentHistory(profile.pvpOpponentHistory,now);
      const baseSave=profile.savedState&&hasValidIntegrity(profile.savedState)?normalizeSaveObject(profile.savedState,canManageCloudPlayers()):recoverCloudSave(profile);
      if(!matchId){
        if(!baseSave)throw new Error('Cloud save is incomplete.');
        const showcaseTeam=buildShowcaseTeam(baseSave);
        transaction.update(userRef,{showcaseTeam,pvpOpponentHistory:baseHistory,updatedAt:cloudSdk.serverTimestamp()});
        transaction.set(leaderRef,{username:profile.username||cloudUsername.toLowerCase(),pvpRating:previousRating,pvpWins:previousWins,pvpMatches:previousMatches,showcaseTeam,updatedAt:cloudSdk.serverTimestamp()});
        return {wins:previousWins,matches:previousMatches,rating:previousRating,history:baseHistory,friendly:false,rewarded:false,ratingDelta:0}
      }
      if(recent.includes(roomCode)||recent.includes(matchId)){
        return {alreadyRecorded:true,wins:previousWins,matches:previousMatches,rating:previousRating,history:baseHistory,save:baseSave,friendly:false,rewarded:false,ratingDelta:0}
      }
      if(!roomSnap||!roomSnap.exists()){
        return {friendly:true,rewarded:false,ratingDelta:0,wins:previousWins,matches:previousMatches,rating:previousRating,history:baseHistory,reason:'Phòng đấu không được xác thực.'}
      }
      const room=roomSnap.data();
      const verifiedOpp=room.hostUid===cloudUser.uid?room.guestUid:room.guestUid===cloudUser.uid?room.hostUid:'';
      if(room.status!=='joined'||!verifiedOpp||verifiedOpp===cloudUser.uid||verifiedOpp!==hintedOpponentUid){
        return {friendly:true,rewarded:false,ratingDelta:0,wins:previousWins,matches:previousMatches,rating:previousRating,history:baseHistory,reason:'Trận đấu không hợp lệ để tính điểm.'}
      }
      const localPairCount=countRecentOpponentMatches(baseHistory,verifiedOpp,now);
      let serverPairCount=0,windowStartVal=null,windowExpired=true;
      if(pairSnap&&pairSnap.exists()){
        const pairData=pairSnap.data();
        const windowStartMs=pairData.windowStart&&typeof pairData.windowStart.toMillis==='function'?pairData.windowStart.toMillis():0;
        if(windowStartMs>0&&now-windowStartMs<PVP_OPPONENT_WINDOW_MS){
          windowExpired=false;
          windowStartVal=pairData.windowStart;
          serverPairCount=Number.isSafeInteger(pairData.count)?pairData.count:0
        }
      }
      if(serverPairCount>=PVP_MAX_RATED_PER_OPPONENT_24H||localPairCount>=PVP_MAX_RATED_PER_OPPONENT_24H){
        return {friendly:true,rewarded:false,ratingDelta:0,wins:previousWins,matches:previousMatches,rating:previousRating,history:baseHistory,opponentCount24h:Math.max(serverPairCount,localPairCount),reason:`Đã đủ ${PVP_MAX_RATED_PER_OPPONENT_24H}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận tính điểm với đối thủ này trong 24 giờ.`}
      }
      if(!baseSave)throw new Error('Existing Cloud save cannot be safely recovered.');
      const nextCount=windowExpired?1:serverPairCount+1;
      const nextPairPayload={lastRoomCode:roomCode,count:nextCount,updatedAt:cloudSdk.serverTimestamp()};
      if(!pairSnap.exists()){
        transaction.set(pairRef,{uid:cloudUser.uid,opponentUid:verifiedOpp,windowStart:cloudSdk.serverTimestamp(),...nextPairPayload})
      }else{
        transaction.update(pairRef,{windowStart:windowExpired?cloudSdk.serverTimestamp():windowStartVal,...nextPairPayload})
      }
      const today=utcDay();
      if(baseSave.pvpRewardDate!==today){baseSave.pvpRewardDate=today;baseSave.pvpRewardedWins=0;baseSave.pvpRewardedMatches=0;baseSave.pvpRewardedMatchIds=[]}
      const canReward=baseSave.pvpRewardedMatches<economy.pvp.dailyRewardMatches&&!baseSave.pvpRewardedMatchIds.includes(roomCode);
      let rewardGems=0,rewardDust=0,ratingDelta=0;
      if(canReward){
        const reward=won?economy.pvp.win:economy.pvp.loss;
        rewardGems=reward.gems;rewardDust=reward.dust;
        baseSave.pvpRewardedMatchIds=[...baseSave.pvpRewardedMatchIds,roomCode].slice(-50);
        baseSave.pvpRewardedMatches=Math.min(economy.pvp.dailyRewardMatches,baseSave.pvpRewardedMatches+1);
        if(won){baseSave.pvpRewardedWins=Math.min(economy.pvp.dailyRewardMatches,baseSave.pvpRewardedWins+1);ratingDelta=25}
        baseSave.gems=Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.gems)||0))+rewardGems);
        baseSave.dust=Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.dust)||0))+rewardDust)
      }else{
        baseSave.gems=Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.gems)||0)));
        baseSave.dust=Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.dust)||0)))
      }
      const nextHistory=mergeOpponentHistory(baseHistory,{[verifiedOpp]:[now]},now);
      const nextRating=Math.max(0,Math.min(100000,previousRating+ratingDelta));
      const nextWins=previousWins+(won?1:0);
      const nextMatches=previousMatches+1;
      const nextRecent=[...recent,roomCode].slice(-100);
      baseSave.pvpRating=nextRating;
      baseSave.pvpOpponentHistory=nextHistory;
      baseSave.lastPvpRoomCode=roomCode;
      baseSave.integrityVersion=SAVE_VERSION;
      baseSave.integrity=checksumFor(baseSave);
      const fields=cloudProfileFields(baseSave,profile.username||cloudUsername.toLowerCase(),false,canManageCloudPlayers());
      fields.pvpRating=nextRating;
      fields.pvpWins=nextWins;
      fields.pvpMatches=nextMatches;
      fields.pvpRecentMatchIds=nextRecent;
      fields.pvpOpponentHistory=nextHistory;
      fields.lastPvpRoomCode=roomCode;
      fields.savedState.pvpRating=nextRating;
      fields.savedState.pvpOpponentHistory=nextHistory;
      fields.savedState.lastPvpRoomCode=roomCode;
      fields.savedState.integrityVersion=SAVE_VERSION;
      fields.savedState.integrity=checksumFor(fields.savedState);
      fields.saveIntegrity=fields.savedState.integrity;
      transaction.update(userRef,fields);
      transaction.set(leaderRef,{username:fields.username,pvpRating:nextRating,pvpWins:nextWins,pvpMatches:nextMatches,showcaseTeam:fields.showcaseTeam,updatedAt:cloudSdk.serverTimestamp()});
      return {friendly:false,rewarded:canReward,ratingDelta,gems:rewardGems,dust:rewardDust,wins:nextWins,matches:nextMatches,rating:nextRating,history:nextHistory,lastRoomCode:roomCode,opponentCount24h:nextCount,save:fields.savedState}
    });
    if(!result)return null;
    cloudPvpWins=result.wins;cloudPvpMatches=result.matches;
    if(result.history)cloudOpponentHistory=result.history;
    if(result.lastRoomCode)cloudLastPvpRoomCode=result.lastRoomCode;
    if(result.save)applyCloudSave(result.save,cloudUser.uid);
    if(!$('#pvp-leaderboard-modal').classList.contains('hidden'))renderPvpLeaderboardSelf();
    return result
  }
  function leaderboardText(element,content,className=''){
    const node=document.createElement(element);node.textContent=content;if(className)node.className=className;return node
  }
  async function refreshPvpLeaderboard(){
    const status=$('#pvp-leaderboard-status'),button=$('#pvp-leaderboard-refresh'),list=$('#pvp-leaderboard-list');
    renderPvpLeaderboardSelf();list.replaceChildren();
    leaderboardProfiles=new Map();
    if(!cloudSdk||!cloudUser){status.textContent='Đăng nhập để xem bảng xếp hạng PvP.';return}
    button.disabled=true;status.classList.remove('error');status.textContent='ĐANG TẢI TOP 20…';
    try{
      const rankingQuery=cloudSdk.query(cloudSdk.collection(cloudSdk.db,'pvpLeaderboard'),cloudSdk.orderBy('pvpRating','desc'),cloudSdk.limit(20)),snapshot=await cloudSdk.getDocs(rankingQuery);
      if(snapshot.empty){list.append(leaderboardText('li','Chưa có dữ liệu xếp hạng. Hãy hoàn thành trận PvP đầu tiên.','leaderboard-empty'))}
      snapshot.docs.forEach((entry,index)=>{
        const player=entry.data(),rating=Number.isFinite(player.pvpRating)?Math.max(0,Math.floor(player.pvpRating)):1000,rank=getPvpRank(rating),wins=Number.isSafeInteger(player.pvpWins)?Math.max(0,player.pvpWins):0,matches=Number.isSafeInteger(player.pvpMatches)?Math.max(wins,player.pvpMatches):wins;
        leaderboardProfiles.set(entry.id,{username:player.username||'PLAYER',showcaseTeam:Array.isArray(player.showcaseTeam)?player.showcaseTeam:[]});
        const row=document.createElement('li');row.className=`leaderboard-row${cloudUser.uid===entry.id?' current-player':''}`;
        const medal=index===0?'🥇':index===1?'🥈':index===2?'🥉':`#${index+1}`;
        const nameButton=leaderboardText('button',player.username||'PLAYER','leaderboard-name leaderboard-player-open');nameButton.type='button';nameButton.dataset.playerUid=entry.id;nameButton.disabled=!Array.isArray(player.showcaseTeam)||!player.showcaseTeam.length;
        row.append(leaderboardText('span',medal,`leaderboard-place${index<3?` medal-${['gold','silver','bronze'][index]}`:''}`),nameButton,leaderboardText('span',`${wins.toLocaleString()} / ${matches.toLocaleString()}`,'leaderboard-record'));
        const rankBadge=leaderboardText('span',rank.name,`leaderboard-rank ${rank.className}`);row.append(rankBadge,leaderboardText('b',`${rating.toLocaleString()} RP`,'leaderboard-rating'));list.append(row)
      });
      status.textContent=`${snapshot.size} / 20 người chơi · Xếp hạng theo RP giảm dần.`
    }catch(error){status.classList.add('error');status.textContent=`KHÔNG TẢI ĐƯỢC BXH · ${cloudErrorMessage(error)}`;console.error('PvP leaderboard query failed:',error)}
    finally{button.disabled=false}
  }
  function openPvpLeaderboard(){document.querySelector('[data-leaderboard-view="ranking"]').click();renderPvpLeaderboardSelf();openModal('pvp-leaderboard-modal');refreshPvpLeaderboard()}
  function renderShowcaseTeam(uid){
    const player=leaderboardProfiles.get(uid);if(!player)return;
    const list=$('#showcase-team-list');list.replaceChildren();
    player.showcaseTeam.forEach(item=>{
      if(!item||typeof item.id!=='string')return;
      const character=pvpCharacter(item.id);if(!character)return;
      const card=document.createElement('article'),image=document.createElement('img'),name=document.createElement('b'),detail=document.createElement('small');
      card.className='showcase-team-card';card.style.setProperty('--rarity',rarityColor(character.rarity));
      setCharacterImage(image,character);image.alt=character.name;name.textContent=character.name;detail.textContent=`${character.rarity} · Lv.${Number.isFinite(item.level)?Math.max(1,Math.min(20,Math.floor(item.level))):1}`;
      card.append(image,name,detail);list.append(card)
    });
    $('#showcase-team-title').textContent=`${player.username.toUpperCase()} · SHOWCASE TEAM`;
    openModal('showcase-team-modal')
  }
  function pvpDayMatches(){return state.pvpRewardDate===utcDay()?state.pvpRewardedMatches:0}
  function renderPvpRating(){const matches=pvpDayMatches();$('#pvp-rating').textContent=state.pvpRating.toLocaleString();$('#pvp-reward-cap').textContent=`${Math.max(0,economy.pvp.dailyRewardMatches-matches)}/${economy.pvp.dailyRewardMatches} MATCH REWARDS LEFT`}
  function renderPvpRankRewards(){
    const container=$('#pvp-rank-reward-list');if(!container)return;
    container.replaceChildren();
    economy.rankRewards.forEach(reward=>{
      const claimed=state.rankRewardsClaimed.includes(reward.id),eligible=state.pvpRating>=reward.minRating,row=document.createElement('article'),copy=document.createElement('div'),button=document.createElement('button');
      row.className=`rank-reward-row${claimed?' claimed':''}${eligible&&!claimed?' eligible':''}`;
      const title=leaderboardText('b',`${reward.name} · ${reward.minRating.toLocaleString()} RP`);
      const detail=leaderboardText('small',`+${reward.gems.toLocaleString()} Gems · +${reward.dust.toLocaleString()} Dust`);
      copy.append(title,detail);button.type='button';button.className='pvp-action';button.dataset.rankReward=reward.id;button.disabled=claimed||!eligible;button.textContent=claimed?'CLAIMED':eligible?'CLAIM':'LOCKED';row.append(copy,button);container.append(row)
    })
  }
  async function claimPvpRankReward(rewardId){
    syncStateFromStorage();
    const reward=economy.rankRewards.find(item=>item.id===rewardId);
    if(!reward)return;
    if(state.rankRewardsClaimed.includes(reward.id)){showToast(`${reward.name} rank reward was already claimed.`);return}
    if(state.pvpRating<reward.minRating){showToast(`Reach ${reward.minRating.toLocaleString()} RP to claim ${reward.name}.`);return}
    if(cloudUser&&cloudSdk){
      try{
        await cloudSaveNow();
        let nextSave=null,alreadyClaimed=false;
        const userRef=cloudSdk.doc(cloudSdk.db,'users',cloudUser.uid),leaderRef=cloudSdk.doc(cloudSdk.db,'pvpLeaderboard',cloudUser.uid);
        await cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
          const snapshot=await transaction.get(userRef);if(!snapshot.exists())throw new Error('Cloud profile is missing.');
          const profile=snapshot.data();if(profile.isBanned===true)throw new Error(profile.banReason||'Account suspended.');
          const saved=profile.savedState;if(!hasValidIntegrity(saved))throw new Error('Cloud save integrity verification failed.');
          const claimed=Array.isArray(saved.rankRewardsClaimed)?saved.rankRewardsClaimed:[];
          if(claimed.includes(reward.id)){alreadyClaimed=true;nextSave=saved;return}
          const rating=Number.isFinite(profile.pvpRating)?profile.pvpRating:1000;
          if(rating<reward.minRating)throw new Error(`Reach ${reward.minRating.toLocaleString()} RP to claim this reward.`);
          nextSave=normalizeSaveObject({...saved,gems:Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.gems)||0))+reward.gems),dust:Math.min(MAX_RESOURCE_VALUE,Math.max(0,Math.floor(Number(profile.dust)||0))+reward.dust),pvpRating:rating,rankRewardsClaimed:[...new Set([...claimed,reward.id])]},canManageCloudPlayers());
          nextSave.integrityVersion=SAVE_VERSION;nextSave.integrity=checksumFor(nextSave);
          const fields=cloudProfileFields(nextSave,profile.username||cloudUsername.toLowerCase(),false,canManageCloudPlayers());
          fields.pvpRating=Math.max(0,Math.min(100000,Math.floor(rating)));
          fields.pvpWins=Number.isSafeInteger(profile.pvpWins)?Math.max(0,profile.pvpWins):0;
          fields.pvpMatches=Number.isSafeInteger(profile.pvpMatches)?Math.max(fields.pvpWins,profile.pvpMatches):fields.pvpWins;
          fields.pvpRecentMatchIds=Array.isArray(profile.pvpRecentMatchIds)?profile.pvpRecentMatchIds.filter(id=>typeof id==='string').slice(-100):[];
          fields.pvpOpponentHistory=sanitizeOpponentHistory(profile.pvpOpponentHistory);
          fields.lastPvpRoomCode=typeof profile.lastPvpRoomCode==='string'&&PVP_ROOM_CODE_RE.test(profile.lastPvpRoomCode)?profile.lastPvpRoomCode:'';
          fields.savedState.pvpRating=fields.pvpRating;
          fields.savedState.pvpOpponentHistory=fields.pvpOpponentHistory;
          fields.savedState.lastPvpRoomCode=fields.lastPvpRoomCode;
          fields.savedState.integrityVersion=SAVE_VERSION;
          fields.savedState.integrity=checksumFor(fields.savedState);
          fields.saveIntegrity=fields.savedState.integrity;
          nextSave=fields.savedState;
          transaction.update(userRef,fields);
          transaction.set(leaderRef,{username:fields.username,pvpRating:fields.pvpRating,pvpWins:fields.pvpWins,pvpMatches:fields.pvpMatches,showcaseTeam:fields.showcaseTeam,updatedAt:cloudSdk.serverTimestamp()})
        });
        if(alreadyClaimed){applyCloudSave(nextSave,cloudUser.uid);showToast(`${reward.name} rank reward was already claimed on another device.`);return}
        applyCloudSave(nextSave,cloudUser.uid)
      }catch(error){showToast(`Rank reward claim failed · ${cloudErrorMessage(error)}`);console.error('PvP rank reward claim failed:',error);return}
    }else{
      state.gems+=reward.gems;state.dust+=reward.dust;state.rankRewardsClaimed.push(reward.id);save();renderAll()
    }
    showToast(`${reward.name} reward claimed: +${reward.gems.toLocaleString()} Gems · +${reward.dust.toLocaleString()} Dust.`);playTone(760,.2,'triangle',.05,1180)
  }
  function pvpTeamDescriptors(ids){
    return ids.map(id=>{const character=pvpCharacter(id),progression=progressionFor(id),weapon=pvpWeapon(state.equippedWeapons[id]);return {id,level:progression.level,upgradeLevel:progression.upgradeLevel,awakening:progression.awakening,weaponId:weapon&&state.unlockedWeapons.includes(weapon.id)?weapon.id:'',weaponRefinement:weapon&&weapon.signature?Math.max(1,state.weaponRefinements[weapon.id]||1):1}})
  }
  function pvpNormalizeTeam(team){
    if(!Array.isArray(team)||team.length!==5)return null;
    const seen=new Set(),normalized=[];
    for(const descriptor of team){
      if(!descriptor||typeof descriptor.id!=='string'||seen.has(descriptor.id)||!pvpCharacter(descriptor.id))return null;
      seen.add(descriptor.id);
      normalized.push({id:descriptor.id,level:Number.isFinite(descriptor.level)?Math.max(1,Math.min(100,Math.floor(descriptor.level))):1,upgradeLevel:Number.isFinite(descriptor.upgradeLevel)?Math.max(1,Math.min(economy.characterUpgrade.maxLevel,Math.floor(descriptor.upgradeLevel))):1,awakening:Number.isFinite(descriptor.awakening)?Math.max(0,Math.min(6,Math.floor(descriptor.awakening))):0,weaponId:typeof descriptor.weaponId==='string'&&pvpWeapon(descriptor.weaponId)?descriptor.weaponId:'',weaponRefinement:Number.isFinite(descriptor.weaponRefinement)?Math.max(1,Math.min(5,Math.floor(descriptor.weaponRefinement))):1});
    }
    return normalized;
  }
  function pvpMakeUnit(descriptor,index){
    const character=pvpCharacter(descriptor.id),weapon=pvpWeapon(descriptor.weaponId),frontline=index<2,level=descriptor.level,upgradeLevel=descriptor.upgradeLevel||1,awakening=descriptor.awakening,signature=!!(weapon&&weapon.signature&&weapon.characterId===character.id),signatureRank=signature?Math.max(1,Math.min(5,descriptor.weaponRefinement||1)):1,signatureBonus=signature ? .35+(signatureRank-1)*.0625 : 0;
    const growth=(1+(level-1)*.025)*(1+(upgradeLevel-1)*economy.characterUpgrade.statBonusPerLevel)*(1+awakening*.15),atk=Math.floor(character.baseStats.atk*growth)+(weapon?weapon.atk:0),baseHp=Math.floor(character.baseStats.hp*growth)+(weapon?weapon.hp:0),hp=Math.floor(baseHp*(frontline?1.12:.94)),def=Math.floor((character.baseStats.def||0)*growth*(frontline?1.12:.94)),rarityFactor=character.rarity==='ERROR'?1.08:character.rarity==='SECRET'?1.03:1,attack=Math.floor(atk*(frontline?.82:1.02)*rarityFactor*(1+signatureBonus));
    return {id:character.id,name:character.name,image:character.image,rarity:character.rarity,element:pvpRules.elementMap[character.element]||'Glitch',awakening,upgradeLevel,role:frontline?'FRONT':'BACK',atk:Math.max(1,attack),def:Math.max(0,def),maxHp:Math.max(1,hp),hp:Math.max(1,hp),spd:Math.floor(character.baseStats.spd*growth),energy:0,shield:0,guarded:false,slowTurns:0,weaponId:weapon?weapon.id:'',weaponName:weapon?weapon.name:'',signature,signatureBonus,signatureRank,signaturePassive:signature?weapon.passive:''};
  }
  function pvpUpdateModeBanner(text='',isFriendly=false){
    const banner=$('#pvp-mode-banner');if(!banner)return;
    banner.textContent=text;
    banner.classList.toggle('hidden',!text);
    banner.classList.toggle('is-friendly',!!isFriendly)
  }
  async function pvpFetchPairCount24h(opponentUid){
    const now=Date.now();
    const localCount=Math.max(countRecentOpponentMatches(state.pvpOpponentHistory,opponentUid,now),countRecentOpponentMatches(cloudOpponentHistory,opponentUid,now));
    if(!cloudSdk||!cloudUser||!opponentUid)return localCount;
    try{
      const pairRef=cloudSdk.doc(cloudSdk.db,'pvpPairLimits',`${cloudUser.uid}_${opponentUid}`);
      const snap=await cloudSdk.getDoc(pairRef);
      if(!snap.exists())return localCount;
      const data=snap.data();
      const windowStartMs=data.windowStart&&typeof data.windowStart.toMillis==='function'?data.windowStart.toMillis():0;
      if(windowStartMs>0&&now-windowStartMs<PVP_OPPONENT_WINDOW_MS){
        const serverCount=Number.isSafeInteger(data.count)?data.count:0;
        return Math.max(localCount,serverCount)
      }
      return localCount
    }catch(error){
      console.warn('Could not read PvP opponent cap:',error);
      return localCount
    }
  }
  async function pvpRegisterRoom(){
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for(let attempt=0;attempt<4;attempt++){
      let suffix='';
      for(let i=0;i<5;i++)suffix+=alphabet[Math.floor(Math.random()*alphabet.length)];
      const code=`ASTRA-${suffix}`,roomRef=cloudSdk.doc(cloudSdk.db,'pvpRooms',code);
      try{
        await cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
          const snap=await transaction.get(roomRef);
          if(snap.exists())throw new Error('ROOM_COLLISION');
          transaction.set(roomRef,{
            hostUid:cloudUser.uid,
            hostUsername:cloudUsername.toLowerCase(),
            guestUid:'',
            guestUsername:'',
            status:'waiting',
            createdAt:cloudSdk.serverTimestamp(),
            updatedAt:cloudSdk.serverTimestamp()
          })
        });
        return code
      }catch(error){
        if(error&&error.message==='ROOM_COLLISION')continue;
        throw error
      }
    }
    throw new Error('Không thể khởi tạo mã phòng đấu. Vui lòng thử lại.')
  }
  async function pvpJoinVerifiedRoom(code){
    const roomRef=cloudSdk.doc(cloudSdk.db,'pvpRooms',code);
    return cloudSdk.runTransaction(cloudSdk.db,async transaction=>{
      const snap=await transaction.get(roomRef);
      if(!snap.exists())throw new Error('Phòng đấu không tồn tại hoặc đã đóng.');
      const room=snap.data();
      if(room.hostUid===cloudUser.uid)throw new Error('CHẶN TỰ ĐẤU: Không thể dùng cùng một tài khoản ở 2 tab để tự đấu với chính mình.');
      if(room.status!=='waiting')throw new Error('Phòng đấu này đã có người tham gia hoặc đã đóng.');
      const createdMs=room.createdAt&&typeof room.createdAt.toMillis==='function'?room.createdAt.toMillis():0;
      if(createdMs>0&&Date.now()-createdMs>30*60*1000)throw new Error('Phòng đấu đã hết hạn.');
      transaction.update(roomRef,{
        guestUid:cloudUser.uid,
        guestUsername:cloudUsername.toLowerCase(),
        status:'joined',
        updatedAt:cloudSdk.serverTimestamp()
      });
      return {hostUid:room.hostUid,hostUsername:room.hostUsername||'OPPONENT'}
    })
  }
  function pvpCleanupWaitingRoom(code){
    if(!code||!cloudSdk||!cloudUser||!cloudSdk.deleteDoc)return;
    const roomRef=cloudSdk.doc(cloudSdk.db,'pvpRooms',code);
    cloudSdk.deleteDoc(roomRef).catch(()=>{})
  }
  function pvpMakeMatch(teamA,teamB,practice=false,meta={}){
    const id=typeof meta.id==='string'&&meta.id?meta.id:`arena-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
    const roomCode=typeof meta.roomCode==='string'?meta.roomCode:'';
    const friendly=!!meta.friendly;
    const opponentUsername=typeof meta.opponentUsername==='string'?meta.opponentUsername.slice(0,24):'';
    const match={id,roomCode,friendly,phase:'ban',practice,teams:[{name:cloudUsername?cloudUsername.toUpperCase().slice(0,16):'HOST',units:teamA.map(pvpMakeUnit)},{name:practice?'PRACTICE BOT':(opponentUsername?opponentUsername.toUpperCase().slice(0,16):'GUEST'),units:teamB.map(pvpMakeUnit)}],bans:[null,null],turn:0,turnOwner:0,turnDeadline:Date.now()+PVP_BAN_MS,skillPoints:[3,3],logs:[],anomaly:'',reverseSpeed:false,winner:null,resultReason:''};
    match.turnOwner=pvpFastSide(match,false);
    return match
  }
  function pvpFastSide(match,reverse=false){
    const score=match.teams.map(team=>team.units.reduce((total,unit)=>total+unit.spd*(unit.slowTurns>0?.6:1),0)/Math.max(1,team.units.length));
    return reverse?(score[0]<=score[1]?0:1):(score[0]>=score[1]?0:1)
  }
  function pvpActiveUnits(match,side){return match.teams[side].units.filter(unit=>unit.hp>0&&unit.id!==match.bans[1-side])}
  function pvpRenderRoster(){
    const grid=$('#pvp-roster-grid');grid.replaceChildren();
    const owned=ownedCharacters();
    if(!owned.length){grid.innerHTML='<p class="pvp-empty-roster">No owned Waifus yet. Make a wish first.</p>';return}
    for(const character of owned){
      const selected=pvpArena.teamIds.includes(character.id),progression=progressionFor(character.id),weapon=equippedWeapon(character.id),button=document.createElement('button');
      button.type='button';button.className=`pvp-roster-card${selected?' selected':''}`;button.dataset.character=character.id;button.setAttribute('aria-pressed',String(selected));button.style.setProperty('--pvp-rarity',rarityColor(character.rarity));
      button.innerHTML=`<span class="pvp-roster-art"><img src="${escapeHtml(character.image)}" alt=""><i>${escapeHtml(pvpRules.icons[pvpRules.elementMap[character.element]||'Glitch'])}</i>${progression.awakening?`<b>A${progression.awakening}</b>`:''}</span><span class="pvp-roster-name">${escapeHtml(character.name)}</span><small>${escapeHtml(pvpRules.elementMap[character.element]||'Glitch')} · Lv.${progression.upgradeLevel} · ${weapon?escapeHtml(weapon.name):'NO WEAPON'}</small>`;
      setCharacterImage(button.querySelector('img'),character);grid.append(button)
    }
    const picked=pvpArena.teamIds.length;pvpSetStatus(picked===5?'Five Waifus ready. Create a room or start practice.':`Select ${5-picked} more owned Waifu${picked===4?'':'s'} to enter the Arena.`)
  }
  function pvpToggleRosterCharacter(id){
    if(pvpArena.match||pvpArena.peer){pvpSetStatus('Finish or leave the current battle before changing your squad.');return}
    const index=pvpArena.teamIds.indexOf(id);
    if(index>=0)pvpArena.teamIds.splice(index,1);
    else if(pvpArena.teamIds.length<5)pvpArena.teamIds.push(id);
    else{pvpSetStatus('Your squad is full. Remove a Waifu before selecting another.');return}
    pvpRenderRoster()
  }
  function pvpShowSection(section){
    for(const id of ['pvp-lobby','pvp-connection','pvp-ban-phase','pvp-battle'])$(`#${id}`).classList.toggle('hidden',id!==section)
  }
  function pvpOpenArena(){
    pvpArena.teamIds=pvpArena.teamIds.filter(id=>state.collection[id]);
    pvpRenderRoster();renderPvpRating();pvpShowSection('pvp-lobby');openModal('pvp-modal')
  }
  function pvpDestroyPeer(){
    if(pvpArena.role==='host'&&pvpArena.roomRegistered&&pvpArena.roomCode&&!pvpArena.match)pvpCleanupWaitingRoom(pvpArena.roomCode);
    pvpArena.role='';pvpArena.match=null;pvpArena.banSubmitted=false;pvpArena.botTurnScheduled=0;pvpArena.roomRegistered=false;pvpArena.opponentUid='';pvpArena.opponentUsername='';pvpArena.friendly=false;pvpArena.friendlyReason='';pvpArena.opponentMatches24h=0;pvpArena.resultHandledId='';pvpArena.resultMessage='';pvpArena.lastEmoteReceivedAt=0;
    pvpUpdateModeBanner('');
    window.clearInterval(pvpArena.timer);window.clearTimeout(pvpArena.botTimer);pvpArena.timer=0;pvpArena.botTimer=0;
    if(pvpArena.peer){const peer=pvpArena.peer;pvpArena.peer=null;pvpArena.connection=null;try{peer.destroy()}catch(error){console.warn('Could not close PvP PeerJS connection:',error)}}
  }
  function pvpCloseArena(){pvpDestroyPeer();window.clearTimeout(pvpArena.calloutTimer);window.clearTimeout(pvpArena.cutinTimer);pvpShowSection('pvp-lobby');$('#pvp-modal').classList.add('hidden')}
  function pvpRoomCode(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';for(let i=0;i<5;i++)code+=alphabet[Math.floor(Math.random()*alphabet.length)];return `ASTRA-${code}`}
  function pvpSetConnectionStatus(message){$('#pvp-connection-status').textContent=message}
  function pvpEnterConnection(code){$('#pvp-room-code').textContent=code;$('#pvp-connection').classList.remove('hidden');$('#pvp-lobby').classList.add('hidden');$('#pvp-ban-phase').classList.add('hidden');$('#pvp-battle').classList.add('hidden')}
  function pvpPeerError(error){const message=error&&error.type?error.type:String(error||'unknown error');pvpSetConnectionStatus(`Connection error · ${message}. Check the room code and try again.`);pvpSetStatus(`PeerJS error: ${message}.`);console.error('PvP PeerJS error:',error)}
  function pvpSend(message){if(!pvpArena.connection||!pvpArena.connection.open)return false;try{pvpArena.connection.send(message);return true}catch(error){console.error('Could not send PvP data:',error);pvpSetConnectionStatus('The data channel failed. Reconnect to the room.');return false}}
  async function pvpHandleConnectionData(message){
    if(!message||typeof message!=='object'||typeof message.type!=='string')return;
    if(message.type==='hello'&&pvpArena.role==='host'&&!pvpArena.match){
      const guestTeam=pvpNormalizeTeam(message.team);
      if(!guestTeam){pvpSend({type:'error',message:'Invalid squad. Select five unique owned characters.'});pvpSetConnectionStatus('Opponent sent an invalid squad.');return}
      const hostTeam=pvpNormalizeTeam(pvpTeamDescriptors(pvpArena.teamIds));
      if(!hostTeam){pvpSetConnectionStatus('Your squad is no longer valid. Reopen the Arena.');return}
      let guestUid='',guestUsername='GUEST',friendly=true,friendlyReason='Phòng đấu chưa được xác thực — chế độ giao hữu.';
      if(pvpArena.roomRegistered&&pvpArena.roomCode&&cloudSdk&&cloudUser){
        try{
          const roomSnap=await cloudSdk.getDoc(cloudSdk.doc(cloudSdk.db,'pvpRooms',pvpArena.roomCode));
          if(!roomSnap.exists())throw new Error('Phòng đấu chưa được đăng ký trên máy chủ.');
          const room=roomSnap.data();
          if(room.status!=='joined'||!room.guestUid||room.guestUid===cloudUser.uid){
            pvpSend({type:'error',message:'Đối thủ chưa xác thực phòng đấu hợp lệ.'});
            pvpSetConnectionStatus('Chặn ghép trận: đối thủ chưa xác thực phòng trên Firestore.');
            return
          }
          guestUid=room.guestUid;guestUsername=room.guestUsername||'GUEST';
          const count24h=await pvpFetchPairCount24h(guestUid);
          pvpArena.opponentUid=guestUid;pvpArena.opponentUsername=guestUsername;pvpArena.opponentMatches24h=count24h;
          const guestForcedFriendly=message.friendly===true;
          friendly=count24h>=PVP_MAX_RATED_PER_OPPONENT_24H||guestForcedFriendly;
          friendlyReason=friendly?`GIAO HỮU · Đã đủ ${PVP_MAX_RATED_PER_OPPONENT_24H}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận tính điểm với ${guestUsername.toUpperCase()} trong 24 giờ — không cộng/trừ RP & thưởng.`:'';
          pvpUpdateModeBanner(friendly?friendlyReason:`TRẬN TÍNH ĐIỂM · Đấu với ${guestUsername.toUpperCase()} (${count24h}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận trong 24h)`,friendly)
        }catch(error){
          pvpSetConnectionStatus(`Lỗi xác thực phòng đấu: ${cloudErrorMessage(error)}`);
          return
        }
      }
      if(pvpArena.match)return;
      pvpArena.friendly=friendly;pvpArena.friendlyReason=friendlyReason;
      pvpArena.match=pvpMakeMatch(hostTeam,guestTeam,false,{id:pvpArena.roomCode||`arena-${Date.now().toString(36)}`,roomCode:pvpArena.roomCode,friendly,opponentUsername:guestUsername});
      pvpArena.localSide=0;pvpArena.activeUnitId=pvpActiveUnits(pvpArena.match,0)[0]?.id||'';pvpArena.targetId=pvpActiveUnits(pvpArena.match,1)[0]?.id||'';
      pvpEnterMatch();pvpBroadcastStart();return
    }
    if(message.type==='start'&&pvpArena.role==='guest'&&!pvpArena.match){
      if(!pvpArena.roomRegistered||!pvpArena.opponentUid){pvpSetConnectionStatus('Không thể bắt đầu trận chưa xác thực phòng.');return}
      const match=pvpNormalizeSnapshot(message.match);if(!match)return;
      match.id=pvpArena.roomCode;match.roomCode=pvpArena.roomCode;match.practice=false;
      match.friendly=match.friendly||pvpArena.friendly;
      pvpArena.friendly=match.friendly;
      if(match.friendly&&!pvpArena.friendlyReason)pvpArena.friendlyReason=`GIAO HỮU · Trận đấu với ${pvpArena.opponentUsername.toUpperCase()} không tính RP & thưởng.`;
      pvpUpdateModeBanner(match.friendly?pvpArena.friendlyReason:`TRẬN TÍNH ĐIỂM · Đấu với ${pvpArena.opponentUsername.toUpperCase()} (${pvpArena.opponentMatches24h}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận trong 24h)`,match.friendly);
      pvpArena.match=match;pvpArena.localSide=1;pvpArena.activeUnitId=pvpActiveUnits(match,1)[0]?.id||'';pvpArena.targetId=pvpActiveUnits(match,0)[0]?.id||'';pvpEnterMatch();return
    }
    if(message.type==='ban'&&pvpArena.role==='host'&&pvpArena.match&&pvpArena.match.phase==='ban'){
      const id=typeof message.id==='string'?message.id:'';
      if(!pvpArena.match.teams[0].units.some(unit=>unit.id===id)||pvpArena.match.bans[1])return;
      pvpArena.match.bans[1]=id;pvpLog(`${pvpArena.match.teams[1].name} banned ${pvpCharacter(id).name}.`);pvpResolveBans();if(pvpArena.match.phase==='ban')pvpRenderBan();return
    }
    if(message.type==='action'&&pvpArena.role==='host'&&pvpArena.match&&pvpArena.match.phase==='battle'){
      if(typeof message.action!=='string'||typeof message.unitId!=='string'||typeof message.targetId!=='string')return;
      pvpApplyAction(1,message.action,message.unitId,message.targetId);return
    }
    if(message.type==='snapshot'&&pvpArena.role==='guest'){
      if(!pvpArena.match)return;
      const match=pvpNormalizeSnapshot(message.match);if(!match)return;
      if(match.id!==pvpArena.match.id)return;
      match.roomCode=pvpArena.match.roomCode;
      match.practice=false;
      match.friendly=pvpArena.match.friendly||match.friendly;
      const wasFinished=pvpArena.match.phase==='finished';
      if(wasFinished&&match.phase!=='finished')return;
      pvpArena.match=match;
      if(!wasFinished&&match.phase==='finished'){window.clearInterval(pvpArena.timer);pvpArena.timer=0;pvpPresentResult()}
      else if(match.phase==='ban')pvpRenderBan();
      else pvpRenderBattle();
      return
    }
    if(message.type==='emote'){
      const now=Date.now();
      if(now-pvpArena.lastEmoteReceivedAt<1000)return;
      pvpArena.lastEmoteReceivedAt=now;
      pvpDisplayEmote(1-pvpArena.localSide,Number(message.index));
      return
    }
    if(message.type==='error'&&typeof message.message==='string')pvpSetConnectionStatus(message.message.slice(0,220))
  }
  function pvpNormalizeSnapshot(source){
    if(!isRecord(source)||!Array.isArray(source.teams)||source.teams.length!==2||!Array.isArray(source.bans)||source.bans.length!==2||!Array.isArray(source.skillPoints)||source.skillPoints.length!==2)return null;
    if(!['ban','battle','finished'].includes(source.phase))return null;
    const teams=[];
    for(const team of source.teams){
      if(!isRecord(team)||!Array.isArray(team.units)||team.units.length!==5)return null;
      const units=[];
      for(const incoming of team.units){
        if(!isRecord(incoming)||typeof incoming.id!=='string'||!pvpCharacter(incoming.id)||!Number.isFinite(incoming.hp)||!Number.isFinite(incoming.maxHp)||!Number.isFinite(incoming.atk)||!Number.isFinite(incoming.spd))return null;
        const character=pvpCharacter(incoming.id);
        const safeWeapon=typeof incoming.weaponId==='string'?pvpWeapon(incoming.weaponId):null;
        const sig=!!(safeWeapon&&safeWeapon.signature&&safeWeapon.characterId===character.id);
        const sigRank=sig?Math.max(1,Math.min(5,Math.floor(Number(incoming.signatureRank)||1))):1;
        const baseUnit=pvpMakeUnit({id:character.id,level:1,upgradeLevel:Math.max(1,Math.min(economy.characterUpgrade.maxLevel,Math.floor(Number(incoming.upgradeLevel)||1))),awakening:Math.max(0,Math.min(6,Math.floor(Number(incoming.awakening)||0))),weaponId:safeWeapon?safeWeapon.id:'',weaponRefinement:sigRank},units.length);
        units.push({
          ...baseUnit,
          name:character.name,
          image:character.image,
          rarity:character.rarity,
          element:pvpRules.elementMap[character.element]||'Glitch',
          role:units.length<2?'FRONT':'BACK',
          hp:Math.max(0,Math.min(100000,Math.floor(incoming.hp))),
          maxHp:Math.max(1,Math.min(100000,Math.floor(incoming.maxHp))),
          atk:Math.max(1,Math.min(100000,Math.floor(incoming.atk))),
          def:Math.max(0,Math.min(100000,Number.isFinite(incoming.def)?Math.floor(incoming.def):baseUnit.def)),
          spd:Math.max(1,Math.min(10000,Math.floor(incoming.spd))),
          energy:Math.max(0,Math.min(100,Number(incoming.energy)||0)),
          shield:Math.max(0,Math.min(100000,Number(incoming.shield)||0)),
          guarded:incoming.guarded===true,
          slowTurns:Math.max(0,Math.min(3,Math.floor(Number(incoming.slowTurns)||0))),
          signature:sig,
          signatureRank:sigRank,
          signatureBonus:sig?.35+(sigRank-1)*.0625:0,
          signaturePassive:sig?safeWeapon.passive:''
        })
      }
      teams.push({name:String(team.name||'OPPONENT').slice(0,24),units})
    }
    return {
      id:typeof source.id==='string'?source.id.slice(0,64):'',
      roomCode:typeof source.roomCode==='string'&&PVP_ROOM_CODE_RE.test(source.roomCode)?source.roomCode:'',
      friendly:source.friendly===true,
      phase:source.phase,
      practice:false,
      teams,
      bans:source.bans.map(id=>typeof id==='string'&&pvpCharacter(id)?id:null),
      skillPoints:source.skillPoints.map(value=>Math.max(0,Math.min(5,Math.floor(Number(value)||0)))),
      turn:Math.max(0,Math.min(500,Math.floor(Number(source.turn)||0))),
      turnOwner:source.turnOwner===1?1:0,
      logs:Array.isArray(source.logs)?source.logs.slice(-12).map(entry=>String(entry).slice(0,180)):[],
      anomaly:typeof source.anomaly==='string'?source.anomaly.slice(0,80):'',
      reverseSpeed:source.reverseSpeed===true,
      turnDeadline:Number.isFinite(source.turnDeadline)?source.turnDeadline:Date.now(),
      winner:source.winner===0||source.winner===1?source.winner:null,
      resultReason:typeof source.resultReason==='string'?source.resultReason.slice(0,80):''
    }
  }
  function pvpBindConnection(connection){
    pvpArena.connection=connection;
    connection.on('open',()=>{if(pvpArena.role==='host'){pvpSetConnectionStatus('Opponent connected. Verifying room & squads...')}else{pvpSetConnectionStatus('Connected. Sending verified handshake...');pvpSend({type:'hello',team:pvpTeamDescriptors(pvpArena.teamIds),friendly:pvpArena.friendly})}});
    connection.on('data',pvpHandleConnectionData);
    connection.on('close',()=>{if(pvpArena.match&&pvpArena.match.phase!=='finished'){pvpSetConnectionStatus('Opponent disconnected. The match is no longer synchronized.');pvpLog('Opponent disconnected.')}})
  }
  async function pvpCreateRoom(){
    if(accountSuspended)return;
    if(!cloudUser||!cloudSdk){pvpSetStatus('Đăng nhập tài khoản để tạo phòng PvP.');return}
    if(pvpArena.teamIds.length!==5){pvpSetStatus('Select exactly five owned Waifus first.');return}
    if(typeof window.Peer!=='function'){pvpSetStatus('PeerJS failed to load. Check your connection and reload.');return}
    pvpDestroyPeer();pvpArena.role='host';pvpArena.teamIds=[...pvpArena.teamIds];pvpSetStatus('Đang đăng ký phòng đấu bảo mật trên Cloud...');
    let code;
    try{code=await pvpRegisterRoom()}
    catch(error){pvpArena.role='';pvpSetStatus(`Không thể tạo phòng đấu: ${cloudErrorMessage(error)}`);console.error('PvP room registration failed:',error);return}
    pvpArena.roomCode=code;pvpArena.roomRegistered=true;pvpEnterConnection(code);pvpSetConnectionStatus('Opening room signal...');
    try{
      pvpArena.peer=new window.Peer(code);
      pvpArena.peer.on('open',id=>{if(pvpArena.role!=='host')return;pvpEnterConnection(id);pvpSetConnectionStatus('Phòng đã sẵn sàng. Chia sẻ mã phòng cho đối thủ.')});
      pvpArena.peer.on('connection',connection=>{if(pvpArena.connection){connection.close();return}pvpBindConnection(connection)});
      pvpArena.peer.on('error',pvpPeerError);pvpArena.peer.on('disconnected',()=>pvpSetConnectionStatus('Signaling server disconnected. Reconnect to continue.'))
    }catch(error){pvpPeerError(error)}
  }
  async function pvpJoinRoom(){
    if(accountSuspended)return;
    if(!cloudUser||!cloudSdk){pvpSetStatus('Đăng nhập tài khoản để vào phòng PvP.');return}
    if(pvpArena.teamIds.length!==5){pvpSetStatus('Select exactly five owned Waifus first.');return}
    if(typeof window.Peer!=='function'){pvpSetStatus('PeerJS failed to load. Check your connection and reload.');return}
    const code=$('#pvp-room-input').value.trim().toUpperCase();
    if(!PVP_ROOM_CODE_RE.test(code)){pvpSetStatus('Enter a valid room code, for example ASTRA-ABCDE.');return}
    pvpDestroyPeer();pvpArena.role='guest';pvpArena.teamIds=[...pvpArena.teamIds];pvpSetStatus('Đang xác thực mã phòng với máy chủ...');
    let verified;
    try{verified=await pvpJoinVerifiedRoom(code)}
    catch(error){pvpArena.role='';pvpSetStatus(cloudErrorMessage(error));console.error('PvP room join failed:',error);return}
    const count24h=await pvpFetchPairCount24h(verified.hostUid);
    pvpArena.roomCode=code;pvpArena.roomRegistered=true;pvpArena.opponentUid=verified.hostUid;pvpArena.opponentUsername=verified.hostUsername;pvpArena.opponentMatches24h=count24h;
    pvpArena.friendly=count24h>=PVP_MAX_RATED_PER_OPPONENT_24H;
    pvpArena.friendlyReason=pvpArena.friendly?`GIAO HỮU · Đã đủ ${PVP_MAX_RATED_PER_OPPONENT_24H}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận tính điểm với ${verified.hostUsername.toUpperCase()} trong 24 giờ — không cộng/trừ RP & thưởng.`:'';
    pvpUpdateModeBanner(pvpArena.friendly?pvpArena.friendlyReason:`TRẬN TÍNH ĐIỂM · Đấu với ${verified.hostUsername.toUpperCase()} (${count24h}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận trong 24h)`,pvpArena.friendly);
    pvpEnterConnection(code);pvpSetConnectionStatus('Connecting to host...');
    try{
      pvpArena.peer=new window.Peer();
      pvpArena.peer.on('open',()=>{if(pvpArena.role!=='guest')return;const connection=pvpArena.peer.connect(code,{reliable:true});pvpBindConnection(connection)});
      pvpArena.peer.on('error',pvpPeerError);pvpArena.peer.on('disconnected',()=>pvpSetConnectionStatus('Signaling server disconnected. Reconnect to continue.'))
    }catch(error){pvpPeerError(error)}
  }
  function pvpBroadcastStart(){pvpSend({type:'start',match:pvpArena.match});pvpRenderBan();pvpStartClock()}
  function pvpBroadcastMatch(){if(pvpArena.role==='host')pvpSend({type:'snapshot',match:pvpArena.match})}
  function pvpStartMatchFromTeams(teamA,teamB,practice=false){
    pvpArena.match=pvpMakeMatch(teamA,teamB,practice);pvpArena.localSide=0;pvpArena.activeUnitId=pvpActiveUnits(pvpArena.match,0)[0]?.id||'';pvpArena.targetId=pvpActiveUnits(pvpArena.match,1)[0]?.id||'';pvpEnterMatch()
  }
  function pvpStartPractice(){
    if(pvpArena.teamIds.length!==5){pvpSetStatus('Select exactly five owned Waifus first.');return}
    pvpDestroyPeer();pvpArena.role='practice';pvpArena.roomCode='';pvpArena.banSubmitted=false;
    const team=pvpNormalizeTeam(pvpTeamDescriptors(pvpArena.teamIds));
    if(!team){pvpSetStatus('Your squad is invalid. Re-select your characters.');return}
    const botTeam=team.map(unit=>({...unit,level:Math.max(1,unit.level),awakening:unit.awakening})).reverse();
    pvpStartMatchFromTeams(team,botTeam,true)
  }
  function pvpEnterMatch(){
    if(!pvpArena.match)return;
    pvpArena.banSubmitted=false;pvpEnterConnection(pvpArena.roomCode||'');pvpShowSection(pvpArena.match.phase==='ban'?'pvp-ban-phase':'pvp-battle');pvpStartClock();pvpRenderBan()
  }
  function pvpStartClock(){window.clearInterval(pvpArena.timer);pvpArena.timer=window.setInterval(pvpTick,250);pvpTick()}
  function pvpTick(){
    if(securityLocked||accountSuspended)return;
    const match=pvpArena.match;if(!match)return;
    if(match.phase==='ban'){
      const remaining=Math.max(0,Math.ceil((match.turnDeadline-Date.now())/1000));$('#pvp-ban-clock').textContent=String(remaining);
      if(pvpArena.role!=='guest'&&remaining===0){pvpAutoBan();return}
      return
    }
    if(match.phase!=='battle')return;
    $('#pvp-turn-clock').textContent=String(Math.max(0,Math.ceil((match.turnDeadline-Date.now())/1000)));
    if(Date.now()>=match.turnDeadline){if(pvpArena.role==='guest')return;pvpApplyAction(match.turnOwner,'timeout',pvpActiveUnits(match,match.turnOwner)[0]?.id,pvpActiveUnits(match,1-match.turnOwner)[0]?.id);return}
    if(pvpArena.role==='practice'&&match.turnOwner===1&&pvpArena.botTurnScheduled!==match.turn){pvpArena.botTurnScheduled=match.turn;window.clearTimeout(pvpArena.botTimer);pvpArena.botTimer=window.setTimeout(pvpBotTakeTurn,650)}
  }
  function pvpLog(message){
    const match=pvpArena.match;if(!match)return;
    match.logs.push(String(message).slice(0,180));if(match.logs.length>12)match.logs.shift();
    const list=$('#pvp-battle-log');list.replaceChildren();match.logs.slice(-6).forEach(entry=>{const item=document.createElement('li');item.textContent=entry;list.append(item)})
  }
  function pvpRenderBan(){
    const match=pvpArena.match;if(!match||match.phase!=='ban')return;
    pvpShowSection('pvp-ban-phase');const enemySide=1-pvpArena.localSide,grid=$('#pvp-ban-grid');grid.replaceChildren();
    $('#pvp-ban-instruction').textContent=match.bans[pvpArena.localSide]?'Your ban is locked. Waiting for the opponent...':'Choose one opponent to ban. A random ban is assigned when time expires.';
    for(const unit of match.teams[enemySide].units){
      const button=document.createElement('button');button.type='button';button.className='pvp-ban-card';button.style.setProperty('--pvp-rarity',rarityColor(unit.rarity));button.disabled=!!match.bans[pvpArena.localSide]||pvpArena.banSubmitted;
      button.innerHTML=`<img src="${escapeHtml(unit.image)}" alt=""><b>${escapeHtml(unit.name)}</b><small>${escapeHtml(unit.element)} · A${unit.awakening}</small>${match.bans[1-pvpArena.localSide]===unit.id?'<em>BANNED</em>':''}`;
      const character=pvpCharacter(unit.id);if(character)setCharacterImage(button.querySelector('img'),character);
      button.addEventListener('click',()=>pvpSelectBan(unit.id));grid.append(button)
    }
    $('#pvp-ban-status').textContent=match.bans[1-pvpArena.localSide]?`${pvpCharacter(match.bans[1-pvpArena.localSide]).name} was banned by the opponent.`:'';
    pvpTick()
  }
  function pvpSelectBan(id){
    const match=pvpArena.match,side=pvpArena.localSide;if(!match||match.phase!=='ban'||match.bans[side]||pvpArena.banSubmitted)return;
    if(!match.teams[1-side].units.some(unit=>unit.id===id))return;
    if(pvpArena.role==='guest'){pvpArena.banSubmitted=true;pvpSend({type:'ban',id});pvpRenderBan();$('#pvp-ban-instruction').textContent='Ban submitted. Waiting for the host to confirm...';return}
    match.bans[side]=id;pvpLog(`${match.teams[side].name} banned ${pvpCharacter(id).name}.`);
    if(pvpArena.role==='practice'&&!match.bans[1]){const options=match.teams[0].units;match.bans[1]=options[Math.floor(Math.random()*options.length)].id;pvpLog(`PRACTICE BOT banned ${pvpCharacter(match.bans[1]).name}.`)}
    pvpResolveBans()
  }
  function pvpAutoBan(){
    const match=pvpArena.match;if(!match||match.phase!=='ban')return;
    for(let side=0;side<2;side++)if(!match.bans[side]){
      const options=match.teams[1-side].units;if(options.length)match.bans[side]=options[Math.floor(Math.random()*options.length)].id
    }
    pvpLog('Ban timer expired. Random bans have been assigned.');pvpResolveBans()
  }
  function pvpResolveBans(){
    const match=pvpArena.match;if(!match||match.bans.some(id=>!id))return;
    match.phase='battle';match.turn=1;match.turnOwner=pvpFastSide(match,match.reverseSpeed);match.turnDeadline=Date.now()+PVP_TURN_MS;match.skillPoints=[3,3];pvpArena.activeUnitId=pvpActiveUnits(match,pvpArena.localSide)[0]?.id||'';pvpArena.targetId=pvpActiveUnits(match,1-pvpArena.localSide)[0]?.id||'';pvpLog(`${match.teams[0].name} banned ${pvpCharacter(match.bans[0]).name}; ${match.teams[1].name} banned ${pvpCharacter(match.bans[1]).name}.`);pvpShowSection('pvp-battle');pvpRenderBattle();pvpBroadcastMatch();pvpStartClock()
  }
  function pvpRenderUnits(side,container){
    const match=pvpArena.match;container.replaceChildren();
    for(const unit of match.teams[side].units){
      const isLocal=side===pvpArena.localSide,down=unit.hp<=0,banned=match.bans[1-side]===unit.id,button=document.createElement('button');
      button.type='button';button.className=`pvp-unit-card${down||banned?' pvp-downed':''}${isLocal&&unit.id===pvpArena.activeUnitId?' pvp-active':''}${!isLocal&&unit.id===pvpArena.targetId?' pvp-target':''}`;button.dataset.unitId=unit.id;button.disabled=down||banned||match.phase!=='battle'||match.turnOwner!==pvpArena.localSide;button.style.setProperty('--pvp-rarity',rarityColor(unit.rarity));
      const hpPercent=Math.max(0,Math.min(100,unit.hp/unit.maxHp*100)),energyPercent=Math.max(0,Math.min(100,unit.energy));
      button.innerHTML=`<span class="pvp-unit-art"><img src="${escapeHtml(unit.image)}" alt=""><i>${escapeHtml(pvpRules.icons[unit.element]||'⌁')}</i><b>A${unit.awakening}</b>${banned?'<em>BANNED</em>':''}</span><strong>${escapeHtml(unit.name)}</strong><small>${unit.role} · ${escapeHtml(unit.element)}</small><span class="pvp-health"><i style="width:${hpPercent}%"></i></span><small class="pvp-hp-text">${Math.max(0,Math.ceil(unit.hp)).toLocaleString()} / ${unit.maxHp.toLocaleString()} HP${unit.shield?` · +${Math.ceil(unit.shield)} SHIELD`:''}</small><span class="pvp-energy"><i style="width:${energyPercent}%"></i></span><small>${unit.energy}% ULT${unit.guarded?' · GUARD':''}${unit.signature?` · ✦ ${escapeHtml(unit.weaponName)}`:''}</small>`;
      const character=pvpCharacter(unit.id);if(character)setCharacterImage(button.querySelector('img'),character);
      container.append(button)
    }
  }
  function pvpRenderBattle(){
    const match=pvpArena.match;if(!match)return;
    pvpShowSection('pvp-battle');const side=pvpArena.localSide,enemy=1-side,active=pvpArena.match.teams[side].units.find(unit=>unit.id===pvpArena.activeUnitId&&unit.hp>0)||pvpActiveUnits(match,side)[0]||null;
    if(active)pvpArena.activeUnitId=active.id;
    const target=match.teams[enemy].units.find(unit=>unit.id===pvpArena.targetId&&unit.hp>0&&match.bans[side]!==unit.id)||pvpActiveUnits(match,enemy)[0]||null;
    if(target)pvpArena.targetId=target.id;
    $('#pvp-turn-label').textContent=`TURN ${match.turn} · ${match.turnOwner===side?'YOUR MOVE':'OPPONENT TURN'}`;
    $('#pvp-local-name').textContent='YOUR TEAM';
    $('#pvp-enemy-name').textContent=match.practice?'PRACTICE BOT':(match.teams[enemy].name||'OPPONENT');
    $('#pvp-local-sp').textContent=`SKILL POINTS · ${match.skillPoints[side]}/5`;$('#pvp-enemy-sp').textContent=`SKILL POINTS · ${match.skillPoints[enemy]}/5`;
    $('#pvp-anomaly').textContent=match.anomaly;$('#pvp-anomaly').classList.toggle('hidden',!match.anomaly);
    pvpRenderUnits(side,$('#pvp-local-team'));pvpRenderUnits(enemy,$('#pvp-enemy-team'));
    $('#pvp-active-name').textContent=active?`${active.name} · ${active.role}`:'No active Waifu';
    $('#pvp-active-skill').textContent=active?`${pvpRules.skills[active.element].name} · ${active.signature?`SIGNATURE: ${active.signaturePassive}`:'No signature passive'}`:'Select a living unit.';
    const yourTurn=match.phase==='battle'&&match.turnOwner===side&&!!active;
    $('#pvp-basic').disabled=!yourTurn||!target;$('#pvp-skill').disabled=!yourTurn||match.skillPoints[side]<1;$('#pvp-guard').disabled=!yourTurn||match.skillPoints[side]<1;$('#pvp-ultimate').disabled=!yourTurn||!active||active.energy<100;
    if(match.phase==='finished')pvpPresentResult();pvpTick()
  }
  function pvpDisplayCallout(text){
    const callout=$('#pvp-callout');callout.textContent=text;callout.classList.remove('active');void callout.offsetWidth;callout.classList.add('active');window.clearTimeout(pvpArena.calloutTimer);pvpArena.calloutTimer=window.setTimeout(()=>callout.classList.remove('active'),1250)
  }
  function pvpShowUltimate(unit){
    if(unit.rarity!=='SECRET'&&unit.rarity!=='ERROR')return;
    const panel=$('#pvp-ultimate-cutin');$('#pvp-cutin-name').textContent=unit.name.toUpperCase();panel.classList.remove('hidden');panel.setAttribute('aria-hidden','false');void panel.offsetWidth;panel.classList.add('active');window.clearTimeout(pvpArena.cutinTimer);pvpArena.cutinTimer=window.setTimeout(()=>{panel.classList.remove('active');panel.classList.add('hidden');panel.setAttribute('aria-hidden','true')},1050)
  }
  function pvpUnitById(side,id){return pvpArena.match.teams[side].units.find(unit=>unit.id===id)||null}
  function pvpApplyDamage(attackerSide,attacker,target,raw,allowReflection=true){
    const match=pvpArena.match,advantage=pvpRules.counters[attacker.element]===target.element;
    let damage=Math.max(1,Math.floor(raw*(advantage?1.3:1)*(100/(100+target.def*.2))));
    if(advantage)pvpDisplayCallout('WEAKNESS BREAK!');
    if(target.guarded)damage=Math.max(1,Math.floor(damage*.3));
    const absorbed=Math.min(target.shield,damage);target.shield-=absorbed;damage-=absorbed;target.hp=Math.max(0,target.hp-damage);
    if(allowReflection&&target.guarded&&attacker.hp>0){const reflected=Math.max(1,Math.floor(Math.max(1,raw)*.5));attacker.hp=Math.max(0,attacker.hp-reflected);pvpLog(`${target.name}'s Counter Stance reflected ${reflected} damage to ${attacker.name}.`)}
    return {damage:Math.max(0,damage),advantage}
  }
  function pvpDamageTargets(side,unit,ids,multiplier){
    const match=pvpArena.match,enemy=1-side,signatureBonus=unit.signature?1+(unit.signatureBonus||.35):1,awakeningBonus=1+unit.awakening*.04;
    let weakness=false;
    for(const id of ids){const target=pvpUnitById(enemy,id);if(!target||target.hp<=0||match.bans[side]===target.id)continue;const result=pvpApplyDamage(side,unit,target,unit.atk*multiplier*signatureBonus*awakeningBonus);weakness=weakness||result.advantage;pvpLog(`${unit.name} dealt ${result.damage} damage to ${target.name}.`)}
    if(weakness)playTone(980,.16,'triangle',.045,1400)
  }
  function pvpUseSkill(side,unit){
    const match=pvpArena.match,skill=pvpRules.skills[unit.element],allies=pvpActiveUnits(match,side),enemies=pvpActiveUnits(match,1-side),rankBonus=1+unit.awakening*.05,signatureBonus=unit.signature?1+(unit.signatureBonus||.35):1;
    if(skill.effect==='heal'){
      const amount=Math.floor(unit.maxHp*skill.fraction*rankBonus*signatureBonus);for(const ally of allies)ally.hp=Math.min(ally.maxHp,ally.hp+amount);
      pvpLog(`${unit.name} restored ${amount} HP to the team.`)
    }else if(skill.effect==='shield'){
      const amount=Math.floor(unit.maxHp*skill.fraction*rankBonus*signatureBonus);for(const ally of allies)ally.shield=Math.min(ally.maxHp,ally.shield+amount);
      pvpLog(`${unit.name} granted the team ${amount} shield.`)
    }else{
      const targetIds=skill.area?enemies.map(target=>target.id):[pvpArena.targetId];pvpDamageTargets(side,unit,targetIds,skill.multiplier*rankBonus);
      if(skill.effect==='slow'||skill.effect==='glitch'){for(const enemy of enemies)enemy.slowTurns=Math.max(enemy.slowTurns,1+Math.floor(unit.awakening/3));pvpLog(`${unit.name}'s ${skill.name} slowed the enemy team.`)}
    }
  }
  function pvpApplyAnomaly(){
    const match=pvpArena.match,anomalies=['Energy Overload','Glitch Zone','Meteor Shower'],anomaly=anomalies[Math.floor(Math.random()*anomalies.length)];match.anomaly=`ARENA ANOMALY · ${anomaly.toUpperCase()}`;
    if(anomaly==='Energy Overload'){
      for(let side=0;side<2;side++)for(const unit of match.teams[side].units)if(unit.hp>0&&unit.id!==match.bans[1-side]){unit.energy=Math.min(100,unit.energy+50);unit.hp=Math.max(0,unit.hp-Math.ceil(unit.maxHp*.1))}
      pvpLog('Energy Overload: +50% Ultimate Energy and 10% max HP lost.')
    }else if(anomaly==='Glitch Zone'){
      match.reverseSpeed=!match.reverseSpeed;match.turnOwner=pvpFastSide(match,match.reverseSpeed);pvpLog(`Glitch Zone reversed SPD initiative. ${match.teams[match.turnOwner].name} moves next.`)
    }else{
      match.skillPoints=[5,5];pvpLog('Meteor Shower refilled both teams to 5/5 Skill Points.')
    }
  }
  function pvpTeamAlive(side){return pvpActiveUnits(pvpArena.match,side).some(unit=>unit.hp>0)}
  function pvpAdvanceTurn(side){
    const match=pvpArena.match;for(const unit of match.teams[side].units)if(unit.slowTurns>0)unit.slowTurns--;
    match.turn++;match.turnOwner=1-side;
    if(match.turn>=4)pvpApplyAnomaly();
    if(!pvpTeamAlive(0)||!pvpTeamAlive(1)){pvpFinishMatch(pvpTeamAlive(0)?0:1,'arena anomaly');return}
    match.turnDeadline=Date.now()+PVP_TURN_MS;pvpRenderBattle();pvpBroadcastMatch()
  }
  function pvpApplyAction(side,action,unitId,targetId){
    const match=pvpArena.match;if(!match||match.phase!=='battle'||side!==match.turnOwner)return false;
    const unit=pvpUnitById(side,unitId),enemy=1-side,target=pvpUnitById(enemy,targetId);
    if(!unit||unit.hp<=0||unit.id===match.bans[1-side])return false;
    if(action!=='timeout'&&action!=='basic'&&action!=='skill'&&action!=='guard'&&action!=='ultimate')return false;
    if(action==='basic'&&(!target||target.hp<=0||target.id===match.bans[side]))return false;
    if((action==='skill'||action==='guard')&&match.skillPoints[side]<1)return false;
    if(action==='ultimate'&&unit.energy<100)return false;
    for(const ally of match.teams[side].units)ally.guarded=false;
    if(action==='timeout'){pvpLog(`${match.teams[side].name}'s turn timed out.`)}
    else if(action==='basic'){
      const result=pvpApplyDamage(side,unit,target,unit.atk);unit.energy=Math.min(100,unit.energy+25);match.skillPoints[side]=Math.min(5,match.skillPoints[side]+1);pvpLog(`${unit.name} struck ${target.name} for ${result.damage}.`)
    }else if(action==='skill'){
      match.skillPoints[side]--;pvpUseSkill(side,unit)
    }else if(action==='guard'){
      match.skillPoints[side]--;unit.guarded=true;pvpLog(`${unit.name} entered Counter Stance: 70% damage reduction, 50% reflection.`)
    }else{
      unit.energy=0;pvpShowUltimate(unit);const targets=target&&target.hp>0?[target.id]:pvpActiveUnits(match,enemy).slice(0,1).map(item=>item.id);pvpDamageTargets(side,unit,targets,unit.rarity==='ERROR'||unit.rarity==='SECRET'?2.4:1.8);pvpLog(`${unit.name} unleashed ULTIMATE BURST!`)
    }
    if(!pvpTeamAlive(0)||!pvpTeamAlive(1)){pvpFinishMatch(pvpTeamAlive(0)?0:1,'squad defeated');return true}
    pvpAdvanceTurn(side);return true
  }
  function pvpSubmitAction(action){
    const match=pvpArena.match,side=pvpArena.localSide;if(!match||match.phase!=='battle'||match.turnOwner!==side)return;
    const unit=match.teams[side].units.find(item=>item.id===pvpArena.activeUnitId&&item.hp>0)||pvpActiveUnits(match,side)[0],target=match.teams[1-side].units.find(item=>item.id===pvpArena.targetId&&item.hp>0&&match.bans[side]!==item.id)||pvpActiveUnits(match,1-side)[0];
    if(!unit)return;
    if(pvpArena.role==='guest'){pvpSend({type:'action',action,unitId:unit.id,targetId:target?target.id:''});return}
    pvpApplyAction(side,action,unit.id,target?target.id:'')
  }
  function pvpBotTakeTurn(){
    const match=pvpArena.match;if(pvpArena.role!=='practice'||!match||match.phase!=='battle'||match.turnOwner!==1)return;
    const units=pvpActiveUnits(match,1),targets=pvpActiveUnits(match,0);if(!units.length||!targets.length)return;
    const unit=[...units].sort((a,b)=>b.energy-a.energy||b.atk-a.atk)[0],target=[...targets].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0],skill=pvpRules.skills[unit.element];
    let action='basic';
    if(unit.energy>=100)action='ultimate';
    else if(match.skillPoints[1]>0&&(skill.effect==='heal'&&units.some(item=>item.hp/item.maxHp<.55)||skill.effect==='shield'&&units.some(item=>item.shield===0)||skill.effect!=='heal'&&skill.effect!=='shield'&&Math.random()<.45))action='skill';
    else if(match.skillPoints[1]>0&&unit.hp/unit.maxHp<.35&&Math.random()<.5)action='guard';
    pvpApplyAction(1,action,unit.id,target.id)
  }
  function pvpFinishMatch(winner,reason){
    const match=pvpArena.match;if(!match||match.phase==='finished')return;
    match.phase='finished';match.winner=winner;match.resultReason=reason;window.clearInterval(pvpArena.timer);window.clearTimeout(pvpArena.botTimer);pvpArena.timer=0;pvpArena.botTimer=0;pvpLog(`${match.teams[winner].name} wins — ${reason}.`);pvpPresentResult();pvpBroadcastMatch()
  }
  function pvpClaimReward(){
    return {rewarded:false,gems:0,dust:0}
  }
  async function pvpRecordCompetitiveResult(match,localWon){
    const resultEl=$('#pvp-match-result');
    if(!match||match.practice||match.friendly||!cloudUser||!cloudSdk)return;
    resultEl.textContent='ĐANG XÁC MINH & LƯU KẾT QUẢ TRẬN ĐẤU…';
    try{
      const outcome=await syncPvpLeaderboard(match.id,localWon,{roomCode:match.roomCode||pvpArena.roomCode,opponentUid:pvpArena.opponentUid});
      if(!outcome){
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} · KHÔNG ĐỒNG BỘ ĐƯỢC CLOUD`;
      }else if(outcome.alreadyRecorded){
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} · TRẬN ĐẤU ĐÃ ĐƯỢC GHI NHẬN TRƯỚC ĐÓ`;
      }else if(outcome.friendly){
        pvpArena.friendly=true;
        match.friendly=true;
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} (GIAO HỮU) · ${outcome.reason||'KHÔNG CỘNG/TRỪ RP & KHÔNG THƯỞNG'}`;
        pvpUpdateModeBanner(pvpArena.resultMessage,true);
        showToast(outcome.reason||'Trận giao hữu: không cộng/trừ RP và không thưởng.')
      }else if(outcome.rewarded){
        pvpArena.resultMessage=`${localWon?`VICTORY · +${outcome.ratingDelta} RP`:'DEFEAT · +0 RP'} · +${outcome.gems} GEMS · +${outcome.dust} DUST (${outcome.opponentCount24h}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận với đối thủ này)`;
        showToast(localWon?`PvP victory! +${outcome.ratingDelta} RP · +${outcome.gems} Gems · +${outcome.dust} Dust.`:`PvP defeat · +${outcome.gems} Gems · +${outcome.dust} Dust.`)
      }else{
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} · ĐÃ ĐẠT GIỚI HẠN THƯỞNG PVP TRONG NGÀY`
      }
    }catch(error){
      const errText=cloudErrorMessage(error);
      if(/permission|insufficient/i.test(errText)){
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} (GIAO HỮU) · Đã đạt giới hạn ${PVP_MAX_RATED_PER_OPPONENT_24H}/2 trận tính điểm với đối thủ này trong 24h hoặc phòng không hợp lệ.`
      }else{
        pvpArena.resultMessage=`${localWon?'VICTORY':'DEFEAT'} · LỖI ĐỒNG BỘ BXH: ${errText}`
      }
      console.error('Could not record competitive PvP result:',error)
    }
    if(pvpArena.match&&pvpArena.match.id===match.id){
      resultEl.textContent=pvpArena.resultMessage;
      renderResources();renderPvpRating()
    }
  }
  function pvpPresentResult(){
    const match=pvpArena.match;if(!match||match.phase!=='finished')return;
    const localWon=match.winner===pvpArena.localSide,result=$('#pvp-match-result');result.classList.remove('hidden','pvp-win','pvp-loss');result.classList.add(localWon?'pvp-win':'pvp-loss');
    if(match.practice){
      result.textContent=`PRACTICE ${localWon?'VICTORY':'DEFEAT'} · NO RATING OR REWARDS`
    }else if(match.friendly||pvpArena.friendly){
      const note=pvpArena.friendlyReason||`GIAO HỮU · Đã đủ ${PVP_MAX_RATED_PER_OPPONENT_24H}/${PVP_MAX_RATED_PER_OPPONENT_24H} trận tính điểm với đối thủ này trong 24 giờ — không cộng/trừ RP & không thưởng.`;
      result.textContent=`${localWon?'VICTORY':'DEFEAT'} · ${note}`;
      pvpUpdateModeBanner(note,true)
    }else if(pvpArena.resultHandledId===match.id){
      if(pvpArena.resultMessage)result.textContent=pvpArena.resultMessage
    }else{
      pvpArena.resultHandledId=match.id;
      pvpArena.resultMessage='';
      pvpRecordCompetitiveResult(match,localWon)
    }
    renderPvpRating()
  }
  function pvpDisplayEmote(side,index){
    if(!Number.isInteger(index)||index<0||index>=pvpEmotes.length)return;
    const bubble=$(`#pvp-${side===pvpArena.localSide?'local':'enemy'}-emote`),emote=pvpEmotes[index];bubble.replaceChildren();const image=document.createElement('img');image.src=emote.image;image.alt='';const text=document.createElement('span');text.textContent=emote.text;bubble.append(image,text);bubble.classList.add('visible');window.clearTimeout(pvpArena.emoteTimers[side]);pvpArena.emoteTimers[side]=window.setTimeout(()=>bubble.classList.remove('visible'),2300);playTone(emote.tone,.13,'triangle',.04,emote.tone*1.25)
  }
  function pvpSendEmote(index){
    const now=Date.now();if(!pvpArena.match||pvpArena.match.phase!=='battle'||now<pvpArena.emoteReadyAt)return;
    pvpArena.emoteReadyAt=now+1400;pvpDisplayEmote(pvpArena.localSide,index);
    if(pvpArena.role==='guest')pvpSend({type:'emote',index});
    else if(pvpArena.role==='host')pvpSend({type:'emote',index})
  }
  function renderArchive(){const grid=$('#archive-grid');grid.innerHTML='';const list=characters.filter(c=>state.collection[c.id]&&(activeFilter==='ALL'||c.rarity===activeFilter));$('#archive-total').textContent=`· ${Object.values(state.collection).reduce((a,b)=>a+b,0)} pulls`;if(!list.length){grid.innerHTML='<div class="empty-archive">No characters found. Make a wish among the stars.</div>';return}list.forEach(c=>{const el=document.createElement('div');el.className='archive-card';el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('aria-label',`Inspect ${c.name}`);el.style.setProperty('--rarity',rarityColor(c.rarity));const duplicates=state.collection[c.id]-1,progression=progressionFor(c.id),rank=progression.awakening,upgradeLevel=progression.upgradeLevel;el.classList.toggle('awakened',rank>0);el.innerHTML=`<img src="${c.image}" alt="${escapeHtml(c.name)}"><b class="archive-level-badge">Lv.${upgradeLevel}</b><span>${escapeHtml(c.name)}<small>${c.rarity} · ${escapeHtml(c.element)}</small></span>${rank?`<b class="awakening-badge">★ A${rank}</b>`:''}${duplicates?`<em>+${duplicates}</em>`:''}`;setCharacterImage(el.querySelector('img'),c);el.addEventListener('click',()=>inspectCharacter(c.id));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspectCharacter(c.id)}});grid.append(el)})}
  function inspectCharacter(id){inspectingId=id;renderInspector();openModal('inspector-modal')}
  function levelCost(level){return 30+level*20}
  function renderWeaponSlot(character){const select=$('#weapon-select'),currentId=state.equippedWeapons[character.id]||'',current=weaponById(currentId);select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='— No weapon equipped —';select.append(empty);state.unlockedWeapons.map(weaponById).filter(Boolean).sort((a,b)=>a.rarity.localeCompare(b.rarity)||a.name.localeCompare(b.name)).forEach(weapon=>{const option=document.createElement('option');option.value=weapon.id;option.textContent=`${weapon.name} · ${weapon.rarity} · +${weapon.atk} ATK / +${weapon.hp} HP`;select.append(option)});select.value=currentId;$('#weapon-inventory-count').textContent=`${state.unlockedWeapons.length} UNLOCKED`;$('#weapon-current').textContent=current?`${current.name} · +${current.atk} ATK · +${current.hp} HP`:'No weapon equipped.';const signature=!!(current&&current.signature&&current.characterId===character.id),rank=signature?Math.max(1,state.weaponRefinements[current.id]||1):0,bonus=signature?signatureBonus(current):0;$('#signature-passive').classList.toggle('hidden',!signature);$('#signature-passive-effect').textContent=signature?`R${rank} · +${Math.round(bonus*100)}% Total Power · ${current.passive}`:'';const refinement=$('#weapon-refinement');refinement.classList.toggle('hidden',!signature);if(signature){const duplicateCount=state.weaponDuplicates[current.id]||0,cost=WEAPON_REFINEMENT_GEM_COSTS[rank-1];$('#weapon-refinement-status').textContent=rank>=5?'R5 · MAX REFINEMENT':`NEXT R${rank+1} · ${cost.toLocaleString()} GEMS + 1 DUPLICATE · ${duplicateCount} AVAILABLE`;const refineButton=$('#weapon-refine');refineButton.textContent=rank>=5?'MAX REFINEMENT':`REFINE TO R${rank+1}`;refineButton.disabled=rank>=5||duplicateCount<1||state.gems<cost}const button=$('#weapon-equip');button.textContent=current&&select.value===''?'REMOVE WEAPON':'EQUIP WEAPON';button.disabled=select.value===currentId;select.onchange=()=>{button.textContent=current&&select.value===''?'REMOVE WEAPON':'EQUIP WEAPON';button.disabled=select.value===currentId}}
  function refineWeapon(){if(!inspectingId)return;syncStateFromStorage();const weapon=weaponById(state.equippedWeapons[inspectingId]);if(!weapon||!weapon.signature||weapon.characterId!==inspectingId){showToast('Equip this character’s Signature Weapon before refining.');return}const rank=Math.max(1,state.weaponRefinements[weapon.id]||1),duplicateCount=state.weaponDuplicates[weapon.id]||0,cost=WEAPON_REFINEMENT_GEM_COSTS[rank-1];if(rank>=5){showToast('This Signature Weapon is already at maximum refinement.');return}if(!duplicateCount||state.gems<cost){showToast(`Refinement requires ${cost.toLocaleString()} Gems and one duplicate ${weapon.name}.`);return}state.gems-=cost;state.weaponDuplicates[weapon.id]=duplicateCount-1;state.weaponRefinements[weapon.id]=rank+1;save();renderResources();renderInspector();showToast(`${weapon.name} refined to R${rank+1}.`);playTone(680,.2,'triangle',.05,1040)}
  function equipWeapon(){if(!inspectingId)return;syncStateFromStorage();const weaponId=$('#weapon-select').value;if(weaponId&&!state.unlockedWeapons.includes(weaponId)){showToast('That weapon is not in your inventory.');renderInspector();return}if(weaponId)state.equippedWeapons[inspectingId]=weaponId;else delete state.equippedWeapons[inspectingId];save();renderResources();renderInspector();showToast(weaponId?`${weaponById(weaponId).name} equipped.`:'Weapon removed.')}
  function setBarFill(selector,value,max){$(selector).style.transform=`scaleX(${Math.max(0,Math.min(1,value/max))})`}
  function characterUpgradeCost(currentLevel){return Math.round(200*currentLevel*1.25/10)*10}
  function renderInspector(){if(!inspectingId)return;const c=characters.find(item=>item.id===inspectingId);if(!c)return;const p=progressionFor(c.id),rank=p.awakening,level=p.level,upgradeLevel=p.upgradeLevel,stats=characterStats(c),atk=stats.atk,hp=stats.hp,spd=stats.spd,def=stats.def,power=stats.power;const nextCost=level<100?levelCost(level):0,shardCost=rank<6?awakeningCosts[rank]:0;
    setCharacterImage($('#inspector-portrait'),c);$('#inspector-portrait').alt=c.name;decorateMotionPortrait($('#inspector-portrait'),c,$('.inspector-art'));$('#inspector-name').textContent=c.name;$('#inspector-title').textContent=c.title;$('#inspector-lore').textContent=c.lore;$('#inspector-rarity').textContent=`${c.rarity} · ${c.element.toUpperCase()}`;$('#verified-player-id-text').textContent=`S1 VERIFIED // ${state.playerId}`;$('#creator-badge').classList.toggle('hidden',!(state.creatorBadge&&canManageCloudPlayers()));$('.inspector-art').style.setProperty('--rarity-color',rarityColor(c.rarity));$('.inspector-art').classList.toggle('error-inspector',c.rarity==='ERROR');$('#inspector-level').textContent=String(level);$('#inspector-awakening').textContent=rank?`A${rank} · ${'★'.repeat(rank)}`:'A0 · UNAWAKENED';setBarFill('#level-progress-bar',level-1,99);
    $('#stat-atk').textContent=atk.toLocaleString();$('#stat-hp').textContent=hp.toLocaleString();$('#stat-spd').textContent=spd.toLocaleString();$('#stat-def').textContent=def.toLocaleString();$('#stat-power').textContent=power.toLocaleString();setBarFill('#bar-atk',atk,1800);setBarFill('#bar-hp',hp,13000);setBarFill('#bar-spd',spd,850);setBarFill('#bar-def',def,1000);renderWeaponSlot(c);
    $('#character-upgrade-level').textContent=`Lv.${upgradeLevel} / ${economy.characterUpgrade.maxLevel}`;
    const upgradeButton=$('#character-upgrade');
    if(upgradeLevel>=economy.characterUpgrade.maxLevel){upgradeButton.textContent='MAX UPGRADE RANK';upgradeButton.disabled=true}
    else{const cost=characterUpgradeCost(upgradeLevel);upgradeButton.textContent=`UPGRADE TO Lv.${upgradeLevel+1} · ${cost.toLocaleString()} DUST`;upgradeButton.disabled=!state.collection[c.id]||state.dust<cost}
    $('#level-action-label').textContent=level<100?`LEVEL UP · Lv.${level} → ${level+1}`:'MAX LEVEL REACHED';$('#level-cost').textContent=level<100?`${nextCost.toLocaleString()} DUST · ${state.dust.toLocaleString()} AVAILABLE`:'Lv.100';const levelButton=$('#level-up');levelButton.disabled=level>=100||state.dust<nextCost;
    $('#awaken-action-label').textContent=rank<6?`AWAKEN · ĐỘT PHÁ · A${rank+1}`:'AWAKENING MAX · A6';$('#awaken-cost').textContent=rank<6?`${shardCost} SHARDS · ${p.shards} AVAILABLE`:'All constellations unlocked';$('#awaken').disabled=rank>=6||p.shards<shardCost;$('#shard-count').textContent=`${p.shards} SHARDS`;
    const passives=$('#passive-list');passives.innerHTML='';c.awakeningPassives.forEach((description,i)=>{const item=document.createElement('div');item.className=`passive-item${i<rank?' unlocked':''}`;item.innerHTML=`<b>${i<rank?'✦':'◇'} A${i+1} · ${i<rank?'UNLOCKED':'LOCKED'}</b>${escapeHtml(description)}`;passives.append(item)})
  }
  function awardLevel(){if(!inspectingId)return;const p=ensureProgression(inspectingId),cost=levelCost(p.level);if(p.level>=100){showToast('This character has reached Lv.100.');return}if(state.dust<cost){showToast(`Need ${cost.toLocaleString()} Starlight Dust.`);return}state.dust-=cost;p.level++;save();renderResources();renderInspector();playTone(590,.18,'triangle',.04,880);showToast(`${characters.find(c=>c.id===inspectingId).name} reached Lv.${p.level}.`)}
  function upgradeCharacter(){if(!inspectingId)return;syncStateFromStorage();if(!state.collection[inspectingId]){showToast('Only owned characters can be upgraded.');return}const progression=ensureProgression(inspectingId),level=progression.upgradeLevel,cost=characterUpgradeCost(level);if(level>=economy.characterUpgrade.maxLevel){showToast('This character reached the maximum upgrade rank.');return}if(state.dust<cost){showToast(`Need ${cost.toLocaleString()} Starlight Dust for the next upgrade.`);return}state.dust-=cost;progression.upgradeLevel++;save();renderResources();renderInspector();renderArchive();if(!$('#rift-modal').classList.contains('hidden'))renderFarm();if(!$('#pvp-modal').classList.contains('hidden'))pvpRenderRoster();showToast(`${characters.find(character=>character.id===inspectingId).name} upgraded to Lv.${progression.upgradeLevel}.`);playTone(620,.2,'triangle',.05,1020)}
  function awardAwakening(){if(!inspectingId)return;const p=ensureProgression(inspectingId);if(p.awakening>=6){showToast('This constellation is fully awakened.');return}const cost=awakeningCosts[p.awakening];if(p.shards<cost){showToast(`Need ${cost} duplicate shards to awaken.`);return}p.shards-=cost;p.awakening++;save();renderResources();renderInspector();renderArchive();screenShake(5);spawnBurst(innerWidth*.5,innerHeight*.48,'#ffe18a',90);playImpact();showToast(`${characters.find(c=>c.id===inspectingId).name} awakened to A${p.awakening}!`)}
  function selectBanner(id){if(busy)return;const next=banners.find(b=>b.id===id);if(!next||next.id===state.bannerId)return;state.bannerId=id;renderBanner();renderBannerRateDetails();save();spawnBurst(innerWidth*.5,innerHeight*.43,next.colors[0],36,1);playTone(420,.18,'sine',.03,690)}
  function showToast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>el.classList.remove('show'),2400)}
  function ensureAudio(){if(!audio.context){const AudioContext=window.AudioContext||window.webkitAudioContext;if(AudioContext){audio.context=new AudioContext();audio.master=audio.context.createGain();audio.master.gain.value=soundEnabled?.72:0;audio.master.connect(audio.context.destination);if(audio.distortion)audio.distortion.connect(audio.master)}}if(audio.context&&audio.context.state==='suspended')audio.context.resume().catch(error=>console.warn('Audio could not resume:',error))}
  function playTone(freq,duration,type='sine',gain=.04,endFreq){try{if(!soundEnabled)return;ensureAudio();if(!audio.context||!audio.master)return;const now=audio.context.currentTime,osc=audio.context.createOscillator(),amp=audio.context.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now);if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,now+duration);amp.gain.setValueAtTime(gain,now);amp.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(amp);amp.connect(audio.master);osc.start(now);osc.stop(now+duration)}catch(error){console.warn('Audio effect failed:',error)}}
  function playClick(){playTone(1150,.035,'square',.018,760)}
  function playBuildUp(){playTone(145,1.7,'sine',.045,900)}
  function playWhoosh(){try{if(!soundEnabled)return;ensureAudio();if(!audio.context||!audio.master)return;const ac=audio.context,length=Math.floor(ac.sampleRate*.8),buffer=ac.createBuffer(1,length,ac.sampleRate),samples=buffer.getChannelData(0);for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*(1-i/length);const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain(),now=ac.currentTime;source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(220,now);filter.frequency.exponentialRampToValueAtTime(3800,now+.8);gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.12,now+.22);gain.gain.exponentialRampToValueAtTime(.0001,now+.8);source.connect(filter);filter.connect(gain);gain.connect(audio.master);source.start(now);source.stop(now+.8)}catch(error){console.warn('Meteor audio failed:',error)}}
  function playSoftWhoosh(){try{if(!soundEnabled)return;ensureAudio();if(!audio.context||!audio.master)return;const ac=audio.context,length=Math.floor(ac.sampleRate*.2),buffer=ac.createBuffer(1,length,ac.sampleRate),samples=buffer.getChannelData(0);for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*(1-i/length);const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain(),now=ac.currentTime;source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(1500,now);filter.frequency.exponentialRampToValueAtTime(280,now+.2);gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.035,now+.035);gain.gain.exponentialRampToValueAtTime(.0001,now+.2);source.connect(filter);filter.connect(gain);gain.connect(audio.master);source.start(now);source.stop(now+.2)}catch(error){console.warn('Card whoosh failed:',error)}}
  function playCardFlip(rarity){if(rarity==='SSR'){playTone(880,.28,'sine',.06,1320);window.setTimeout(()=>playTone(1100,.35,'triangle',.04,1760),45);window.setTimeout(()=>playTone(1320,.42,'sine',.035,1980),95)}else if(rarity==='R'||rarity==='SR')playSoftWhoosh();else playClick()}
  function playRareFanfare(rarity){if(rarity==='SECRET'){[660,880,1100,1320].forEach((freq,index)=>window.setTimeout(()=>playTone(freq,.42,'sine',.055,freq*1.25),index*115))}else playErrorGlitch()}
  function playImpact(){playTone(95,.65,'sine',.16,42);window.setTimeout(()=>playTone(760,.5,'triangle',.065,1200),75);window.setTimeout(()=>playTone(510,.7,'sine',.035,890),125)}
  function playErrorGlitch(){try{if(!soundEnabled)return;ensureAudio();const ac=audio.context;if(!ac||!audio.master)return;if(!audio.glitchNoise){const length=Math.floor(ac.sampleRate*.24);audio.glitchNoise=ac.createBuffer(1,length,ac.sampleRate);const noise=audio.glitchNoise.getChannelData(0);for(let i=0;i<length;i++)noise[i]=(Math.random()*2-1)*(1-i/length);const curve=new Float32Array(256);for(let i=0;i<curve.length;i++){const value=(i*2)/(curve.length-1)-1;curve[i]=Math.tanh(value*4)}audio.distortion=ac.createWaveShaper();audio.distortion.curve=curve;audio.distortion.oversample='2x';audio.distortion.connect(audio.master)}const now=ac.currentTime,noise=ac.createBufferSource(),noiseGain=ac.createGain(),bass=ac.createOscillator(),bassGain=ac.createGain();noise.buffer=audio.glitchNoise;noiseGain.gain.setValueAtTime(.11,now);noiseGain.gain.exponentialRampToValueAtTime(.001,now+.24);noise.connect(noiseGain);noiseGain.connect(audio.distortion);bass.type='sawtooth';bass.frequency.setValueAtTime(74,now);bass.frequency.exponentialRampToValueAtTime(28,now+.42);bassGain.gain.setValueAtTime(.18,now);bassGain.gain.exponentialRampToValueAtTime(.001,now+.43);bass.connect(bassGain);bassGain.connect(audio.distortion);noise.start(now);noise.stop(now+.24);bass.start(now);bass.stop(now+.44)}catch(error){console.warn('ERROR audio effect failed:',error)}}
  function screenShake(strength=5){document.body.style.setProperty('--shake-strength',`${strength}px`);document.body.classList.remove('shake');void document.body.offsetWidth;document.body.classList.add('shake');window.setTimeout(()=>document.body.classList.remove('shake'),500)}
  function resize(){const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*dpr);canvas.height=Math.floor(innerHeight*dpr);canvas.style.width=`${innerWidth}px`;canvas.style.height=`${innerHeight}px`;ctx.setTransform(dpr,0,0,dpr,0,0)}
  function spawnBurst(x,y,color,amount=35,kind=0){if(lowFxEnabled)return;canvasEffectsMayBeActive=true;for(let i=0;i<amount;i++){let p=null;for(let attempt=0;attempt<pool.length;attempt++){const index=(particleCursor+attempt)%pool.length;if(!pool[index].active){p=pool[index];particleCursor=(index+1)%pool.length;break}}if(!p)break;const a=Math.random()*Math.PI*2,s=kind===1?1+Math.random()*2:1.5+Math.random()*4;p.active=true;p.x=x;p.y=y;p.vx=Math.cos(a)*s;p.vy=Math.sin(a)*s;p.life=p.maxLife=.45+Math.random()*.95;p.size=1+Math.random()*2.2;p.color=color;p.kind=kind}}
  function spawnShock(x,y,color){if(lowFxEnabled)return;canvasEffectsMayBeActive=true;for(const s of shockPool){if(s.active)continue;s.active=true;s.x=x;s.y=y;s.radius=8;s.speed=410;s.life=s.maxLife=.72;s.color=color;break}}
  function spawnLightning(x,y){if(lowFxEnabled)return;canvasEffectsMayBeActive=true;for(const bolt of boltPool){if(bolt.active)continue;bolt.active=true;bolt.life=bolt.maxLife=.22;bolt.count=12;let bx=x+(Math.random()-.5)*innerWidth*.7,by=0;bolt.points[0]=bx;bolt.points[1]=by;for(let i=1;i<bolt.count;i++){bx+=(x-bx)/(bolt.count-i)+(Math.random()-.5)*46;by=y*(i/(bolt.count-1));bolt.points[i*2]=bx;bolt.points[i*2+1]=by}break}}
  function beginImpact(){impactDone=true;screenShake(cutsceneBest==='ERROR'?13:cutsceneBest==='SECRET'?11:cutsceneBest==='SSR'?8:5);spawnShock(innerWidth*.5,innerHeight*.55,meteorColor);spawnShock(innerWidth*.5,innerHeight*.55,'#ffffff');spawnBurst(innerWidth*.5,innerHeight*.55,meteorColor,cutsceneBest==='ERROR'?180:cutsceneBest==='SECRET'?170:95);const flash=$('#impact-flash');flash.classList.remove('flash','monochrome');void flash.offsetWidth;flash.classList.add('flash');window.setTimeout(()=>{flash.classList.remove('flash');flash.classList.add('monochrome')},90);if(cutsceneBest==='SECRET'){meteorColor='#ff5bd6';spawnLightning(innerWidth*.5,innerHeight*.48);spawnLightning(innerWidth*.47,innerHeight*.5);playImpact()}else if(cutsceneBest==='SSR')playTone(95,.72,'sine',.2,32);else if(cutsceneBest==='SR'){for(let i=0;i<4;i++)spawnLightning(innerWidth*.5+(Math.random()-.5)*innerWidth*.5,innerHeight*.5+(Math.random()-.5)*innerHeight*.5);playTone(180,.32,'sawtooth',.09,55)}else if(cutsceneBest==='R')playTone(880,.45,'sine',.055,1320)}
  function startErrorGlitch(t){errorGlitchStarted=t;meteorColor='#ff003c';if(!errorCanvasSnapshot)errorCanvasSnapshot=document.createElement('canvas');errorCanvasSnapshot.width=canvas.width;errorCanvasSnapshot.height=canvas.height;const snapshotContext=errorCanvasSnapshot.getContext('2d');if(snapshotContext)snapshotContext.drawImage(canvas,0,0);document.body.classList.add('error-glitch');screenShake(13);$('#error-glitch-overlay').classList.add('active');$('#error-glitch-overlay>b').textContent='SYSTEM CORRUPTION';$('#error-glitch-overlay strong').textContent='FATAL_ERROR // 0xDEAD_REALITY';$('#cutscene-stage').textContent='SYSTEM OVERRIDE // 0xDEAD_REALITY';$('#cutscene-caption').textContent='ARCHIVE INTEGRITY COMPROMISED';document.body.classList.add('error-invert');window.setTimeout(()=>document.body.classList.remove('error-invert'),150);let codeStream=$('.error-code-stream');if(!codeStream){codeStream=document.createElement('div');codeStream.className='error-code-stream';codeStream.setAttribute('aria-hidden','true');$('#error-glitch-overlay').append(codeStream)}codeStream.textContent='0xDEAD_REALITY  //  0x004F  //  0xDEAD_REALITY  //  0x7F00  //  0xDEAD_REALITY';for(let i=0;i<glitchBars.length;i++){const bar=glitchBars[i];bar.x=Math.random()*innerWidth;bar.y=Math.random()*innerHeight;bar.w=35+Math.random()*Math.min(460,innerWidth*.7);bar.h=2+Math.random()*13;bar.offset=Math.random()*90;bar.color=i%2;bar.label=i%3===0?'0xDEAD_REALITY':i%3===1?'ERR//00':'1100 0100'}spawnBurst(innerWidth*.5,innerHeight*.5,'#ff003c',90,1);spawnBurst(innerWidth*.5,innerHeight*.5,'#00f0ff',70,1);spawnLightning(innerWidth*.5,innerHeight*.5);playErrorGlitch()}
  function drawErrorGlitch(t){if(lowFxEnabled)return;ctx.save();ctx.globalAlpha=.16;ctx.fillStyle='#ff003c';ctx.fillRect(0,0,innerWidth,innerHeight);ctx.globalAlpha=1;for(let i=0;i<glitchBars.length;i++){const bar=glitchBars[i],jitter=Math.sin(t*.047+i*17)*11,x=bar.x+jitter;ctx.globalAlpha=.32+(Math.sin(t*.023+i*9)+1)*.18;ctx.fillStyle=bar.color?'#00f0ff':'#ff003c';ctx.fillRect(x+(bar.color?4:-4),bar.y,bar.w,bar.h);ctx.fillStyle='#090a0f';ctx.globalAlpha=.85;ctx.fillRect(x,bar.y+bar.h*.58,bar.w*.83,Math.max(1,bar.h*.25));ctx.globalAlpha=.9;ctx.fillStyle=bar.color?'#ff003c':'#00f0ff';ctx.font='10px monospace';ctx.fillText(bar.label,x+bar.offset,bar.y-2)}ctx.restore()}
  function drawCircle(radius,rotation,color,alpha){ctx.save();ctx.translate(innerWidth*.5,innerHeight*.48);ctx.rotate(rotation);ctx.scale(1,.43);ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();ctx.lineWidth=.7;ctx.beginPath();ctx.arc(0,0,radius*.79,0,Math.PI*2);ctx.stroke();for(let i=0;i<16;i++){ctx.rotate(Math.PI/8);ctx.beginPath();ctx.moveTo(0,radius*.79);ctx.lineTo(0,radius);ctx.stroke();ctx.beginPath();ctx.moveTo(-radius*.12,radius*.88);ctx.lineTo(0,radius*.76);ctx.lineTo(radius*.12,radius*.88);ctx.stroke()}ctx.restore()}
  function drawMagicStreams(t,progress){if(lowFxEnabled)return;ctx.save();ctx.translate(innerWidth*.5,innerHeight*.48);ctx.globalAlpha=.2+progress*.48;ctx.strokeStyle='#d9c7ff';ctx.lineWidth=1;for(let i=0;i<8;i++){const angle=t*.0005+i*Math.PI/4,outer=240-progress*105,inner=28+progress*24,x=Math.cos(angle)*outer,y=Math.sin(angle)*outer*.43;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(Math.cos(angle+1.2)*outer*.38,Math.sin(angle+1.2)*outer*.24,Math.cos(angle)*inner,Math.sin(angle)*inner*.43);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x+(Math.cos(angle)*-outer*.45),y+(Math.sin(angle)*-outer*.19),2+progress*1.5,0,Math.PI*2);ctx.fill()}ctx.restore()}
  function drawSky(t){const backgrounds={R:['#07152c','#10294b','#050914'],SR:['#180d35','#49226c','#10091f'],SSR:['#fff4bc','#d99c27','#2d1908'],SECRET:['#0b193f','#542875','#08101e'],ERROR:['#260912','#100b18','#050609']},colors=backgrounds[cutsceneBest],gradient=ctx.createLinearGradient(0,0,0,innerHeight);gradient.addColorStop(0,colors[0]);gradient.addColorStop(.55,colors[1]);gradient.addColorStop(1,colors[2]);ctx.fillStyle=gradient;ctx.fillRect(0,0,innerWidth,innerHeight);if(cutsceneBest==='SR'){for(let i=0;i<4;i++){const x=innerWidth*(.2+i*.2)+Math.sin(t*.0003+i)*80,y=innerHeight*(.25+(i%2)*.42),cloud=ctx.createRadialGradient(x,y,5,x,y,innerWidth*.32);cloud.addColorStop(0,'rgba(185,94,255,.2)');cloud.addColorStop(1,'rgba(100,40,180,0)');ctx.fillStyle=cloud;ctx.fillRect(0,0,innerWidth,innerHeight)}}else if(cutsceneBest==='SSR'){const glow=ctx.createRadialGradient(innerWidth*.5,innerHeight*.53,5,innerWidth*.5,innerHeight*.53,innerWidth*.55);glow.addColorStop(0,'rgba(255,255,235,.82)');glow.addColorStop(.35,'rgba(255,214,105,.28)');glow.addColorStop(1,'rgba(255,183,45,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,innerWidth,innerHeight)}else if(cutsceneBest==='SECRET'){for(let i=0;i<7;i++){const x=innerWidth*(i/6),beam=ctx.createLinearGradient(x,0,x+innerWidth*.18,innerHeight);beam.addColorStop(0,['#ff4f97','#ffae42','#f7f04f','#57ffb1','#4de5ff','#6877ff','#cd65ff'][i]+'66');beam.addColorStop(1,'transparent');ctx.fillStyle=beam;ctx.fillRect(x-innerWidth*.09,0,innerWidth*.18,innerHeight)}}for(const s of stars){ctx.fillStyle=cutsceneBest==='SSR'?'#fff7d4':cutsceneBest==='SECRET'?'#f1eaff':'#fff';ctx.globalAlpha=s.alpha*(.55+Math.sin(t*.002+s.twinkle)*.35);ctx.fillRect(s.x*innerWidth,s.y*innerHeight,s.size*(cutsceneBest==='SSR'?1.5:1),s.size*(cutsceneBest==='SSR'?1.5:1))}ctx.globalAlpha=1}
  function drawMeteor(mx,my,t,color=meteorColor,size=1){ctx.save();ctx.globalAlpha=1;ctx.shadowBlur=27*size;ctx.shadowColor=color;ctx.strokeStyle=color;ctx.lineWidth=12*size;ctx.beginPath();ctx.moveTo(mx-112*size,my-77*size);ctx.lineTo(mx,my);ctx.stroke();ctx.shadowBlur=14;ctx.strokeStyle='#fff';ctx.lineWidth=3*size;ctx.beginPath();ctx.moveTo(mx-31*size,my-22*size);ctx.lineTo(mx,my);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(mx,my,6*size,0,Math.PI*2);ctx.fill();ctx.restore();if(t-lastTrail>36){lastTrail=t;spawnBurst(mx,my,color,3,1)}}
  function drawCutscene(t){const age=t-cutsceneStarted;if(cutsceneBest==='ERROR'&&age>=2600&&!errorGlitchStarted)startErrorGlitch(t);setStage(age<1800?0:age<3400?1:2);if(cutsceneBest==='ERROR'&&errorGlitchStarted){if(errorCanvasSnapshot)ctx.drawImage(errorCanvasSnapshot,0,0,innerWidth,innerHeight);drawErrorGlitch(t);return}drawSky(t);const charge=Math.min(1,age/1800),circleColor=cutsceneBest==='R'?'#5be7ff':cutsceneBest==='SR'?'#c885ff':cutsceneBest==='SSR'?'#fff0a1':cutsceneBest==='SECRET'?'#e6caff':'#ff003c';drawCircle(60+charge*190,t*.00065,circleColor,.7);drawCircle(46+charge*146,-t*.0011,'#ffffff',.32);drawCircle(30+charge*94,t*.0015,circleColor,.26);drawMagicStreams(t,charge);
    if(cutsceneBest==='SSR'){for(let i=0;i<4;i++){ctx.save();ctx.translate(innerWidth*.5,innerHeight*.5);ctx.rotate(t*.00025+i*Math.PI/4);ctx.strokeStyle='rgba(255,240,170,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,150+i*33,36+i*9,0,0,Math.PI*2);ctx.stroke();ctx.restore()}}
    if(cutsceneBest==='SR'){ctx.save();ctx.globalAlpha=.65;for(let i=0;i<4;i++){const angle=t*.001+i*Math.PI/2;drawCircle(245+i*18,angle,'#d78cff',.28)}ctx.restore()}
    const flight=Math.max(0,Math.min(1,(age-1800)/1600)),mx=innerWidth*(.15+.34*flight),my=innerHeight*(.10+.4*flight);
    if(age>=1800&&age<3400){if(!fakeoutDone){fakeoutDone=true;playWhoosh()}if(cutsceneBest==='SR'){drawMeteor(mx-48*Math.sin(t*.004),my,t,'#b861ff',.92);drawMeteor(mx+48*Math.sin(t*.004),my-28,t,'#e8a5ff',.72);for(let i=0;i<3;i++){const a=t*.01+i*2.1;ctx.strokeStyle='#d886ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(mx,my,30+i*12,a,a+1.4);ctx.stroke()}}else if(cutsceneBest==='SSR'){drawMeteor(mx,my,t,'#fff3b0',1.45);ctx.fillStyle='#fff8d8';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(mx,my,45+Math.sin(t*.02)*9,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}else if(cutsceneBest==='SECRET'){drawMeteor(mx,my,t,'#f7f2ff',1.2)}else drawMeteor(mx,my,t,'#52e8ff',.8)}
    if(age>=3400){const centerX=innerWidth*.5,centerY=innerHeight*.5;if(cutsceneBest==='SSR'&&age<4100){drawMeteor(centerX,centerY,t,'#fff7ce',2);const flare=ctx.createRadialGradient(centerX,centerY,2,centerX,centerY,innerWidth*.42);flare.addColorStop(0,'rgba(255,255,240,.9)');flare.addColorStop(1,'rgba(255,198,61,0)');ctx.fillStyle=flare;ctx.fillRect(0,0,innerWidth,innerHeight)}else if(cutsceneBest==='SECRET'){if(!impactDone){impactDone=true;spawnShock(centerX,centerY,'#ffffff');['#ff305b','#ff9d2e','#fff23d','#45ed7b','#37dfff','#4d79ff','#bd4dff'].forEach(color=>{for(let i=0;i<3;i++)spawnBurst(centerX,centerY,color,15,1)});playTone(150,.8,'sine',.16,35)}ctx.save();for(let i=0;i<7;i++){const angle=i*Math.PI*2/7+Math.sin(t*.001)*.08;ctx.strokeStyle=['#ff305b','#ff9d2e','#fff23d','#45ed7b','#37dfff','#4d79ff','#bd4dff'][i];ctx.globalAlpha=.7;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(centerX,centerY);ctx.lineTo(centerX+Math.cos(angle)*innerWidth,centerY+Math.sin(angle)*innerHeight);ctx.stroke();const shardX=centerX+Math.cos(angle)*(age-3400)*.34,shardY=centerY+Math.sin(angle)*(age-3400)*.34;ctx.globalAlpha=Math.max(0,1-(age-3400)/1500);ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(shardX,shardY);ctx.lineTo(shardX+Math.cos(angle+.6)*14,shardY+Math.sin(angle+.6)*14);ctx.lineTo(shardX+Math.cos(angle-.6)*10,shardY+Math.sin(angle-.6)*10);ctx.closePath();ctx.fill()}ctx.restore()}else if(cutsceneBest==='SR'){if(!impactDone)beginImpact();drawMeteor(centerX,centerY,t,'#dba0ff',1)}else if(cutsceneBest==='R'){if(!impactDone)beginImpact();drawMeteor(centerX,centerY,t,'#76f5ff',.72)}else if(cutsceneBest==='SSR'&&age>=4100){if(!impactDone)beginImpact();drawMeteor(centerX,centerY,t,'#fff7ce',1.8)}}}
  function backgroundRenderingPaused(){return lowFxEnabled||!$('#archive-modal').classList.contains('hidden')||!$('#pvp-leaderboard-modal').classList.contains('hidden')||!$('#pvp-modal').classList.contains('hidden')}
  function scheduleFrame(){if(frameScheduled||document.hidden)return;frameScheduled=true;requestAnimationFrame(frame)}
  function frame(t){frameScheduled=false;if(document.hidden){last=0;return}scheduleFrame();if(securityLocked||accountSuspended){last=t;return}if(!last)last=t;frameAccumulator=Math.min(frameAccumulator+Math.min(t-last,.05*1000),FRAME_STEP*3);last=t;if(frameAccumulator<FRAME_STEP)return;const steps=Math.min(3,Math.floor(frameAccumulator/FRAME_STEP)),dt=steps/60;frameAccumulator-=steps*FRAME_STEP;fpsFrames++;fpsTime+=dt;if(fpsTime>=.5){$('#fps').textContent=String(Math.min(60,Math.round(fpsFrames/fpsTime)));fpsFrames=0;fpsTime=0}if(t-lastFarmUiRefresh>=500){lastFarmUiRefresh=t;updateFarmTimers()}updateRaidBattle(t);updateWorldBossBattle(t);
    if(backgroundRenderingPaused()){if(!canvasBackgroundPaused)clearCanvasParticles();canvasBackgroundPaused=true;return}
    canvasBackgroundPaused=false;if(phase!=='cutscene'&&!canvasEffectsMayBeActive)return;ctx.clearRect(0,0,innerWidth,innerHeight);
    if(phase==='cutscene'){drawCutscene(t);if(t-cutsceneStarted>=CUTSCENE_MS)finishCutscene()}
    for(const s of shockPool){if(!s.active)continue;s.life-=dt;if(s.life<=0){s.active=false;continue}s.radius+=s.speed*dt;ctx.globalAlpha=s.life/s.maxLife;ctx.strokeStyle=s.color;ctx.lineWidth=2+s.life*2;ctx.beginPath();ctx.ellipse(s.x,s.y,s.radius,s.radius*.46,0,0,Math.PI*2);ctx.stroke()}
    for(const bolt of boltPool){if(!bolt.active)continue;bolt.life-=dt;if(bolt.life<=0){bolt.active=false;continue}ctx.globalAlpha=bolt.life/bolt.maxLife;ctx.strokeStyle='#f0e2ff';ctx.lineWidth=2;ctx.shadowBlur=15;ctx.shadowColor='#bc7fff';ctx.beginPath();for(let i=0;i<bolt.count;i++)i?ctx.lineTo(bolt.points[i*2],bolt.points[i*2+1]):ctx.moveTo(bolt.points[0],bolt.points[1]);ctx.stroke();ctx.shadowBlur=0}
    for(const p of pool){if(!p.active)continue;p.life-=dt;if(p.life<=0){p.active=false;continue}p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vx*=.985;p.vy*=.985;ctx.globalAlpha=Math.min(1,p.life*2)*(p.life/p.maxLife);ctx.fillStyle=p.color;if(p.kind)ctx.fillRect(p.x,p.y,p.size*.8,p.size*5);else{ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill()}}ctx.globalAlpha=1;canvasEffectsMayBeActive=shockPool.some(effect=>effect.active)||boltPool.some(effect=>effect.active)||pool.some(effect=>effect.active)
  }
  const FRAME_STEP=1000/60;let last=0,fpsFrames=0,fpsTime=0,frameAccumulator=0;
  $('#account-form').addEventListener('submit',accountSubmit);
  $('#account-mode').addEventListener('click',()=>{accountMode=accountMode==='login'?'register':'login';$('#account-submit').textContent=accountMode==='login'?'LOG IN':'CREATE ACCOUNT';$('#account-mode').textContent=accountMode==='login'?'CREATE ACCOUNT':'BACK TO LOG IN';$('#account-password').setAttribute('autocomplete',accountMode==='login'?'current-password':'new-password');accountStatus(accountMode==='login'?'SIGN IN TO YOUR ASTRA ACCOUNT.':'CREATE AN ACCOUNT WITH A UNIQUE USERNAME.')});
  const accountGoogleBtn=$('#account-google');if(accountGoogleBtn)accountGoogleBtn.addEventListener('click',accountGoogleSignIn);
  const accountLinkGoogleBtn=$('#account-link-google');if(accountLinkGoogleBtn)accountLinkGoogleBtn.addEventListener('click',accountLinkGoogle);
  $('#account-import-local').addEventListener('click',cloudImportLocalSave);
  $('#account-import-logout').addEventListener('click',accountLogout);
  $('#account-logout').addEventListener('click',accountLogout);
  $('#account-suspended-logout').addEventListener('click',accountLogout);
  $('#sound-toggle').addEventListener('click',toggleSound);renderSoundToggle();
  $('#low-fx-toggle').addEventListener('click',toggleLowFx);renderLowFxToggle();
  $('#menu-open').addEventListener('click',()=>openModal('menu-modal'));
  $('#summon-nav').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  $('#leaderboard-dock-open').addEventListener('click',openPvpLeaderboard);
  $('.brand').addEventListener('click',adminToggleLogoTrigger);
  document.addEventListener('keydown',event=>{if(event.ctrlKey&&event.shiftKey&&event.altKey&&event.key.toLowerCase()==='a'&&!event.repeat){event.preventDefault();openAdminLogin()}});
  $('#admin-login-form').addEventListener('submit',authenticateAdmin);
  $('#admin-grant-gems').addEventListener('click',()=>commitAdminChange(()=>{state.gems+=10000},'+10,000 Gems granted.'));
  $('#admin-grant-dust').addEventListener('click',()=>commitAdminChange(()=>{state.dust+=5000},'+5,000 Starlight Dust granted.'));
  $('#admin-refill-reset').addEventListener('click',adminRefillAndReset);
  $('#admin-unlock-character').addEventListener('click',adminUnlockCharacter);
  $('#admin-awaken-character').addEventListener('click',adminAwakenCharacter);
  $('#admin-grant-weapon').addEventListener('click',adminGrantSignatureWeapon);
  $('#admin-force-secret').addEventListener('click',()=>toggleAdminForceRarity('SECRET'));
  $('#admin-force-error').addEventListener('click',()=>toggleAdminForceRarity('ERROR'));
  $('#admin-creator-badge').addEventListener('click',adminToggleCreatorBadge);
  $('#cloud-player-refresh').addEventListener('click',refreshCloudPlayers);
  $('#cloud-player-list').addEventListener('click',event=>{const row=event.target.closest('button[data-uid]');if(!row)return;cloudSelectedPlayer=row.dataset.uid;renderCloudPlayerList()});
  $('#cloud-apply-resources').addEventListener('click',cloudEditResources);
  $('#cloud-grant-character').addEventListener('click',()=>manageCloudPlayer('grant-character',{characterId:$('#cloud-character-select').value}));
  $('#cloud-grant-weapon').addEventListener('click',()=>manageCloudPlayer('grant-weapon',{weaponId:$('#cloud-weapon-select').value}));
  $('#cloud-toggle-ban').addEventListener('click',cloudToggleBan);
  $('#cloud-reset-pity').addEventListener('click',()=>manageCloudPlayer('reset-pity'));
  $('#cloud-wipe-save').addEventListener('click',cloudWipeSelected);
  $('#transfer-open').addEventListener('click',()=>{closeModal('menu-modal');exportSaveTransfer();openModal('transfer-modal')});
  $('#save-export-copy').addEventListener('click',async()=>{const code=$('#save-export-code').value;if(!code){exportSaveTransfer()}try{await navigator.clipboard.writeText($('#save-export-code').value);$('#save-transfer-status').textContent='Transfer code copied to clipboard.'}catch(error){$('#save-transfer-status').textContent='Clipboard access unavailable. Select and copy the exported code manually.';console.warn('Could not copy save transfer code:',error)}});
  $('#save-import-button').addEventListener('click',importSaveTransfer);
  $('#save-import-code').addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter')importSaveTransfer()});
  $('#giftcode-open').addEventListener('click',()=>{closeModal('menu-modal');openModal('giftcode-modal');$('#giftcode-input').focus()});
  $('#giftcode-redeem').addEventListener('click',redeemGiftcode);
  $('#giftcode-input').addEventListener('keydown',event=>{if(event.key==='Enter')redeemGiftcode()});
  $('#pvp-open').addEventListener('click',pvpOpenArena);$('#pvp-close').addEventListener('click',pvpCloseArena);
  $('#pvp-leaderboard-open').addEventListener('click',openPvpLeaderboard);$('#pvp-leaderboard-refresh').addEventListener('click',refreshPvpLeaderboard);
  $('#pvp-leaderboard-modal').addEventListener('click',event=>{
    const tab=event.target.closest('button[data-leaderboard-view]');
    if(tab){const view=tab.dataset.leaderboardView;document.querySelectorAll('[data-leaderboard-view]').forEach(button=>{const active=button===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});$('#pvp-leaderboard-ranking-view').classList.toggle('hidden',view!=='ranking');$('#pvp-rank-rewards-view').classList.toggle('hidden',view!=='rewards');if(view==='rewards')renderPvpRankRewards();return}
    const claim=event.target.closest('button[data-rank-reward]');if(claim){claimPvpRankReward(claim.dataset.rankReward);return}
    const player=event.target.closest('button[data-player-uid]');if(player&&!player.disabled)renderShowcaseTeam(player.dataset.playerUid)
  });
  $('#showcase-team-modal').addEventListener('click',event=>{if(event.target===$('#showcase-team-modal'))closeModal('showcase-team-modal')});
  $('#pvp-roster-grid').addEventListener('click',event=>{const card=event.target.closest('button[data-character]');if(card)pvpToggleRosterCharacter(card.dataset.character)});
  $('#pvp-create-room').addEventListener('click',pvpCreateRoom);$('#pvp-join-room').addEventListener('click',pvpJoinRoom);$('#pvp-practice').addEventListener('click',pvpStartPractice);
  $('#pvp-room-input').addEventListener('keydown',event=>{if(event.key==='Enter')pvpJoinRoom()});
  $('#pvp-copy-code').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(pvpArena.roomCode);pvpSetConnectionStatus(`Room code ${pvpArena.roomCode} copied.`)}catch(error){pvpSetConnectionStatus('Clipboard access unavailable. Select and copy the room code manually.');console.warn('Could not copy PvP room code:',error)}});
  $('#pvp-local-team').addEventListener('click',event=>{const card=event.target.closest('button[data-unit-id]');if(!card||card.disabled||!pvpArena.match||pvpArena.match.turnOwner!==pvpArena.localSide)return;pvpArena.activeUnitId=card.dataset.unitId;pvpRenderBattle()});
  $('#pvp-enemy-team').addEventListener('click',event=>{const card=event.target.closest('button[data-unit-id]');if(!card||card.disabled||!pvpArena.match||pvpArena.match.turnOwner!==pvpArena.localSide)return;pvpArena.targetId=card.dataset.unitId;pvpRenderBattle()});
  $('#pvp-basic').addEventListener('click',()=>pvpSubmitAction('basic'));$('#pvp-skill').addEventListener('click',()=>pvpSubmitAction('skill'));$('#pvp-guard').addEventListener('click',()=>pvpSubmitAction('guard'));$('#pvp-ultimate').addEventListener('click',()=>pvpSubmitAction('ultimate'));
  document.querySelectorAll('.pvp-emote').forEach(button=>button.addEventListener('click',()=>pvpSendEmote(Number(button.dataset.emote))));
  document.addEventListener('click',event=>{if(event.target.closest('button')&&!event.target.closest('#sound-toggle,#pull-one,#pull-ten'))playClick()});
  $('#pull-one').addEventListener('click',()=>summon(1));$('#pull-ten').addEventListener('click',()=>summon(10));
  $('#daily-claim').addEventListener('click',claimDaily);$('#farm-open').addEventListener('click',()=>{renderFarm();openModal('rift-modal')});
  $('#expedition-slots').addEventListener('click',event=>{const button=event.target.closest('button[data-character]');if(button)toggleExpeditionCharacter(button.dataset.character)});
  $('#expedition-deploy').addEventListener('click',deployExpedition);$('#expedition-claim').addEventListener('click',claimExpedition);$('#stamina-refill').addEventListener('click',refillStamina);$('#raid-start').addEventListener('click',beginRaid);$('#world-boss-start').addEventListener('click',startWorldBoss);$('#weapon-equip').addEventListener('click',equipWeapon);$('#weapon-refine').addEventListener('click',refineWeapon);
  $('#raid-stage-list').addEventListener('click',event=>{const button=event.target.closest('button[data-stage]');if(!button||button.disabled)return;selectedRaidStage=Number(button.dataset.stage);raidResultMessage='';renderRaidStages();renderRaidSquad();updateFarmTimers()});
  $('#banner-selector').addEventListener('click',e=>{const tab=e.target.closest('[data-banner]');if(tab)selectBanner(tab.dataset.banner)});
  $('#archive-open').addEventListener('click',()=>{renderArchive();openModal('archive-modal')});$('#rates-open').addEventListener('click',()=>{renderBannerRateDetails();openModal('rates-modal')});
  $('#level-up').addEventListener('click',awardLevel);$('#character-upgrade').addEventListener('click',upgradeCharacter);$('#awaken').addEventListener('click',awardAwakening);
  $('#rarity-filters').addEventListener('click',e=>{const b=e.target.closest('[data-rarity]');if(!b)return;activeFilter=b.dataset.rarity;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderArchive()});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));
  document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m){if(m.id==='pvp-modal')pvpCloseArena();else closeModal(m.id)}}));
  $('#reveal-all').addEventListener('click',revealAll);$('#skip-cutscene').addEventListener('click',skipSequence);
  $('#continue').addEventListener('click',finishReveal);$('#secret-close').addEventListener('click',closeSecret);
  $('#secret-overlay').addEventListener('click',e=>{if(!e.target.closest('#secret-close'))closeSecret()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#pvp-leaderboard-modal').classList.contains('hidden'))closeModal('pvp-leaderboard-modal');else if(!$('#pvp-modal').classList.contains('hidden'))pvpCloseArena();else document.querySelectorAll('.modal').forEach(m=>{if(m.id!=='account-modal')m.classList.add('hidden')});clearAdminPassphrase();if(!$('#secret-overlay').classList.contains('hidden'))closeSecret()}});
  window.addEventListener('storage',event=>{if(event.key===DEVICE_REG_KEY){readDeviceReg();return}if(event.key!==SAVE_KEY)return;state=loadState();if(integrityViolation){if(!cloudUser){integrityViolation=false;save()}else integrityViolation=false;showIntegrityWarning()}renderResources();renderPvpRating();if(!$('#rift-modal').classList.contains('hidden'))renderFarm();if(!$('#archive-modal').classList.contains('hidden'))renderArchive();if(inspectingId)renderInspector();if(!$('#pvp-leaderboard-modal').classList.contains('hidden'))renderPvpLeaderboardSelf()});
  initializePortraitMotion();initializeDevToolsProtection();resize();window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;frameAccumulator=0;scheduleFrame()}});renderBanner();renderBannerRateDetails();renderResources();save();if(integrityViolation){integrityViolation=false;showIntegrityWarning()}scheduleFrame();
  window.addEventListener('astra-firebase-ready',initializeFirebaseAccount,{once:true});
})();
