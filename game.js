(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas?.getContext("2d");
  const hud = document.getElementById("hud");
  if (!canvas || !ctx) return;

  const W = canvas.width, H = canvas.height;
  const keys = new Set();
  const powerNames = ["Bloom Burst", "Moonbeam", "Starflare"];
  const gemColors = ["#ff63ac", "#77e7ff", "#ffd34e"];
  const stages = [
    { name: "Daisy Meadow", width: 1450, sky: ["#75d9ff", "#e4f9ff"], land: "#68bf67", gem: [1120,360], platforms: [[0,490,1450,50],[210,405,150,20],[440,335,150,20],[680,415,170,20],[900,345,150,20],[1160,425,150,20]], enemies: [[555,458],[985,458]] },
    { name: "Moonlit Cavern", width: 1550, sky: ["#252759", "#755bb4"], land: "#796ab7", gem: [1250,280], platforms: [[0,490,1550,50],[180,395,160,20],[410,320,160,20],[660,405,170,20],[910,315,160,20],[1170,355,180,20]], enemies: [[520,458],[835,458],[1080,458]] },
    { name: "Emberwood", width: 1600, sky: ["#4d315f", "#ec9a6d"], land: "#b76852", gem: [1330,270], platforms: [[0,490,1600,50],[200,405,170,20],[460,330,170,20],[730,410,170,20],[1000,320,170,20],[1270,355,170,20]], enemies: [[570,458],[875,458],[1125,458]] }
  ];
  let state = "title", stageIndex = 0, cameraX = 0, lastTime = 0;
  let cutsceneTimer = 0, attackCooldown = 0, message = "", messageTimer = 0, gemsOwned = 0;
  let player, enemies = [], gem, boss, particles = [];

  function loadStage(index) {
    stageIndex = index;
    const s = stages[index];
    player = { x:65,y:430,w:34,h:48,vx:0,vy:0,speed:4.2,facing:1,onGround:false,health:4,invulnerable:0 };
    enemies = s.enemies.map(([x,y],i)=>({x,y,startX:x,dir:i%2?-1:1,w:34,h:32,alive:true}));
    gem = {x:s.gem[0],y:s.gem[1],taken:false}; boss = null; cameraX = 0; particles = [];
  }
  function loadBossStage() {
    stageIndex=3;
    player={x:125,y:430,w:34,h:48,vx:0,vy:0,speed:4.2,facing:1,onGround:false,health:5,invulnerable:0};
    enemies=[]; gem=null; boss={x:740,y:405,w:86,h:82,hp:8,maxHp:8,hitFlash:0,attackWait:90}; cameraX=0; particles=[];
  }
  function intersects(a,b) { return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y; }
  function showMessage(text) { message=text; messageTimer=150; }
  function startStory() { state="intro"; cutsceneTimer=0; gemsOwned=0; message=""; }
  function startFirstStage() { loadStage(0); state="playing"; showMessage("Find the Bloom Gem!"); }
  function nextScene() {
    if(state==="intro") startFirstStage();
    else if(state==="transition") {
      if(stageIndex<2) { loadStage(stageIndex+1); state="playing"; showMessage("Find the " + powerNames[stageIndex] + "!"); }
      else { loadBossStage(); state="bossIntro"; cutsceneTimer=0; }
    } else if(state==="bossIntro") { state="bossfight"; showMessage("Get close and use ATTACK / X!"); }
    else if(state==="ending") { state="title"; }
  }

  function burst(x,y,color,count=14) {
    for(let i=0;i<count;i++) particles.push({x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-.8)*5,life:35+Math.random()*25,color,size:2+Math.random()*4});
  }
  function update(dt) {
    const scale=Math.min(dt/16.67,2);
    if(["intro","transition","bossIntro","ending"].includes(state)) { cutsceneTimer+=dt; if(cutsceneTimer>11000) nextScene(); return; }
    if(state!=="playing"&&state!=="bossfight") return;
    const isBoss=state==="bossfight";
    const stage=isBoss?{width:1050,platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]}:stages[stageIndex];
    attackCooldown=Math.max(0,attackCooldown-scale); messageTimer=Math.max(0,messageTimer-scale);
    player.invulnerable=Math.max(0,player.invulnerable-scale); if(boss) boss.hitFlash=Math.max(0,boss.hitFlash-scale);
    particles=particles.filter(p=>p.life>0); for(const p of particles){p.x+=p.vx*scale;p.y+=p.vy*scale;p.vy+=.12*scale;p.life-=scale;}
    const left=keys.has("ArrowLeft")||keys.has("a")||keys.has("A"), right=keys.has("ArrowRight")||keys.has("d")||keys.has("D");
    player.vx=((right?1:0)-(left?1:0))*player.speed*scale; if(player.vx) player.facing=Math.sign(player.vx);
    player.x=Math.max(0,Math.min(stage.width-player.w,player.x+player.vx));
    player.vy+=.58*scale; const oldBottom=player.y+player.h; player.y+=player.vy*scale; player.onGround=false;
    for(const p of stage.platforms) if(player.vy>=0&&oldBottom<=p[1]+4&&player.y+player.h>=p[1]&&player.x+player.w>p[0]&&player.x<p[0]+p[2]) {player.y=p[1]-player.h;player.vy=0;player.onGround=true;}
    if(player.y>H+80) { player.health--; player.x=Math.max(30,player.x-130);player.y=390;player.vy=0;player.invulnerable=70;if(player.health<=0){if(isBoss){loadBossStage();state="bossIntro";cutsceneTimer=0;}else loadStage(stageIndex);}else showMessage("Watch your step! ♥ "+player.health); }
    for(const e of enemies) if(e.alive) {e.x+=e.dir*1.1*scale;if(Math.abs(e.x-e.startX)>70)e.dir*=-1;if(intersects(player,e)&&player.invulnerable<=0){player.health--;player.invulnerable=75;player.vy=-7;if(player.health<=0)loadStage(stageIndex);showMessage("Ouch! Find a safe path.");}}
    if(!isBoss&&gem&&!gem.taken&&intersects(player,{x:gem.x-15,y:gem.y-15,w:30,h:30})){gem.taken=true;gemsOwned=stageIndex+1;burst(gem.x,gem.y,gemColors[stageIndex],26);showMessage("Power restored: "+powerNames[stageIndex]+"!");}
    if(!isBoss&&gem?.taken&&player.x>stage.width-85){state="transition";cutsceneTimer=0;}
    if(isBoss&&boss&&boss.hp>0){
      const dx=(player.x+player.w/2)-(boss.x+boss.w/2); if(Math.abs(dx)>95)boss.x+=Math.sign(dx)*.85*scale; boss.x=Math.max(570,Math.min(920,boss.x));
      boss.attackWait-=scale; if(boss.attackWait<=0){boss.attackWait=105;if(Math.abs(dx)<230&&player.invulnerable<=0){player.health--;player.invulnerable=85;player.vy=-7;burst(player.x,player.y,"#b85be2",10);showMessage("Shadow spell! Keep moving!");if(player.health<=0){loadBossStage();state="bossIntro";cutsceneTimer=0;}}}
      if(intersects(player,boss)&&player.invulnerable<=0){player.health--;player.invulnerable=85;player.vy=-8;if(player.health<=0){loadBossStage();state="bossIntro";cutsceneTimer=0;}}
      if(boss.hp<=0){burst(boss.x+40,boss.y+30,"#ffe275",55);state="ending";cutsceneTimer=0;}
    }
    cameraX=Math.max(0,Math.min(stage.width-W,player.x-W*.36));
  }

  function attack() {
    if((state!=="playing"&&state!=="bossfight")||attackCooldown>0)return;
    attackCooldown=22; const box={x:player.facing>0?player.x+player.w:player.x-58,y:player.y-3,w:58,h:player.h+8};
    for(const e of enemies)if(e.alive&&intersects(box,e)){e.alive=false;burst(e.x+16,e.y+12,"#91f0b5",12);}
    if(state==="bossfight"&&boss?.hp>0&&intersects(box,boss)){boss.hp--;boss.hitFlash=12;burst(boss.x+42,boss.y+34,gemColors[(8-boss.hp)%3],15);showMessage(boss.hp?"A power gem strikes true!":"The shadow crown is broken!");}
  }

  // Storybook-style vector illustrations: soft gradients, highlights, curves and shadows.
  function drawGirl(x,y,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.shadowColor="#36234d66";ctx.shadowBlur=9;ctx.shadowOffsetY=4;
    // Long, flowing hair behind her shoulders
    const hair=ctx.createLinearGradient(0,0,35,48);hair.addColorStop(0,"#a65ac8");hair.addColorStop(1,"#552b85");ctx.fillStyle=hair;
    ctx.beginPath();ctx.moveTo(6,7);ctx.bezierCurveTo(-9,12,-2,37,2,49);ctx.quadraticCurveTo(13,42,15,32);ctx.lineTo(32,40);ctx.quadraticCurveTo(43,27,31,9);ctx.closePath();ctx.fill();
    // Face and fringe
    const skin=ctx.createRadialGradient(14,9,2,18,14,16);skin.addColorStop(0,"#ffe0c5");skin.addColorStop(1,"#f6ae91");ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(18,14,12,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#743b9f";ctx.beginPath();ctx.moveTo(6,12);ctx.quadraticCurveTo(8,-5,24,3);ctx.quadraticCurveTo(34,8,28,17);ctx.quadraticCurveTo(22,9,17,8);ctx.quadraticCurveTo(12,15,6,16);ctx.fill();
    ctx.shadowColor="transparent";
    ctx.fillStyle="#312347";ctx.beginPath();ctx.ellipse(22,14,1.7,2.4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f58e9b";ctx.beginPath();ctx.ellipse(25,19,2.3,1.2,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#a94f66";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(20,19,4,0.2,1.1);ctx.stroke();
    // Crown
    const gold=ctx.createLinearGradient(9,0,27,7);gold.addColorStop(0,"#fff08a");gold.addColorStop(.5,"#ffbf35");gold.addColorStop(1,"#e58c28");ctx.fillStyle=gold;
    ctx.beginPath();ctx.moveTo(8,5);ctx.lineTo(10,-5);ctx.lineTo(17,1);ctx.lineTo(22,-7);ctx.lineTo(26,3);ctx.lineTo(29,-2);ctx.lineTo(29,8);ctx.closePath();ctx.fill();
    ctx.fillStyle="#fff4bc";ctx.beginPath();ctx.arc(22,1,1.5,0,Math.PI*2);ctx.fill();
    // Dress with a soft satin highlight
    const dress=ctx.createLinearGradient(2,23,33,48);dress.addColorStop(0,"#ff91c4");dress.addColorStop(.45,"#f0529c");dress.addColorStop(1,"#c93482");ctx.fillStyle=dress;
    ctx.beginPath();ctx.moveTo(9,25);ctx.quadraticCurveTo(18,29,28,24);ctx.quadraticCurveTo(31,35,36,47);ctx.quadraticCurveTo(19,51,0,47);ctx.quadraticCurveTo(5,36,9,25);ctx.fill();
    ctx.fillStyle="#ffe7f3";ctx.beginPath();ctx.moveTo(6,43);ctx.quadraticCurveTo(18,47,32,42);ctx.lineTo(36,47);ctx.quadraticCurveTo(18,53,0,48);ctx.fill();
    ctx.fillStyle="#ffdc54";ctx.beginPath();ctx.arc(18,31,3,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff5a8";ctx.beginPath();ctx.arc(17,30,1,0,Math.PI*2);ctx.fill();
    // Arms and shoes
    ctx.strokeStyle="#f6bc9d";ctx.lineWidth=5;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(8,29);ctx.lineTo(1,38);ctx.moveTo(29,29);ctx.lineTo(35,36);ctx.stroke();
    ctx.fillStyle="#7e4fbd";ctx.beginPath();ctx.ellipse(8,49,6,3,0,0,Math.PI*2);ctx.ellipse(27,49,6,3,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(9,49,1.2,0,Math.PI*2);ctx.arc(28,49,1.2,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawVillain(x,y,scale=1,soft=false) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.shadowColor="#21112a88";ctx.shadowBlur=18;ctx.shadowOffsetY=7;
    const cloak=ctx.createLinearGradient(5,7,78,78);cloak.addColorStop(0,soft?"#a88abc":"#6d367d");cloak.addColorStop(.5,soft?"#8e739f":"#38234e");cloak.addColorStop(1,soft?"#b99cbf":"#201b3d");ctx.fillStyle=cloak;
    ctx.beginPath();ctx.moveTo(19,25);ctx.quadraticCurveTo(40,8,63,26);ctx.lineTo(83,78);ctx.quadraticCurveTo(43,66,2,78);ctx.closePath();ctx.fill();
    ctx.fillStyle="#e4c3f1";ctx.beginPath();ctx.ellipse(42,34,25,26,0,0,Math.PI*2);ctx.fill();
    const face=ctx.createLinearGradient(26,15,55,49);face.addColorStop(0,"#f6d5ca");face.addColorStop(1,"#ce9abd");ctx.fillStyle=face;ctx.beginPath();ctx.ellipse(42,36,17,19,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#382044";ctx.beginPath();ctx.arc(36,35,2.1,0,Math.PI*2);ctx.arc(49,35,2.1,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#944779";ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(42,43,5,.1,Math.PI-.1);ctx.stroke();
    ctx.fillStyle="#3c234f";ctx.beginPath();ctx.moveTo(25,24);ctx.quadraticCurveTo(40,2,57,24);ctx.lineTo(61,32);ctx.quadraticCurveTo(42,23,25,32);ctx.fill();
    // Crescent crown and gem
    ctx.fillStyle="#372344";ctx.beginPath();ctx.moveTo(25,17);ctx.lineTo(22,-2);ctx.lineTo(39,12);ctx.lineTo(48,-8);ctx.lineTo(55,13);ctx.lineTo(66,1);ctx.lineTo(61,21);ctx.closePath();ctx.fill();
    ctx.fillStyle="#d874f5";ctx.beginPath();ctx.arc(45,12,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=soft?"#f0d7fa":"#ff5a9e";ctx.shadowColor="#fa58cb";ctx.shadowBlur=9;ctx.beginPath();ctx.ellipse(36,36,3.8,1.8,0,0,Math.PI*2);ctx.ellipse(49,36,3.8,1.8,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }

  function drawCloud(x,y,s=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle="#ffffffb8";ctx.beginPath();ctx.arc(0,13,17,0,Math.PI*2);ctx.arc(20,5,23,0,Math.PI*2);ctx.arc(43,14,16,0,Math.PI*2);ctx.roundRect(-8,12,61,21,11);ctx.fill();ctx.restore();
  }
  function background(colors,scroll=0) {
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    if(stageIndex===1||state==="bossfight") { ctx.fillStyle="#fff3d9";ctx.beginPath();ctx.arc(790,92,35,0,Math.PI*2);ctx.fill();ctx.fillStyle="#d4c4fa";ctx.beginPath();ctx.arc(803,82,32,0,Math.PI*2);ctx.fill();for(let i=0;i<35;i++){let x=(i*127+25)%W,y=(i*67+23)%310;ctx.fillStyle=i%3?"#ffffffaa":"#ffe8a8";ctx.beginPath();ctx.arc(x,y,1+(i%3)*.65,0,Math.PI*2);ctx.fill();} }
    else { drawCloud(((100-scroll*.12)%(W+180)+W+180)%(W+180)-80,80,.8);drawCloud(((480-scroll*.10)%(W+180)+W+180)%(W+180)-80,142,.6);drawCloud(((820-scroll*.13)%(W+180)+W+180)%(W+180)-80,65,.72); }
    // Distant rolling hills add depth behind the playfield.
    ctx.fillStyle=stageIndex===1?"#7775bd55":stageIndex===2?"#6e536c66":"#83d87b88";
    ctx.beginPath();ctx.moveTo(0,390);for(let x=0;x<=W+40;x+=40)ctx.quadraticCurveTo(x+20,330+Math.sin((x+scroll*.16)/90)*35,x+40,390);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
    ctx.fillStyle=stageIndex===1?"#504b8d55":stageIndex===2?"#854c6555":"#44b96766";
    ctx.beginPath();ctx.moveTo(0,440);for(let x=0;x<=W+40;x+=40)ctx.quadraticCurveTo(x+20,390+Math.sin((x+scroll*.25)/75)*22,x+40,440);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
  }
  function drawPlatform(p,idx) {
    const x=p[0],y=p[1],w=p[2],h=p[3];
    const ground=idx===1?"#63529b":idx===2?"#914a48":"#76543d";
    ctx.save();ctx.shadowColor="#35234555";ctx.shadowBlur=9;ctx.shadowOffsetY=5;
    const dirt=ctx.createLinearGradient(0,y,0,y+h);dirt.addColorStop(0,idx===1?"#a995e2":idx===2?"#da8262":"#aa8054");dirt.addColorStop(1,ground);ctx.fillStyle=dirt;
    ctx.beginPath();ctx.roundRect(x,y,w,h,7);ctx.fill();ctx.shadowColor="transparent";
    const grass=ctx.createLinearGradient(0,y-7,0,y+8);grass.addColorStop(0,idx===1?"#c6f3a5":idx===2?"#f7bc78":"#c4f38b");grass.addColorStop(1,idx===1?"#6fd39b":idx===2?"#c76c58":"#56b86a");ctx.fillStyle=grass;
    ctx.beginPath();ctx.roundRect(x,y-5,w,13,6);ctx.fill();
    ctx.fillStyle="#ffffff30";ctx.beginPath();ctx.roundRect(x+8,y+12,Math.max(0,w-16),3,2);ctx.fill();
    // Tiny flowers and grass tufts on platforms
    for(let tx=x+18;tx<x+w-10;tx+=67){ctx.strokeStyle=idx===1?"#d7ffce":"#c9ef9c";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(tx,y-3);ctx.lineTo(tx-2,y-10);ctx.moveTo(tx,y-3);ctx.lineTo(tx+4,y-8);ctx.stroke();if(idx!==1){ctx.fillStyle="#fff0c4";ctx.beginPath();ctx.arc(tx+7,y-8,2,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
  }
  function drawGem(x,y,color,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.shadowColor=color;ctx.shadowBlur=22;
    const g=ctx.createLinearGradient(-14,-16,13,17);g.addColorStop(0,"#ffffff");g.addColorStop(.28,color);g.addColorStop(1,"#8052bd");ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(14,-7);ctx.lineTo(11,10);ctx.lineTo(0,18);ctx.lineTo(-11,10);ctx.lineTo(-14,-7);ctx.closePath();ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle="#ffffffaa";ctx.beginPath();ctx.moveTo(-8,-7);ctx.lineTo(-1,-13);ctx.lineTo(-2,3);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  function drawEnemy(e) {
    ctx.save();ctx.shadowColor="#20334255";ctx.shadowBlur=8;ctx.shadowOffsetY=4;
    const g=ctx.createLinearGradient(e.x,e.y,e.x,e.y+32);g.addColorStop(0,"#a4f5c2");g.addColorStop(1,"#43a87b");ctx.fillStyle=g;
    ctx.beginPath();ctx.ellipse(e.x+17,e.y+17,18,15,0,0,Math.PI*2);ctx.fill();ctx.shadowColor="transparent";
    ctx.fillStyle="#fff";ctx.beginPath();ctx.ellipse(e.x+11,e.y+13,4,5,0,0,Math.PI*2);ctx.ellipse(e.x+23,e.y+13,4,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#33445a";ctx.beginPath();ctx.arc(e.x+12,e.y+14,1.8,0,Math.PI*2);ctx.arc(e.x+24,e.y+14,1.8,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#31705c";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(e.x+18,e.y+19,4,.2,Math.PI-.2);ctx.stroke();ctx.restore();
  }
  function drawPortal(x,y,open) {
    ctx.save();ctx.shadowColor=open?"#edbfff":"transparent";ctx.shadowBlur=open?26:0;
    ctx.fillStyle=open?"#fff4a8":"#898399";ctx.beginPath();ctx.ellipse(x,y,27,42,0,0,Math.PI*2);ctx.fill();
    const g=ctx.createLinearGradient(x-18,y,x+18,y);g.addColorStop(0,open?"#8e53e8":"#494353");g.addColorStop(.5,open?"#f69cff":"#5e566d");g.addColorStop(1,open?"#6342cf":"#383440");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,18,34,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#ffffffaa";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x-4,y,9,27,-.12,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  function drawBoss() {
    if(!boss)return;
    drawVillain(boss.x,boss.y,.95,boss.hitFlash>0);
    ctx.fillStyle="#271a35";ctx.beginPath();ctx.roundRect(boss.x+4,boss.y-22,82,10,5);ctx.fill();
    ctx.fillStyle="#ff568e";ctx.beginPath();ctx.roundRect(boss.x+5,boss.y-21,80*(boss.hp/boss.maxHp),8,4);ctx.fill();
  }
  function drawStage() {
    const isBoss=state==="bossfight", s=isBoss?{name:"The Eclipse Throne",width:1050,sky:["#211a43","#a65c9c"],platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]}:stages[stageIndex];
    background(s.sky,cameraX);ctx.save();ctx.translate(-cameraX,0);
    for(let i=0;i<s.platforms.length;i++)drawPlatform(s.platforms[i],isBoss?1:stageIndex);
    if(gem&&!gem.taken){const bob=Math.sin(Date.now()/240)*6;drawGem(gem.x,gem.y+bob,gemColors[stageIndex],1.05);}
    for(const e of enemies)if(e.alive)drawEnemy(e);
    if(boss&&boss.hp>0)drawBoss();
    if(!isBoss)drawPortal(s.width-48,450,gem?.taken);
    if(player.invulnerable<=0||Math.floor(player.invulnerable/6)%2===0)drawGirl(player.x,player.y);
    if(attackCooldown>12){ctx.save();ctx.strokeStyle="#fff2a1";ctx.shadowColor="#fff2a1";ctx.shadowBlur=15;ctx.lineWidth=8;ctx.beginPath();ctx.arc(player.facing>0?player.x+player.w+8:player.x-22,player.y+25,23,-1.2,1.2);ctx.stroke();ctx.restore();}
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/45);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    ctx.restore();
    hud.textContent=isBoss?"FINAL BATTLE — Shadow Queen   |   Power gems: "+gemsOwned+"/3   |   Boss: "+boss.hp+"/"+boss.maxHp+"   |   Hearts: "+"♥ ".repeat(Math.max(0,player.health)):
      "Stage "+(stageIndex+1)+"/3: "+s.name+"   |   Power gems: "+gemsOwned+"/3   |   "+(gem?.taken?"Gem found! Reach the glowing portal →":"Find the lost gem!");
    if(messageTimer>0)banner(message);
  }
  function banner(text){ctx.save();ctx.shadowColor="#24143188";ctx.shadowBlur=10;ctx.fillStyle="#261b3ddd";ctx.beginPath();ctx.roundRect(110,16,W-220,44,15);ctx.fill();ctx.shadowBlur=0;ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 18px Trebuchet MS";ctx.fillText(text,W/2,44);ctx.restore();}
  function drawText(lines,y=370){ctx.save();ctx.textAlign="center";ctx.shadowColor="#33234488";ctx.shadowBlur=5;ctx.fillStyle="#fff";ctx.font="bold 23px Trebuchet MS";lines.forEach((line,i)=>ctx.fillText(line,W/2,y+i*34));ctx.shadowBlur=0;ctx.fillStyle="#fff3bc";ctx.font="16px Trebuchet MS";ctx.fillText("Tap the game or press Enter to continue",W/2,505);ctx.restore();}
  function drawCutscene(){
    const ending=state==="ending";background(ending?["#ffcf78","#f582ae"]:["#302650","#906fc0"]);
    // Decorative stage-like floor and floating motes
    ctx.fillStyle=ending?"#db8a76":"#4e3b71";ctx.beginPath();ctx.ellipse(W/2,490,430,60,0,0,Math.PI*2);ctx.fill();
    if(state==="intro"){
      drawVillain(590,205,1.45);drawGirl(270,305,1.45);
      for(let i=0;i<3;i++)drawGem(425+i*54,286+Math.sin(Date.now()/220+i)*8,gemColors[i],.7);
      drawText(["SHADOW QUEEN: These three gems will be mine!","She steals the gems that hold Lila's magic.","Lila must cross three lands to get her powers back."],390);
    }else if(state==="transition"){
      drawGirl(160,270,1.25);drawGem(490,295,gemColors[stageIndex],1.45);
      ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 28px Trebuchet MS";ctx.fillText(powerNames[stageIndex]+" restored!",W/2,170);
      const nextName=stageIndex<2?stages[stageIndex+1].name:"The Eclipse Throne";
      drawText(["Gem "+(stageIndex+1)+" of 3 shines again.","Lila gains the power of "+powerNames[stageIndex]+".","Next: "+nextName+"."],365);
    }else if(state==="bossIntro"){
      drawGirl(220,300,1.35);drawVillain(640,245,1.45);for(let i=0;i<3;i++)drawGem(430+i*48,205,gemColors[i],.6);
      drawText(["SHADOW QUEEN: You found every gem—but your magic","cannot stop me! Lila: Then I'll save everyone!","Defeat the Shadow Queen! Attack when you are close."],390);
    }else{
      drawGirl(290,270,1.5);drawVillain(625,245,1.4,true);for(let i=0;i<3;i++)drawGem(472+i*34,195,gemColors[i],.6);
      drawText(["The three gems combine and shatter the shadow crown.","The Shadow Queen is free from its dark spell!","Lila returns the magic to the kingdom. The end!"],390);
    }
  }
  function drawTitle(){background(["#72d5ff","#edb0df"]);drawCloud(115,82,.9);drawCloud(730,110,.75);drawGirl(420,265,1.8);drawVillain(680,285,.85);
    ctx.save();ctx.textAlign="center";ctx.shadowColor="#51366b99";ctx.shadowBlur=9;ctx.fillStyle="#fff";ctx.font="bold 54px Trebuchet MS";ctx.fillText("LILA AND THE LOST GEMS",W/2,145);ctx.shadowBlur=0;ctx.font="bold 24px Trebuchet MS";ctx.fillText("A magical platform adventure",W/2,205);ctx.fillStyle="#fff5b8";ctx.font="bold 22px Trebuchet MS";ctx.fillText("Tap the game or press Enter to begin",W/2,440);ctx.fillStyle="#fff";ctx.font="17px Trebuchet MS";ctx.fillText("Move ◀ ▶   Jump ▲   Attack ✦",W/2,475);if(message){ctx.font="18px Trebuchet MS";ctx.fillText(message,W/2,515);}ctx.restore();}
  function draw(){if(state==="title"){drawTitle();return;}if(["intro","transition","bossIntro","ending"].includes(state)){drawCutscene();return;}drawStage();}

  window.addEventListener("keydown",e=>{const k=e.key;if(["ArrowLeft","ArrowRight","ArrowUp"," "].includes(k))e.preventDefault();keys.add(k);
    if(state==="title"&&(k==="Enter"||k===" "))startStory();else if(["intro","transition","bossIntro","ending"].includes(state)&&(k==="Enter"||k===" "||k==="x"||k==="X"))nextScene();
    if((k==="ArrowUp"||k==="w"||k==="W"||k===" ")&&(state==="playing"||state==="bossfight")&&player.onGround){player.vy=-12.5;player.onGround=false;}
    if(k==="x"||k==="X")attack();
  });
  window.addEventListener("keyup",e=>keys.delete(e.key));window.addEventListener("blur",()=>keys.clear());
  canvas.addEventListener("pointerup",()=>{if(state==="title")startStory();else if(["intro","transition","bossIntro","ending"].includes(state))nextScene();});
  function frame(time){const dt=lastTime?time-lastTime:16.67;lastTime=time;update(dt);draw();requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
})();
