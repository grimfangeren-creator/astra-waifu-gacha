(() => {
  const W=512,H=640;
  const hairTones=['#a6d9ff','#ffc49e','#d4afff','#ffca71','#83e1d3','#e6a9c5','#a8b7ff','#bdeaa7'];
  const eyeTones=['#71e6ff','#ffd36c','#e2a4ff','#89ffc4','#ff829e','#a6b0ff'];
  const outfits={
    R:['#183963','#24505b','#28476f','#68405f','#303c72','#304d60'],
    SR:['#39234e','#512950','#382c68','#24475a','#51385d'],
    SSR:['#534216','#514327','#49345d','#6a3d22']
  };
  const elementColors={Tech:'#52dfff',Wind:'#93ffd0',Water:'#66aaff',Fire:'#ff795a',Lunar:'#e6c6ff',Metal:'#b6c4df',Shadow:'#bd91ff',Time:'#73d6ff',Ice:'#b7f5ff',Radiance:'#ffe998',Abyss:'#af83ff'};
  const configurations=[
    {hair:0,eyes:0,shape:0,element:0},{hair:1,eyes:1,shape:1,element:1},{hair:2,eyes:0,shape:2,element:2},{hair:3,eyes:2,shape:3,element:3},{hair:4,eyes:3,shape:4,element:4},{hair:5,eyes:0,shape:5,element:5},
    {hair:6,eyes:4,shape:6,element:6},{hair:2,eyes:5,shape:7,element:7},{hair:3,eyes:1,shape:8,element:3},{hair:0,eyes:3,shape:9,element:0},{hair:7,eyes:5,shape:10,element:4},
    {hair:0,eyes:0,shape:11,element:2},{hair:5,eyes:3,shape:12,element:4},{hair:2,eyes:4,shape:13,element:6},{hair:3,eyes:1,shape:14,element:3}
  ];
  const motifs=['✧','❋','◇','✦','☾','✳','◈','⌘','⚔','⌬','☼','❄','✴','♢','☀'];
  function drawPortrait(c,index) {
    const canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    const x=canvas.getContext('2d',{alpha:false});
    const conf=configurations[index],color=c.color,elementColor=elementColors[c.element]||color,hair=hairTones[conf.hair],eye=eyeTones[conf.eyes];
    const tier=c.rarity;
    const bg=x.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,tier==='SSR'?'#27223b':tier==='SR'?'#201a35':'#142039');
    bg.addColorStop(.48,color+'64');bg.addColorStop(1,'#080b16');
    x.fillStyle=bg;x.fillRect(0,0,W,H);
    drawAtmosphere(x,index,color,elementColor);
    const halo=x.createRadialGradient(256,245,20,256,245,290);
    halo.addColorStop(0,color+'66');halo.addColorStop(1,color+'00');
    x.fillStyle=halo;x.fillRect(0,0,W,H);

    x.save();x.globalAlpha=.22;x.strokeStyle=color;x.lineWidth=1;
    for(let i=0;i<4;i++){x.beginPath();x.arc(256,277,100+i*43,0,Math.PI*2);x.stroke()}
    for(let i=0;i<10;i++){const a=i*Math.PI/5;x.beginPath();x.moveTo(256+Math.cos(a)*188,277+Math.sin(a)*188);x.lineTo(256+Math.cos(a)*224,277+Math.sin(a)*224);x.stroke()}
    x.restore();
    for(let i=0;i<24;i++){const px=(i*173+index*61)%W,py=(i*109+index*83)%H,r=(i%3)+1;x.globalAlpha=.22+(i%4)*.1;x.fillStyle=i%2?'#ffffff':color;x.beginPath();x.arc(px,py,r,0,Math.PI*2);x.fill()}
    x.globalAlpha=1;
    if(tier==='SSR')drawWings(x,index,color);
    drawMagic(x,index,elementColor,tier);
    drawOutfit(x,index,color,tier);
    drawNeck(x);
    drawHairBack(x,hair,index);
    drawFace(x);
    drawEyes(x,eye,index);
    drawHairFront(x,hair,index,color);
    drawAccessories(x,index,color,tier);
    drawForeground(x,color,index,tier);
    drawCardFrame(x,color,elementColor,tier);
    return canvas.toDataURL('image/webp',.94);
  }
  function drawAtmosphere(x,index,color,elementColor){
    x.save();
    const key=x.createLinearGradient(0,0,W,H);key.addColorStop(0,elementColor+'34');key.addColorStop(.4,'#ffffff00');key.addColorStop(1,color+'50');
    x.globalAlpha=.72;x.fillStyle=key;x.fillRect(0,0,W,H);
    for(let i=0;i<5;i++){
      const px=38+i*112,flare=x.createRadialGradient(px,95+i%2*92,2,px,95+i%2*92,150);
      flare.addColorStop(0,elementColor+'45');flare.addColorStop(.28,color+'20');flare.addColorStop(1,'#080b1600');
      x.globalAlpha=.48;x.fillStyle=flare;x.fillRect(px-150,0,300,390);
    }
    x.globalAlpha=.18;x.strokeStyle=elementColor;x.lineWidth=1;
    for(let i=0;i<7;i++){const y=55+i*58;x.beginPath();x.moveTo(0,y);x.lineTo(W,y+Math.sin(index+i)*22);x.stroke()}
    for(let i=0;i<30;i++){
      const px=(i*173+index*47)%W,py=(i*97+index*131)%H,r=2+(i%5)*1.6;
      x.globalAlpha=.1+(i%4)*.045;x.fillStyle=i%3===0?'#fff':elementColor;x.beginPath();x.arc(px,py,r,0,Math.PI*2);x.fill();
    }
    const vignette=x.createRadialGradient(256,265,165,256,265,405);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#02040bd9');
    x.globalAlpha=1;x.fillStyle=vignette;x.fillRect(0,0,W,H);x.restore();
  }
  function drawWings(x,index,color){
    const hue=index===12?'#fff0bd':'#ffe38b';x.save();x.shadowColor=color;x.shadowBlur=23;
    for(let side of [-1,1]){
      x.save();x.translate(256,242);x.scale(side,1);const g=x.createLinearGradient(0,-120,160,50);g.addColorStop(0,hue+'e0');g.addColorStop(.55,color+'88');g.addColorStop(1,color+'00');x.fillStyle=g;
      x.beginPath();x.moveTo(62,-5);x.bezierCurveTo(145,-133,190,-112,205,-169);x.bezierCurveTo(221,-89,173,-49,133,-34);x.bezierCurveTo(190,-61,195,-21,184,6);x.bezierCurveTo(149,-3,121,7,93,33);x.closePath();x.fill();
      for(let j=0;j<4;j++){x.globalAlpha=.55;x.strokeStyle='#fff4c4';x.lineWidth=2;x.beginPath();x.moveTo(92+j*7,-j*8);x.quadraticCurveTo(154-j*9,-70-j*7,190-j*8,-128+j*14);x.stroke()}x.restore()
    }x.restore();
  }
  function drawMagic(x,index,color,tier){
    x.save();x.translate(256,293);x.strokeStyle=color;x.globalAlpha=tier==='SSR'?.9:.55;x.shadowColor=color;x.shadowBlur=12;x.lineWidth=2;
    x.beginPath();x.arc(0,0,tier==='SSR'?174:153,0,Math.PI*2);x.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4;x.save();x.rotate(a);x.strokeRect(-8,-173,16,16);x.beginPath();x.moveTo(0,-151);x.lineTo(0,-126);x.stroke();x.restore()}
    x.globalAlpha=.8;x.font='24px serif';x.textAlign='center';x.fillText(motifs[index],0,-191);x.restore();
  }
  function drawOutfit(x,index,color,tier){
    const base=outfits[tier][index%outfits[tier].length],g=x.createLinearGradient(50,350,460,610);g.addColorStop(0,'#101626');g.addColorStop(.4,base);g.addColorStop(1,'#101321');
    x.fillStyle=g;x.beginPath();x.moveTo(175,347);x.lineTo(128,367);x.bezierCurveTo(61,395,39,491,18,640);x.lineTo(494,640);x.bezierCurveTo(472,491,451,395,384,367);x.lineTo(337,347);x.lineTo(256,411);x.closePath();x.fill();
    x.strokeStyle=color;x.globalAlpha=.8;x.lineWidth=tier==='SSR'?5:3;x.beginPath();x.moveTo(116,406);x.quadraticCurveTo(250,451,396,406);x.stroke();
    x.fillStyle=tier==='SSR'?'#f4ce69':color;x.beginPath();x.moveTo(214,373);x.lineTo(256,415);x.lineTo(298,373);x.lineTo(276,452);x.lineTo(256,475);x.lineTo(236,452);x.closePath();x.fill();
    x.fillStyle='#f8e9ba';x.beginPath();x.moveTo(242,421);x.lineTo(256,442);x.lineTo(270,421);x.lineTo(264,488);x.lineTo(256,501);x.lineTo(248,488);x.closePath();x.fill();
    x.strokeStyle='#ffffff44';x.lineWidth=2;x.beginPath();x.moveTo(62,526);x.quadraticCurveTo(250,496,450,535);x.stroke();
    x.save();x.globalAlpha=.48;x.strokeStyle='#fff4dc';x.lineWidth=2;
    for(let i=0;i<5;i++){x.beginPath();x.moveTo(118+i*17,416+i*8);x.quadraticCurveTo(155+i*20,454+i*7,180+i*19,505+i*4);x.stroke()}
    x.restore();
    if(index===5||index===8||index===11){x.strokeStyle=tier==='SSR'?'#f4d276':'#d9e7ff';x.lineWidth=12;x.beginPath();x.moveTo(120,395);x.lineTo(89,553);x.moveTo(389,395);x.lineTo(424,550);x.stroke();x.lineWidth=2;x.strokeStyle='#fff9';for(let j=0;j<5;j++){x.beginPath();x.moveTo(78+j*5,450);x.lineTo(104+j*5,451);x.stroke()}}
    x.globalAlpha=1;
  }
  function drawNeck(x){
    x.fillStyle='#edbdad';x.beginPath();x.moveTo(221,310);x.lineTo(221,376);x.quadraticCurveTo(256,404,291,376);x.lineTo(291,310);x.closePath();x.fill();
    x.fillStyle='#d99590';x.beginPath();x.moveTo(222,350);x.quadraticCurveTo(256,380,290,350);x.lineTo(291,378);x.quadraticCurveTo(255,404,221,378);x.closePath();x.fill();
  }
  function drawHairBack(x,hair,index){
    const length=index>=11?275:index>=6?249:222;
    const g=x.createLinearGradient(104,100,402,420);g.addColorStop(0,'#fff4d8');g.addColorStop(.16,hair);g.addColorStop(.53,hair);g.addColorStop(.8,shade(hair,-45));g.addColorStop(1,shade(hair,18));
    x.fillStyle=g;x.beginPath();x.moveTo(151,192);x.quadraticCurveTo(106,45,250,57);x.quadraticCurveTo(410,41,372,208);x.lineTo(409,length+140);x.quadraticCurveTo(357,length+105,344,270);x.lineTo(330,370);x.quadraticCurveTo(285,329,301,230);x.lineTo(177,239);x.quadraticCurveTo(176,336,139,371);x.quadraticCurveTo(141,297,102,252);x.closePath();x.fill();
    x.save();x.globalAlpha=.24;x.strokeStyle='#fff';x.lineWidth=3;for(let i=0;i<8;i++){x.beginPath();x.moveTo(140+i*28,98+i%3*9);x.bezierCurveTo(105+i*24,170,155+i*20,263,124+i*29,length+120);x.stroke()}x.restore();
  }
  function drawFace(x){
    const g=x.createLinearGradient(172,155,345,340);g.addColorStop(0,'#fff0df');g.addColorStop(.7,'#f2cabb');g.addColorStop(1,'#d99799');
    x.fillStyle=g;x.beginPath();x.moveTo(166,163);x.quadraticCurveTo(256,102,347,163);x.lineTo(339,261);x.quadraticCurveTo(329,341,256,352);x.quadraticCurveTo(183,341,173,261);x.closePath();x.fill();
    x.fillStyle='#db9394';x.globalAlpha=.22;x.beginPath();x.ellipse(196,278,21,11,-.2,0,Math.PI*2);x.ellipse(316,278,21,11,.2,0,Math.PI*2);x.fill();x.globalAlpha=1;
    const cheek=x.createRadialGradient(256,269,8,256,269,110);cheek.addColorStop(0,'#fff6e82a');cheek.addColorStop(1,'#a34e6900');x.fillStyle=cheek;x.beginPath();x.ellipse(256,265,87,74,0,0,Math.PI*2);x.fill();
    x.save();x.globalAlpha=.25;x.fillStyle='#8c4e67';x.beginPath();x.ellipse(181,242,14,39,-.3,0,Math.PI*2);x.ellipse(331,242,14,39,.3,0,Math.PI*2);x.fill();x.restore();
    x.strokeStyle='#be777a';x.lineWidth=2;x.beginPath();x.moveTo(255,245);x.quadraticCurveTo(248,268,258,268);x.stroke();
    x.strokeStyle='#a85469';x.lineWidth=2.5;x.beginPath();x.moveTo(244,291);x.quadraticCurveTo(257,300,271,290);x.stroke();
  }
  function drawEyes(x,eye,index){
    for(const cx of [214,298]){
      x.save();x.shadowColor=eye;x.shadowBlur=22;x.globalAlpha=.7;x.fillStyle=eye;x.beginPath();x.ellipse(cx,237,26,18,0,0,Math.PI*2);x.fill();x.restore();
      const g=x.createRadialGradient(cx,237,2,cx,237,23);g.addColorStop(0,'#fff');g.addColorStop(.22,eye);g.addColorStop(.58,shade(eye,-40));g.addColorStop(1,'#14152a');
      x.fillStyle='#fff1e8';x.beginPath();x.ellipse(cx,237,25,17,0,0,Math.PI*2);x.fill();
      x.fillStyle=g;x.beginPath();x.ellipse(cx,238,17,14,0,0,Math.PI*2);x.fill();
      x.fillStyle='#131321';x.beginPath();x.ellipse(cx,239,6,12,0,0,Math.PI*2);x.fill();
      x.fillStyle='#fff';x.beginPath();x.arc(cx-5,232,4.2,0,Math.PI*2);x.arc(cx+5,244,2,0,Math.PI*2);x.fill();
      x.save();x.globalAlpha=.75;x.strokeStyle='#fff';x.lineWidth=1;x.beginPath();x.arc(cx,238,11,-Math.PI*.78,-Math.PI*.2);x.stroke();x.restore();
      x.strokeStyle=shade(eye,-55);x.lineWidth=5;x.beginPath();x.moveTo(cx-27,222);x.quadraticCurveTo(cx,205,cx+26,222);x.stroke();
      x.strokeStyle='#543a50';x.lineWidth=2;x.beginPath();x.moveTo(cx-21,216);x.lineTo(cx-30,208);x.moveTo(cx+17,215);x.lineTo(cx+23,207);x.stroke();
    }
    x.strokeStyle='#ffffff55';x.lineWidth=1;x.beginPath();x.moveTo(192,257);x.lineTo(235,257);x.moveTo(277,257);x.lineTo(320,257);x.stroke();
    if(index===2||index===9){x.strokeStyle='#80eaff';x.shadowColor='#69dfff';x.shadowBlur=14;x.lineWidth=2;x.beginPath();x.arc(214,237,25,Math.PI,Math.PI*2);x.stroke();x.shadowBlur=0}
  }
  function drawHairFront(x,hair,index,color){
    const g=x.createLinearGradient(140,90,361,250);g.addColorStop(0,'#fff2dc');g.addColorStop(.2,hair);g.addColorStop(.68,hair);g.addColorStop(1,shade(hair,-36));
    x.fillStyle=g;x.beginPath();x.moveTo(151,216);x.quadraticCurveTo(121,87,231,69);x.quadraticCurveTo(322,37,365,120);x.quadraticCurveTo(335,121,320,154);x.quadraticCurveTo(280,142,258,111);x.quadraticCurveTo(226,162,165,179);x.lineTo(170,251);x.quadraticCurveTo(143,240,151,216);x.fill();
    x.beginPath();x.moveTo(326,131);x.quadraticCurveTo(365,116,363,192);x.lineTo(354,263);x.quadraticCurveTo(339,234,329,222);x.fill();
    x.save();x.globalAlpha=.5;x.strokeStyle='#fff6e8';x.lineWidth=3;for(let i=0;i<5;i++){x.beginPath();x.moveTo(174+i*22,126-i*6);x.quadraticCurveTo(226+i*7,117+i*9,281+i*12,74+i*5);x.stroke()}x.restore();
    x.strokeStyle=color;x.globalAlpha=.7;x.lineWidth=2;x.beginPath();x.moveTo(170,175);x.quadraticCurveTo(227,152,258,111);x.stroke();x.globalAlpha=1;
    if(index===1||index===6||index===12){x.fillStyle=hair;x.beginPath();x.moveTo(183,105);x.lineTo(163,49);x.lineTo(222,91);x.fill();x.beginPath();x.moveTo(309,93);x.lineTo(342,43);x.lineTo(342,118);x.fill()}
  }
  function drawAccessories(x,index,color,tier){
    x.save();x.shadowColor=color;x.shadowBlur=14;x.fillStyle=tier==='SSR'?'#ffe7a0':color;
    x.beginPath();x.arc(256,75,tier==='SSR'?52:35,Math.PI,Math.PI*2);x.strokeStyle=x.fillStyle;x.lineWidth=tier==='SSR'?5:3;x.stroke();
    if(tier==='SSR'){for(let i=0;i<9;i++){const a=Math.PI+(i*Math.PI/8);x.beginPath();x.arc(256+Math.cos(a)*55,75+Math.sin(a)*55,3+(i%3),0,Math.PI*2);x.fill()}}
    x.fillStyle='#ffe8a6';x.beginPath();x.arc(180,281,4,0,Math.PI*2);x.arc(333,281,4,0,Math.PI*2);x.fill();
    if(index===0||index===4||index===7||index===10){x.strokeStyle=color;x.lineWidth=3;x.beginPath();x.arc(256,84,66,Math.PI*1.08,Math.PI*1.92);x.stroke();for(let i=0;i<3;i++){x.beginPath();x.arc(256+(i-1)*35,18,3,0,Math.PI*2);x.fill()}}
    x.restore();
  }
  function drawForeground(x,color,index,tier){
    x.save();x.globalAlpha=.8;x.strokeStyle=color;x.lineWidth=2;
    for(let i=0;i<3;i++){const px=55+i*194,py=429+(i%2)*52;x.beginPath();x.moveTo(px,py-22);x.lineTo(px+9,py);x.lineTo(px,py+22);x.lineTo(px-9,py);x.closePath();x.stroke()}
    x.restore();
    const g=x.createLinearGradient(0,530,0,H);g.addColorStop(0,'#080b16cc');g.addColorStop(1,'#080b16');x.fillStyle=g;x.fillRect(0,526,W,114);
    x.fillStyle=color;x.globalAlpha=.9;x.fillRect(25,533,4,83);x.globalAlpha=1;
    x.fillStyle='#eef1ff';x.font='500 15px monospace';x.letterSpacing='3px';x.fillText(`${tier}   /   ${String(index+1).padStart(2,'0')}`,43,557);
    x.strokeStyle=color+'88';x.lineWidth=1;x.beginPath();x.moveTo(43,573);x.lineTo(469,573);x.stroke();
    x.fillStyle='#b8b8ce';x.font='12px sans-serif';x.letterSpacing='1px';x.fillText('ELEMENT  /  '+indexElement(index).toUpperCase(),44,598);
    x.fillStyle=color;x.font='20px serif';x.textAlign='right';x.fillText(motifs[index],468,605);x.textAlign='left';
  }
  function drawCardFrame(x,color,elementColor,tier){
    const accent=tier==='SSR'?'#ffe9a3':elementColor;
    x.save();x.lineWidth=tier==='SSR'?4:3;x.strokeStyle=accent;x.globalAlpha=.85;x.strokeRect(7,7,W-14,H-14);
    x.globalAlpha=.42;x.lineWidth=1;x.strokeStyle='#ffffff';x.strokeRect(14,14,W-28,H-28);
    x.globalAlpha=.95;x.fillStyle=accent;
    for(const [px,py,sx,sy] of [[19,19,1,1],[W-19,19,-1,1],[19,H-19,1,-1],[W-19,H-19,-1,-1]]){
      x.beginPath();x.moveTo(px,py);x.lineTo(px+sx*28,py);x.lineTo(px+sx*28,py+sy*3);x.lineTo(px+sx*3,py+sy*3);x.lineTo(px+sx*3,py+sy*28);x.lineTo(px,py+sy*28);x.closePath();x.fill();
    }
    x.globalAlpha=.38;x.fillStyle=accent;
    for(let i=0;i<7;i++){const py=38+i*85;x.fillRect(13,py,3,i%2?18:28);x.fillRect(W-16,py+22,3,i%2?28:18)}
    x.restore();
  }
  function indexElement(index){return window.GACHA_DATA.characters[index].element}
  function shade(hex,amount){const n=parseInt(hex.slice(1),16),r=Math.max(0,Math.min(255,(n>>16)+amount)),g=Math.max(0,Math.min(255,((n>>8)&255)+amount)),b=Math.max(0,Math.min(255,(n&255)+amount));return `rgb(${r},${g},${b})`}
  function deepFreeze(value){if(!value||typeof value!=='object'||Object.isFrozen(value))return value;Object.freeze(value);for(const key of Object.keys(value))deepFreeze(value[key]);return value}
  function generate(){const generated=window.GACHA_DATA.characters.filter(c=>c.rarity==='R'||c.rarity==='SR'||c.rarity==='SSR');for(let i=0;i<generated.length;i++)generated[i].image=drawPortrait(generated[i],i);deepFreeze(window.GACHA_DATA);Object.defineProperty(window,'GACHA_DATA',{value:window.GACHA_DATA,writable:false,configurable:false,enumerable:true})}
  generate();
})();
