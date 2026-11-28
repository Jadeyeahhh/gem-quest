(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas?.getContext("2d");
  const hud = document.getElementById("hud");
  if (!canvas || !ctx) return;

  const W = canvas.width, H = canvas.height;
  const keys = new Set();
  const gravity = 0.58;
  let state = "title";
  let stageIndex = 0;
  let cameraX = 0;
  let lastTime = 0;
  let cutsceneTimer = 0;
  let attackCooldown = 0;
  let message = "";
  let messageTimer = 0;
  let gemsOwned = 0;
  let player, enemies, gem, boss;

  const stages = [
    { name: "Daisy Meadow", width: 1450, color: ["#78d8ff", "#e4ffbd"], gem: [1120, 360], platforms: [[0,490,1450,50],[210,405,150,20],[440,335,150,20],[680,415,170,20],[900,345,150,20],[1160,425,150,20]], enemies: [[555,458],[985,458]] },
    { name: "Moonlit Cavern", width: 1550, color: ["#302c70", "#a887d8"], gem: [1250, 280], platforms: [[0,490,1550,50],[180,395,160,20],[410,320,160,20],[660,405,170,20],[910,315,160,20],[1170,355,180,20]], enemies: [[520,458],[835,458],[1080,458]] },
    { name: "Emberwood", width: 1600, color: ["#572b5b", "#ffb26b"], gem: [1330, 270], platforms: [[0,490,1600,50],[200,405,170,20],[460,330,170,20],[730,410,170,20],[1000,320,170,20],[1270,355,170,20]], enemies: [[570,458],[875,458],[1125,458]] }
  ];
  const powerNames = ["Bloom Burst", "Moonbeam", "Starflare"];

  function loadStage(index) {
    stageIndex = index;
    const s = stages[index];
    player = { x: 65, y: 430, w: 34, h: 48, vx: 0, vy: 0, speed: 4.2, facing: 1, onGround: false, health: 4, invulnerable: 0 };
    enemies = s.enemies.map(([x,y], i) => ({x,y,startX:x,dir:i%2 ? -1 : 1,w:34,h:32,alive:true}));
    gem = { x:s.gem[0], y:s.gem[1], taken:false, bob:0 };
    boss = null;
    cameraX = 0;
  }

  function loadBossStage() {
    stageIndex = 3;
    player = { x:125,y:430,w:34,h:48,vx:0,vy:0,speed:4.2,facing:1,onGround:false,health:5,invulnerable:0 };
    enemies = [];
    gem = null;
    boss = { x:740,y:405,w:86,h:82,hp:8,maxHp:8,hitFlash:0,attackWait:90,dir:-1 };
    cameraX = 0;
  }

  function intersects(a,b) { return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
  function showMessage(text) { message=text; messageTimer=150; }
  function startStory() { state="intro"; cutsceneTimer=0; gemsOwned=0; message=""; }
  function startFirstStage() { loadStage(0); state="playing"; showMessage("Find the Bloom Gem!"); }
  function nextScene() {
    if (state === "intro") startFirstStage();
    else if (state === "transition") {
      if (stageIndex < 2) { loadStage(stageIndex+1); state="playing"; showMessage("Find the " + powerNames[stageIndex] + "!"); }
      else { loadBossStage(); state="bossIntro"; cutsceneTimer=0; }
    } else if (state === "bossIntro") { state="bossfight"; showMessage("Use ATTACK / X when close!"); }
    else if (state === "ending") { state="title"; }
  }

  function update(dt) {
    const scale=Math.min(dt/16.67,2);
    if (["intro","transition","bossIntro","ending"].includes(state)) {
      cutsceneTimer += dt;
      if (cutsceneTimer > 9500) nextScene();
      return;
    }
    if (state !== "playing" && state !== "bossfight") return;
    const isBoss=state === "bossfight";
    const stage=isBoss ? {width:1050,platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]} : stages[stageIndex];
    attackCooldown=Math.max(0,attackCooldown-scale);
    messageTimer=Math.max(0,messageTimer-scale);
    player.invulnerable=Math.max(0,player.invulnerable-scale);
    if (boss) boss.hitFlash=Math.max(0,boss.hitFlash-scale);

    const left=keys.has("ArrowLeft")||keys.has("a")||keys.has("A");
    const right=keys.has("ArrowRight")||keys.has("d")||keys.has("D");
    player.vx=((right?1:0)-(left?1:0))*player.speed*scale;
    if (player.vx) player.facing=Math.sign(player.vx);
    player.x=Math.max(0,Math.min(stage.width-player.w,player.x+player.vx));
    player.vy+=gravity*scale;
    const previousBottom=player.y+player.h;
    player.y+=player.vy*scale;
    player.onGround=false;
    for (const p of stage.platforms) {
      const crossed=previousBottom<=p[1]+4 && player.y+player.h>=p[1];
      if (player.vy>=0 && crossed && player.x+player.w>p[0] && player.x<p[0]+p[2]) {
        player.y=p[1]-player.h; player.vy=0; player.onGround=true;
      }
    }
    if (player.y>H+80) {
      player.health--; player.x=Math.max(30,player.x-130); player.y=390; player.vy=0; player.invulnerable=70;
      if (player.health<=0) { if(isBoss) { loadBossStage(); state="bossIntro"; cutsceneTimer=0; } else { loadStage(stageIndex); } }
      else showMessage("Watch your step! ♥ " + player.health);
    }

    for (const e of enemies) {
      if (!e.alive) continue;
      e.x+=e.dir*1.1*scale;
      if (Math.abs(e.x-e.startX)>70) e.dir*=-1;
      if (intersects(player,e) && player.invulnerable<=0) {
        player.health--; player.invulnerable=75; player.vy=-7;
        if(player.health<=0) loadStage(stageIndex);
        showMessage("Ouch! Find a safe path.");
      }
    }
    if (!isBoss && gem && !gem.taken && intersects(player,{x:gem.x-15,y:gem.y-15,w:30,h:30})) {
      gem.taken=true; gemsOwned=stageIndex+1;
      showMessage("Power restored: " + powerNames[stageIndex] + "!");
    }
    if (!isBoss && gem?.taken && player.x>stage.width-85) {
      if(stageIndex<2) { state="transition"; cutsceneTimer=0; }
      else { state="transition"; cutsceneTimer=0; }
    }
    if (isBoss && boss && boss.hp>0) {
      const dx=(player.x+player.w/2)-(boss.x+boss.w/2);
      if(Math.abs(dx)>95) boss.x+=Math.sign(dx)*0.85*scale;
      boss.x=Math.max(570,Math.min(920,boss.x));
      boss.attackWait-=scale;
      if(boss.attackWait<=0) {
        boss.attackWait=105;
        if(Math.abs(dx)<230 && player.invulnerable<=0) {
          player.health--; player.invulnerable=85; player.vy=-7;
          showMessage("Shadow spell! Keep moving!");
          if(player.health<=0) { loadBossStage(); state="bossIntro"; cutsceneTimer=0; }
        }
      }
      if(intersects(player,boss) && player.invulnerable<=0) {
        player.health--; player.invulnerable=85; player.vy=-8;
        if(player.health<=0) { loadBossStage(); state="bossIntro"; cutsceneTimer=0; }
      }
      if(boss.hp<=0) { state="ending"; cutsceneTimer=0; }
    }
    cameraX=Math.max(0,Math.min(stage.width-W,player.x-W*0.36));
  }

  function attack() {
    if (state!="playing" && state!="bossfight") return;
    if (attackCooldown>0) return;
    attackCooldown=22;
    const box={x:player.facing>0?player.x+player.w:player.x-58,y:player.y-3,w:58,h:player.h+8};
    for(const e of enemies) if(e.alive&&intersects(box,e)) e.alive=false;
    if(state==="bossfight" && boss?.hp>0 && intersects(box,boss)) {
      boss.hp--; boss.hitFlash=12; showMessage(boss.hp ? "A power gem strikes true!" : "The shadow crown is broken!");
    }
  }

  function drawGirl(x,y,scale=1) {
    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
    // flowing purple hair, face, dress, boots and a tiny gold crown
    ctx.fillStyle="#743b9f"; ctx.beginPath(); ctx.ellipse(17,14,17,17,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#ffd2ad"; ctx.beginPath(); ctx.arc(18,13,11,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#312347"; ctx.fillRect(22,10,3,4);
    ctx.fillStyle="#ffca42"; ctx.beginPath(); ctx.moveTo(8,3); ctx.lineTo(11,-5); ctx.lineTo(16,2); ctx.lineTo(21,-5); ctx.lineTo(25,4); ctx.fill();
    ctx.fillStyle="#f05b9e"; ctx.beginPath(); ctx.moveTo(6,25); ctx.lineTo(29,25); ctx.lineTo(34,46); ctx.lineTo(1,46); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#fff2ff"; ctx.fillRect(5,44,10,5); ctx.fillRect(22,44,10,5);
    ctx.fillStyle="#ffdc54"; ctx.beginPath(); ctx.arc(17,30,3,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawVillain(x,y,scale=1,defeated=false) {
    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
    ctx.fillStyle=defeated?"#a987bb":"#33233f";
    ctx.beginPath(); ctx.ellipse(43,45,43,35,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#713c86"; ctx.beginPath(); ctx.moveTo(12,24); ctx.lineTo(0,-8); ctx.lineTo(29,14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(62,23); ctx.lineTo(86,-8); ctx.lineTo(74,34); ctx.fill();
    ctx.fillStyle="#ff6390"; ctx.fillRect(23,35,10,5); ctx.fillRect(53,35,10,5);
    ctx.fillStyle="#d4b8ff"; ctx.beginPath(); ctx.moveTo(28,57); ctx.lineTo(42,65); ctx.lineTo(56,57); ctx.fill();
    ctx.fillStyle="#c5a5ff"; ctx.beginPath(); ctx.moveTo(35,21); ctx.lineTo(42,7); ctx.lineTo(49,21); ctx.fill();
    ctx.restore();
  }

  function background(colors,scroll=0) {
    const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,colors[0]); g.addColorStop(1,colors[1]);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    for(let i=0;i<18;i++) {
      const x=((i*91-scroll*.18)%(W+50)+W+50)%(W+50)-20;
      ctx.fillStyle=i%2?"#ffffff55":"#fff7a055";
      ctx.beginPath(); ctx.arc(x,70+(i*53%340),2+(i%3),0,Math.PI*2); ctx.fill();
    }
  }

  function drawStage() {
    const isBoss=state==="bossfight";
    const s=isBoss?{name:"The Eclipse Throne",width:1050,color:["#291c49","#9b4c83"],platforms:[[0,490,1050,50],[235,405,150,20],[470,335,150,20],[700,405,150,20]]}:stages[stageIndex];
    background(s.color,cameraX);
    ctx.save(); ctx.translate(-cameraX,0);
    for(const p of s.platforms) {
      ctx.fillStyle=stageIndex===1||isBoss?"#7664a8":stageIndex===2?"#ad5d4c":"#50a957";
      ctx.fillRect(...p); ctx.fillStyle="#d5f78b"; ctx.fillRect(p[0],p[1],p[2],7);
    }
    if(gem&&!gem.taken) {
      const bob=Math.sin(Date.now()/180)*5;
      ctx.save(); ctx.translate(gem.x,gem.y+bob); ctx.rotate(Math.PI/4);
      ctx.fillStyle=["#ff6fac","#8ce9ff","#ffc94d"][stageIndex]; ctx.fillRect(-14,-14,28,28);
      ctx.fillStyle="#fff"; ctx.fillRect(-7,-10,7,7); ctx.restore();
    }
    for(const e of enemies) if(e.alive) {
      ctx.fillStyle="#65c98b"; ctx.beginPath(); ctx.ellipse(e.x+17,e.y+17,18,15,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#fff"; ctx.fillRect(e.x+7,e.y+8,7,8); ctx.fillRect(e.x+21,e.y+8,7,8);
      ctx.fillStyle="#35264c"; ctx.fillRect(e.x+10,e.y+11,3,4); ctx.fillRect(e.x+24,e.y+11,3,4);
    }
    if(boss&&boss.hp>0) {
      drawVillain(boss.x,boss.y,1,boss.hitFlash>0);
      ctx.fillStyle="#21152d"; ctx.fillRect(boss.x+8,boss.y-17,70,8);
      ctx.fillStyle="#ff527d"; ctx.fillRect(boss.x+8,boss.y-17,70*boss.hp/boss.maxHp,8);
    }
    if(!isBoss) {
      const open=gem?.taken;
      ctx.fillStyle=open?"#fff28a":"#7d748e"; ctx.beginPath(); ctx.ellipse(s.width-48,450,24,39,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=open?"#c47cff":"#443d56"; ctx.beginPath(); ctx.ellipse(s.width-48,450,15,30,0,0,Math.PI*2); ctx.fill();
    }
    if(player.invulnerable<=0||Math.floor(player.invulnerable/6)%2===0) drawGirl(player.x,player.y);
    if(attackCooldown>12) {
      ctx.strokeStyle="#fff2a1"; ctx.lineWidth=7; ctx.beginPath();
      const ax=player.facing>0?player.x+player.w+8:player.x-22;
      ctx.arc(ax,player.y+25,21,-1.2,1.2); ctx.stroke();
    }
    ctx.restore();
    hud.textContent=isBoss?"FINAL BATTLE — Shadow Queen   |   Power gems: "+gemsOwned+"/3   |   Boss: "+boss.hp+"/"+boss.maxHp+"   |   Hearts: "+"♥ ".repeat(Math.max(0,player.health)):
      "Stage "+(stageIndex+1)+"/3: "+s.name+"   |   Power gems: "+gemsOwned+"/3   |   "+(gem?.taken?"Gem found! Reach the glowing portal →":"Find the lost gem!");
    if(messageTimer>0) banner(message);
  }

  function banner(text) {
    ctx.fillStyle="#201632dc"; ctx.fillRect(110,16,W-220,42);
    ctx.textAlign="center"; ctx.fillStyle="white"; ctx.font="bold 18px Trebuchet MS"; ctx.fillText(text,W/2,43);
  }

  function textLines(lines, y=370) {
    ctx.textAlign="center"; ctx.fillStyle="#fff"; ctx.font="bold 24px Trebuchet MS";
    lines.forEach((line,i)=>ctx.fillText(line,W/2,y+i*34));
    ctx.font="16px Trebuchet MS"; ctx.fillStyle="#fff3bc"; ctx.fillText("Tap the game or press Enter to continue",W/2,505);
  }

  function drawCutscene() {
    background(state==="ending"?["#ffbf68","#f878a8"]:["#342554","#9e7bc9"]);
    if(state==="intro") {
      drawVillain(590,210,1.7); drawGirl(270,300,1.5);
      for(let i=0;i<3;i++) {
        ctx.fillStyle=["#ff6fac","#8ce9ff","#ffc94d"][i];
        ctx.beginPath(); ctx.arc(420+i*55,280+Math.sin(Date.now()/220+i)*8,13,0,Math.PI*2); ctx.fill();
      }
      textLines(["SHADOW QUEEN: These three gems will be mine!","She steals the gems that hold the heroine's magic.","Lila must cross three lands to get her powers back."],390);
    } else if(state==="transition") {
      drawGirl(160,270,1.3);
      ctx.fillStyle=["#ff6fac","#8ce9ff","#ffc94d"][stageIndex]; ctx.beginPath(); ctx.arc(490,300,34,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#fff"; ctx.font="bold 28px Trebuchet MS"; ctx.textAlign="center";
      ctx.fillText(powerNames[stageIndex]+" restored!",W/2,170);
      const nextName=stageIndex<2?stages[stageIndex+1].name:"The Eclipse Throne";
      textLines(["Gem "+(stageIndex+1)+" of 3 shines again.","Lila gains the power of "+powerNames[stageIndex]+".","Next: "+nextName+"."],365);
    } else if(state==="bossIntro") {
      drawGirl(220,300,1.4); drawVillain(640,245,1.65);
      textLines(["SHADOW QUEEN: You found every gem—but your magic","cannot stop me! Lila: Then I'll use it to save everyone!","Defeat the Shadow Queen! Attack when you are close."],390);
    } else {
      drawGirl(290,270,1.55); drawVillain(625,250,1.5,true);
      for(let i=0;i<3;i++) { ctx.fillStyle=["#ff6fac","#8ce9ff","#ffc94d"][i]; ctx.beginPath(); ctx.arc(470+i*32,200,11,0,Math.PI*2); ctx.fill(); }
      textLines(["The three gems combine and break the shadow crown.","The Shadow Queen is free from its dark spell!","Lila returns the gems' magic to the kingdom. The end!"],390);
    }
  }

  function drawTitle() {
    background(["#70caff","#e4a5e8"]);
    drawGirl(450,245,1.8); drawVillain(690,280,.9);
    ctx.textAlign="center"; ctx.fillStyle="#fff"; ctx.font="bold 58px Trebuchet MS"; ctx.fillText("LILA AND THE LOST GEMS",W/2,145);
    ctx.font="bold 24px Trebuchet MS"; ctx.fillText("A magical platform adventure",W/2,205);
    ctx.font="bold 22px Trebuchet MS"; ctx.fillStyle="#fff5b8"; ctx.fillText("Tap the game or press Enter to begin",W/2,440);
    ctx.font="17px Trebuchet MS"; ctx.fillStyle="#fff"; ctx.fillText("Move ◀ ▶   Jump ▲   Attack ✦",W/2,475);
    if(message) { ctx.font="18px Trebuchet MS"; ctx.fillText(message,W/2,515); }
  }

  function draw() {
    if(state==="title") { drawTitle(); return; }
    if(["intro","transition","bossIntro","ending"].includes(state)) { drawCutscene(); return; }
    drawStage();
  }

  window.addEventListener("keydown",e=>{
    const k=e.key;
    if(["ArrowLeft","ArrowRight","ArrowUp"," "].includes(k)) e.preventDefault();
    keys.add(k);
    if(state==="title"&&(k==="Enter"||k===" ")) startStory();
    else if(["intro","transition","bossIntro","ending"].includes(state)&&(k==="Enter"||k===" "||k==="x"||k==="X")) nextScene();
    if((k==="ArrowUp"||k==="w"||k==="W"||k===" ")&&(state==="playing"||state==="bossfight")&&player.onGround) { player.vy=-12.5; player.onGround=false; }
    if(k==="x"||k==="X") attack();
  });
  window.addEventListener("keyup",e=>keys.delete(e.key));
  window.addEventListener("blur",()=>keys.clear());
  canvas.addEventListener("pointerup",()=>{
    if(state==="title") startStory();
    else if(["intro","transition","bossIntro","ending"].includes(state)) nextScene();
  });

  function frame(time) {
    const dt=lastTime?time-lastTime:16.67; lastTime=time;
    update(dt); draw(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
