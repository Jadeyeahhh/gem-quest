(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas?.getContext("2d");
  const hud = document.getElementById("hud");
  if (!canvas || !ctx) return;

  const W = canvas.width, H = canvas.height;
  const keys = new Set();
  const names = ["Bloom Gem", "Moon Gem", "Sun Gem"];
  const powers = ["Bloom Burst", "Moonbeam", "Starflare"];
  const gemColors = ["#ff63ac", "#77e7ff", "#ffd34e"];
  const stages = [
    { name:"Daisy Meadow", width:1450, sky:["#72d5ff","#dcf7dc"], gem:[1110,350], platforms:[[0,490,1450,50],[210,405,150,20],[440,335,150,20],[680,415,170,20],[900,345,150,20],[1150,415,170,20]], enemies:[[555,458],[985,458]] },
    { name:"Moonlit Cavern", width:1550, sky:["#262454","#8170b4"], gem:[1240,270], platforms:[[0,490,1550,50],[180,395,160,20],[410,320,160,20],[660,405,170,20],[910,315,160,20],[1170,355,180,20]], enemies:[[520,458],[835,458],[1080,458]] },
    { name:"Emberwood", width:1600, sky:["#543052","#f0a16c"], gem:[1320,260], platforms:[[0,490,1600,50],[200,405,170,20],[460,330,170,20],[730,410,170,20],[1000,320,170,20],[1270,355,170,20]], enemies:[[570,458],[875,458],[1125,458]] }
  ];
  let state="title", stageIndex=0, cameraX=0, lastTime=0, scenePage=0, sceneClock=0;
  let player, enemies=[], gem=null, boss=null, gemsOwned=0, attackCooldown=0, message="", messageTimer=0, particles=[];

  function loadStage(i) {
    stageIndex=i; const s=stages[i];
    player={x:65,y:430,w:34,h:48,vx:0,vy:0,speed:4.2,facing:1,onGround:false,health:4,invulnerable:0};
    enemies=s.enemies.map(([x,y],i)=>({x,y,startX:x,dir:i%2?-1:1,w:34,h:32,alive:true}));
    gem={x:s.gem[0],y:s.gem[1],taken:false}; boss=null; cameraX=0; particles=[];
  }
  function loadBoss() {
    stageIndex=3; player={x:110,y:430,w:34,h:48,vx:0,vy:0,speed:4.2,facing:1,onGround:false,health:5,invulnerable:0};
    enemies=[];gem=null;boss={x:745,y:405,w:86,h:82,hp:8,maxHp:8,wait:70,flash:0};cameraX=0;particles=[];
  }
  function beginScene(type) { state=type;scenePage=0;sceneClock=0;keys.clear(); }
  function startStory() { gemsOwned=0;beginScene("intro"); }
  function startStage(i) { loadStage(i);state="playing";say("Find the "+names[i]+"!"); }
  function say(text) { message=text;messageTimer=145; }
  function advanceScene() {
    if(state==="intro") { if(scenePage<2){scenePage++;sceneClock=0;}else startStage(0); }
    else if(state==="transition") { if(stageIndex<2) startStage(stageIndex+1); else { loadBoss();beginScene("bossIntro"); } }
    else if(state==="bossIntro") { if(scenePage<1){scenePage++;sceneClock=0;}else {state="bossfight";say("Use ATTACK / X when close!");} }
    else if(state==="ending") { if(scenePage<2){scenePage++;sceneClock=0;}else state="complete"; }
    else if(state==="complete") { state="title"; }
  }
  function intersects(a,b) { return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y; }
  function burst(x,y,color,n=16) { for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-.8)*5,life:38+Math.random()*22,color,size:2+Math.random()*4}); }

  function update(dt) {
    const scale=Math.min(dt/16.67,2);
    if(["intro","transition","bossIntro","ending"].includes(state)) { sceneClock+=dt; if(sceneClock>14000)advanceScene();return; }
    if(state!=="playing"&&state!=="bossfight")return;
    const final=state==="bossfight", s=final?{width:1050,platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]}:stages[stageIndex];
    attackCooldown=Math.max(0,attackCooldown-scale);messageTimer=Math.max(0,messageTimer-scale);
    player.invulnerable=Math.max(0,player.invulnerable-scale);if(boss)boss.flash=Math.max(0,boss.flash-scale);
    particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx*scale;p.y+=p.vy*scale;p.vy+=.12*scale;p.life-=scale;}
    const left=keys.has("ArrowLeft")||keys.has("a")||keys.has("A"),right=keys.has("ArrowRight")||keys.has("d")||keys.has("D");
    player.vx=((right?1:0)-(left?1:0))*player.speed*scale;if(player.vx)player.facing=Math.sign(player.vx);
    player.x=Math.max(0,Math.min(s.width-player.w,player.x+player.vx));player.vy+=.58*scale;
    const oldBottom=player.y+player.h;player.y+=player.vy*scale;player.onGround=false;
    for(const p of s.platforms)if(player.vy>=0&&oldBottom<=p[1]+4&&player.y+player.h>=p[1]&&player.x+player.w>p[0]&&player.x<p[0]+p[2]){player.y=p[1]-player.h;player.vy=0;player.onGround=true;}
    if(player.y>H+80){hurt(true);}
    for(const e of enemies)if(e.alive){e.x+=e.dir*1.1*scale;if(Math.abs(e.x-e.startX)>70)e.dir*=-1;if(intersects(player,e)&&player.invulnerable<=0)hurt(false);}
    if(!final&&gem&&!gem.taken&&intersects(player,{x:gem.x-16,y:gem.y-16,w:32,h:32})){gem.taken=true;gemsOwned=stageIndex+1;burst(gem.x,gem.y,gemColors[stageIndex],30);say(powers[stageIndex]+" restored!");}
    if(!final&&gem?.taken&&player.x>s.width-88)beginScene("transition");
    if(final&&boss&&boss.hp>0){
      const dx=player.x+player.w/2-(boss.x+boss.w/2);if(Math.abs(dx)>95)boss.x+=Math.sign(dx)*.8*scale;boss.x=Math.max(565,Math.min(920,boss.x));
      boss.wait-=scale;if(boss.wait<=0){boss.wait=100;if(Math.abs(dx)<245&&player.invulnerable<=0){hurt(false);say("Shadow magic! Keep moving!");}}
      if(intersects(player,boss)&&player.invulnerable<=0)hurt(false);
      if(boss.hp<=0){burst(boss.x+40,boss.y+30,"#ffe275",70);beginScene("ending");}
    }
    cameraX=Math.max(0,Math.min(s.width-W,player.x-W*.36));
  }
  function hurt(fall) {
    player.health--;player.invulnerable=85;player.vy=fall?0:-7;
    if(fall){player.x=Math.max(25,player.x-130);player.y=390;}
    if(player.health<=0){if(state==="bossfight"){loadBoss();beginScene("bossIntro");}else{loadStage(stageIndex);say("Try that section again!");}}
    else if(!fall)say("Ouch! Hearts left: "+player.health);
  }
  function attack() {
    if((state!=="playing"&&state!=="bossfight")||attackCooldown>0)return;
    attackCooldown=22;const box={x:player.facing>0?player.x+player.w:player.x-60,y:player.y-5,w:60,h:player.h+10};
    for(const e of enemies)if(e.alive&&intersects(box,e)){e.alive=false;burst(e.x+16,e.y+12,"#a6ffd0",16);}
    if(state==="bossfight"&&boss?.hp>0&&intersects(box,boss)){boss.hp--;boss.flash=12;burst(boss.x+42,boss.y+34,gemColors[(8-boss.hp)%3],20);say(boss.hp?"A restored power hits the Queen!":"The shadow crown is shattered!");}
  }

  function drawGirl(x,y,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.shadowColor="#36234d66";ctx.shadowBlur=8;ctx.shadowOffsetY=4;
    let g=ctx.createLinearGradient(0,0,35,48);g.addColorStop(0,"#a65ac8");g.addColorStop(1,"#552b85");ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(6,7);ctx.bezierCurveTo(-9,12,-2,37,2,49);ctx.quadraticCurveTo(13,42,15,32);ctx.lineTo(32,40);ctx.quadraticCurveTo(43,27,31,9);ctx.closePath();ctx.fill();
    g=ctx.createRadialGradient(14,9,2,18,14,16);g.addColorStop(0,"#ffe0c5");g.addColorStop(1,"#f6ae91");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(18,14,12,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#743b9f";ctx.beginPath();ctx.moveTo(6,12);ctx.quadraticCurveTo(8,-5,24,3);ctx.quadraticCurveTo(34,8,28,17);ctx.quadraticCurveTo(22,9,17,8);ctx.quadraticCurveTo(12,15,6,16);ctx.fill();ctx.shadowColor="transparent";
    ctx.fillStyle="#312347";ctx.beginPath();ctx.ellipse(22,14,1.7,2.4,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#a94f66";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(20,19,4,.2,1.1);ctx.stroke();
    const gold=ctx.createLinearGradient(9,0,27,7);gold.addColorStop(0,"#fff08a");gold.addColorStop(.5,"#ffbf35");gold.addColorStop(1,"#e58c28");ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(8,5);ctx.lineTo(10,-5);ctx.lineTo(17,1);ctx.lineTo(22,-7);ctx.lineTo(26,3);ctx.lineTo(29,-2);ctx.lineTo(29,8);ctx.closePath();ctx.fill();
    g=ctx.createLinearGradient(2,23,33,48);g.addColorStop(0,"#ff91c4");g.addColorStop(.5,"#f0529c");g.addColorStop(1,"#c93482");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(9,25);ctx.quadraticCurveTo(18,29,28,24);ctx.quadraticCurveTo(31,35,36,47);ctx.quadraticCurveTo(19,51,0,47);ctx.quadraticCurveTo(5,36,9,25);ctx.fill();
    ctx.fillStyle="#ffe7f3";ctx.beginPath();ctx.moveTo(6,43);ctx.quadraticCurveTo(18,47,32,42);ctx.lineTo(36,47);ctx.quadraticCurveTo(18,53,0,48);ctx.fill();ctx.fillStyle="#ffdc54";ctx.beginPath();ctx.arc(18,31,3,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#f6bc9d";ctx.lineWidth=5;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(8,29);ctx.lineTo(1,38);ctx.moveTo(29,29);ctx.lineTo(35,36);ctx.stroke();ctx.fillStyle="#7e4fbd";ctx.beginPath();ctx.ellipse(8,49,6,3,0,0,Math.PI*2);ctx.ellipse(27,49,6,3,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawQueen(x,y,scale=1,soft=false) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.shadowColor="#21112a88";ctx.shadowBlur=16;ctx.shadowOffsetY=6;
    const cloak=ctx.createLinearGradient(5,7,78,78);cloak.addColorStop(0,soft?"#b99cbf":"#713982");cloak.addColorStop(.5,soft?"#8e739f":"#38234e");cloak.addColorStop(1,soft?"#d0b4cf":"#201b3d");ctx.fillStyle=cloak;
    ctx.beginPath();ctx.moveTo(19,25);ctx.quadraticCurveTo(40,8,63,26);ctx.lineTo(83,78);ctx.quadraticCurveTo(43,66,2,78);ctx.closePath();ctx.fill();ctx.fillStyle="#e4c3f1";ctx.beginPath();ctx.ellipse(42,34,25,26,0,0,Math.PI*2);ctx.fill();
    const face=ctx.createLinearGradient(26,15,55,49);face.addColorStop(0,"#f6d5ca");face.addColorStop(1,"#ce9abd");ctx.fillStyle=face;ctx.beginPath();ctx.ellipse(42,36,17,19,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#382044";ctx.beginPath();ctx.arc(36,35,2,0,Math.PI*2);ctx.arc(49,35,2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#3c234f";ctx.beginPath();ctx.moveTo(25,17);ctx.lineTo(22,-2);ctx.lineTo(39,12);ctx.lineTo(48,-8);ctx.lineTo(55,13);ctx.lineTo(66,1);ctx.lineTo(61,21);ctx.closePath();ctx.fill();ctx.fillStyle="#d874f5";ctx.shadowColor="#fa58cb";ctx.shadowBlur=9;ctx.beginPath();ctx.arc(45,12,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawGem(x,y,color,size=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.shadowColor=color;ctx.shadowBlur=24;const g=ctx.createLinearGradient(-14,-18,14,18);g.addColorStop(0,"#fff");g.addColorStop(.3,color);g.addColorStop(1,"#8052bd");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(14,-7);ctx.lineTo(11,10);ctx.lineTo(0,18);ctx.lineTo(-11,10);ctx.lineTo(-14,-7);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#ffffffbb";ctx.beginPath();ctx.moveTo(-8,-7);ctx.lineTo(-1,-13);ctx.lineTo(-2,3);ctx.closePath();ctx.fill();ctx.restore();
  }
  function background(colors,scroll=0) {
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    for(let i=0;i<24;i++){let x=((i*137-scroll*.15)%(W+80)+W+80)%(W+80)-40,y=30+(i*71)%300;ctx.fillStyle=i%3?"#ffffff65":"#fff1a855";ctx.beginPath();ctx.arc(x,y,1+i%3,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle="#ffffff28";ctx.beginPath();ctx.moveTo(0,400);for(let x=0;x<W+50;x+=50)ctx.quadraticCurveTo(x+25,335+Math.sin((x+scroll*.2)/85)*24,x+50,400);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
  }
  function platform(p,idx) {
    let x=p[0],y=p[1],w=p[2],h=p[3];ctx.save();ctx.shadowColor="#34244355";ctx.shadowBlur=9;ctx.shadowOffsetY=5;
    let g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,["#a98054","#a995e2","#da8262"][Math.min(idx,2)]);g.addColorStop(1,["#76543d","#63529b","#914a48"][Math.min(idx,2)]);ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y,w,h,7);ctx.fill();ctx.shadowColor="transparent";
    g=ctx.createLinearGradient(0,y-6,0,y+8);g.addColorStop(0,"#d8f6a0");g.addColorStop(1,["#56b86a","#6fd39b","#c76c58"][Math.min(idx,2)]);ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y-5,w,13,6);ctx.fill();ctx.fillStyle="#ffffff30";ctx.fillRect(x+8,y+12,Math.max(0,w-16),3);ctx.restore();
  }
  function drawEnemy(e) {ctx.save();let g=ctx.createLinearGradient(e.x,e.y,e.x,e.y+32);g.addColorStop(0,"#b4ffd0");g.addColorStop(1,"#43a87b");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(e.x+17,e.y+17,18,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.ellipse(e.x+11,e.y+13,4,5,0,0,Math.PI*2);ctx.ellipse(e.x+23,e.y+13,4,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#33445a";ctx.beginPath();ctx.arc(e.x+12,e.y+14,1.8,0,Math.PI*2);ctx.arc(e.x+24,e.y+14,1.8,0,Math.PI*2);ctx.fill();ctx.restore();}
  function drawPortal(x,y,open) {ctx.save();ctx.shadowColor=open?"#edbfff":"transparent";ctx.shadowBlur=open?26:0;ctx.fillStyle=open?"#fff4a8":"#898399";ctx.beginPath();ctx.ellipse(x,y,27,42,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=open?"#bb73ec":"#494353";ctx.beginPath();ctx.ellipse(x,y,18,34,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x-4,y,9,27,-.12,0,Math.PI*2);ctx.stroke();ctx.restore();}
  function drawStage() {
    const final=state==="bossfight",s=final?{name:"Eclipse Throne",width:1050,sky:["#211a43","#a65c9c"],platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]}:stages[stageIndex];
    background(s.sky,cameraX);ctx.save();ctx.translate(-cameraX,0);s.platforms.forEach(p=>platform(p,stageIndex));
    if(gem&&!gem.taken)drawGem(gem.x,gem.y+Math.sin(Date.now()/240)*6,gemColors[stageIndex],1.05);
    enemies.forEach(e=>{if(e.alive)drawEnemy(e);});
    if(boss&&boss.hp>0){drawQueen(boss.x,boss.y,.95,boss.flash>0);ctx.fillStyle="#291a35";ctx.fillRect(boss.x+4,boss.y-22,82,10);ctx.fillStyle="#ff568e";ctx.fillRect(boss.x+5,boss.y-21,80*boss.hp/boss.maxHp,8);}
    if(!final)drawPortal(s.width-48,450,gem?.taken);
    if(player.invulnerable<=0||Math.floor(player.invulnerable/6)%2===0)drawGirl(player.x,player.y);
    if(attackCooldown>12){ctx.save();ctx.strokeStyle="#fff2a1";ctx.shadowColor="#fff2a1";ctx.shadowBlur=14;ctx.lineWidth=8;ctx.beginPath();ctx.arc(player.facing>0?player.x+42:player.x-22,player.y+25,23,-1.2,1.2);ctx.stroke();ctx.restore();}
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/45);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;ctx.restore();
    hud.textContent=final?"FINAL BATTLE — Shadow Queen | Gems: 3/3 | Queen: "+boss.hp+"/"+boss.maxHp+" | Hearts: "+"♥ ".repeat(Math.max(0,player.health)):"Stage "+(stageIndex+1)+"/3: "+s.name+" | Gems: "+gemsOwned+"/3 | "+(gem?.taken?"Gem recovered! Reach the glowing portal →":"Find the "+names[stageIndex]+"!");
    if(messageTimer>0)banner(message);
  }
  function banner(text){ctx.save();ctx.fillStyle="#261b3ddd";ctx.beginPath();ctx.roundRect(110,16,W-220,44,15);ctx.fill();ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 18px Trebuchet MS";ctx.fillText(text,W/2,44);ctx.restore();}
  function panel(lines,footer="TAP / PRESS ENTER TO CONTINUE") {ctx.save();ctx.fillStyle="#21172ddd";ctx.beginPath();ctx.roundRect(55,365,850,145,20);ctx.fill();ctx.strokeStyle="#ffffff77";ctx.lineWidth=2;ctx.stroke();ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 20px Trebuchet MS";lines.forEach((line,i)=>ctx.fillText(line,W/2,398+i*29));ctx.fillStyle="#ffeaa5";ctx.font="bold 14px Trebuchet MS";ctx.fillText(footer,W/2,490);ctx.restore();}
  function drawScene() {
    const ending=state==="ending"||state==="complete";background(ending?["#ffcf78","#f582ae"]:["#302650","#906fc0"]);
    ctx.fillStyle=ending?"#d98786":"#4e3b71";ctx.beginPath();ctx.ellipse(W/2,490,440,64,0,0,Math.PI*2);ctx.fill();
    if(state==="intro") {
      if(scenePage===0){drawGirl(260,285,1.5);for(let i=0;i<3;i++)drawGem(390+i*55,250+Math.sin(Date.now()/250+i)*5,gemColors[i],.7);drawQueen(690,230,1.35);panel(["LILA'S THREE MAGIC GEMS","The gems glow with the powers that protect her home.","Then the Shadow Queen appears..."]);}
      if(scenePage===1){drawGirl(250,285,1.5);drawQueen(650,225,1.4);for(let i=0;i<3;i++){const t=(Math.sin(Date.now()/350+i)+1)/2;drawGem(350+i*35+t*240,270-t*50,gemColors[i],.75);}ctx.save();ctx.strokeStyle="#dc78ff99";ctx.lineWidth=12;ctx.shadowColor="#e477ff";ctx.shadowBlur=25;ctx.beginPath();ctx.moveTo(590,280);ctx.lineTo(400,265);ctx.stroke();ctx.restore();panel(["SHADOW QUEEN: Your magic belongs to me!","Her dark spell pulls all three gems from Lila.","The Queen snatches them and vanishes!"]);}
      if(scenePage===2){drawGirl(270,285,1.5);drawQueen(690,225,1.35);for(let i=0;i<3;i++)drawGem(735+i*34,195,gemColors[i],.56);panel(["Lila's powers are gone—but she won't give up.","She sets off through three lands to reclaim one gem in each.","Help Lila get her magic back!"]);}
    } else if(state==="transition") {drawGirl(190,275,1.4);drawGem(490,260,gemColors[stageIndex],1.45);panel([names[stageIndex]+" recovered!", "Lila regains the power: "+powers[stageIndex]+".",stageIndex<2?"Next land: "+stages[stageIndex+1].name:"Only the Shadow Queen remains..."]);}
    else if(state==="bossIntro") {drawGirl(225,280,1.4);drawQueen(650,225,1.4);for(let i=0;i<3;i++)drawGem(430+i*47,205,gemColors[i],.58);if(scenePage===0)panel(["At the Eclipse Throne, Lila faces the Shadow Queen.","SHADOW QUEEN: You will never take my crown!","Lila: Those gems belong to everyone!"]);else panel(["The three restored powers shine together.","Move, jump, then attack when the Queen is close!","This is the final battle!"]);}
    else if(state==="ending") {drawGirl(255,270,1.45);drawQueen(650,230,1.25,true);for(let i=0;i<3;i++)drawGem(430+i*48,195,gemColors[i],.65);if(scenePage===0)panel(["The final gem's light shatters the Shadow Queen's crown!","Her dark spell breaks, and the stolen gems return to Lila.","The Shadow Queen is free from the crown's control."]);else if(scenePage===1)panel(["Lila uses her restored magic to heal the kingdom.","Flowers bloom, the night sky brightens, and the people cheer.","The former Queen promises to protect the gems."]);else panel(["LILA SAVED THE KINGDOM!","With her three powers restored, Lila becomes its brave guardian.","Thank you for playing Lila and the Lost Gems!"]);}
    else {drawGirl(320,255,1.5);for(let i=0;i<3;i++)drawGem(470+i*45,210,gemColors[i],.8);ctx.save();ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 48px Trebuchet MS";ctx.fillText("THE END",W/2,150);ctx.fillStyle="#fff4bc";ctx.font="bold 22px Trebuchet MS";ctx.fillText("Tap / press Enter to play again",W/2,485);ctx.restore();}
  }
  function drawTitle(){background(["#72d5ff","#edb0df"]);drawGirl(405,265,1.8);drawQueen(690,270,.9);ctx.save();ctx.textAlign="center";ctx.fillStyle="#fff";ctx.shadowColor="#51366b99";ctx.shadowBlur=9;ctx.font="bold 50px Trebuchet MS";ctx.fillText("LILA AND THE LOST GEMS",W/2,130);ctx.shadowBlur=0;ctx.font="bold 23px Trebuchet MS";ctx.fillText("A magical platform adventure",W/2,183);ctx.fillStyle="#fff5b8";ctx.fillText("Tap the screen or press Enter to begin",W/2,455);ctx.fillStyle="#fff";ctx.font="16px Trebuchet MS";ctx.fillText("Move ◀ ▶     Jump ▲     Attack ✦",W/2,490);ctx.restore();}
  function draw(){if(state==="title"){drawTitle();return;}if(["intro","transition","bossIntro","ending","complete"].includes(state)){drawScene();return;}drawStage();}

  window.addEventListener("keydown",e=>{const k=e.key;if(["ArrowLeft","ArrowRight","ArrowUp"," "].includes(k))e.preventDefault();keys.add(k);
    if(state==="title"&&(k==="Enter"||k===" "))startStory();
    else if(["intro","transition","bossIntro","ending"].includes(state)&&(k==="Enter"||k===" "||k==="x"||k==="X"))advanceScene();
    else if(state==="complete"&&(k==="Enter"||k===" ")){state="title";}
    if((k==="ArrowUp"||k==="w"||k==="W"||k===" ")&&(state==="playing"||state==="bossfight")&&player.onGround){player.vy=-12.5;player.onGround=false;}
    if(k==="x"||k==="X")attack();
  });
  window.addEventListener("keyup",e=>keys.delete(e.key));window.addEventListener("blur",()=>keys.clear());
  // One tap advances exactly one story page. No synthetic Enter event, so mobile never skips the opening.
  canvas.addEventListener("pointerup",()=>{if(state==="title")startStory();else if(["intro","transition","bossIntro","ending"].includes(state))advanceScene();else if(state==="complete")state="title";});
  function frame(time){const dt=lastTime?time-lastTime:16.67;lastTime=time;update(dt);draw();requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
})();
