(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas?.getContext("2d");
  const hud = document.getElementById("hud");
  if (!canvas || !ctx) {
    document.body.insertAdjacentHTML("beforeend", '<p style="color:white">Gem Quest could not start: the game canvas is missing.</p>');
    return;
  }

  const W = canvas.width;
  const H = canvas.height;
  const keys = new Set();
  let state = "title";
  let stageIndex = 0;
  let cameraX = 0;
  let gemsCollected = 0;
  let lastTime = 0;
  let attackCooldown = 0;
  let messageTimer = 0;
  let message = "";

  const stages = [
    {
      name: "Sunny Hills", width: 1900,
      platforms: [[0, 490, 1900, 50], [260, 400, 180, 20], [540, 330, 180, 20], [850, 410, 200, 20], [1170, 340, 180, 20], [1460, 400, 200, 20]],
      gems: [[330, 360], [610, 290], [930, 370], [1235, 300], [1530, 360]],
      enemies: [[700, 458], [1320, 458]], boss: false
    },
    {
      name: "Crystal Cavern", width: 2100,
      platforms: [[0, 490, 2100, 50], [200, 390, 180, 20], [470, 320, 180, 20], [760, 390, 180, 20], [1050, 310, 180, 20], [1370, 390, 180, 20], [1660, 320, 180, 20]],
      gems: [[270, 350], [540, 280], [820, 350], [1110, 270], [1430, 350], [1715, 280]],
      enemies: [[600, 458], [1170, 458], [1810, 458]], boss: false
    },
    {
      name: "Dragon's Lair", width: 1800,
      platforms: [[0, 490, 1800, 50], [260, 390, 190, 20], [600, 320, 190, 20], [950, 390, 190, 20], [1270, 320, 190, 20]],
      gems: [[320, 350], [660, 280], [1010, 350], [1330, 280]],
      enemies: [], boss: true
    }
  ];

  let player;
  let enemies;
  let gems;
  let boss;

  function loadStage(index) {
    stageIndex = index;
    const stage = stages[stageIndex];
    player = { x: 70, y: 420, w: 34, h: 48, vx: 0, vy: 0, speed: 4.2, onGround: false, facing: 1, health: 3, invulnerable: 0 };
    enemies = stage.enemies.map(([x, y], i) => ({ x, y, startX: x, w: 34, h: 32, dir: i % 2 ? -1 : 1, alive: true }));
    gems = stage.gems.map(([x, y]) => ({ x, y, taken: false, bob: Math.random() * 6 }));
    boss = stage.boss ? { x: stage.width - 270, y: 408, w: 78, h: 78, hp: 5, hitFlash: 0 } : null;
    cameraX = 0;
    gemsCollected = 0;
  }

  function beginGame() {
    loadStage(0);
    state = "playing";
    message = "Collect every gem to open the portal!";
    messageTimer = 180;
  }

  function intersects(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function showMessage(text) {
    message = text;
    messageTimer = 150;
  }

  function update(dt) {
    if (state !== "playing") return;
    const stage = stages[stageIndex];
    const scale = Math.min(dt / 16.67, 2);
    attackCooldown = Math.max(0, attackCooldown - scale);
    messageTimer = Math.max(0, messageTimer - scale);
    player.invulnerable = Math.max(0, player.invulnerable - scale);
    if (boss) boss.hitFlash = Math.max(0, boss.hitFlash - scale);

    const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A");
    const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D");
    player.vx = (right ? 1 : 0) - (left ? 1 : 0);
    if (player.vx) player.facing = Math.sign(player.vx);
    player.vx *= player.speed * scale;
    player.x = Math.max(0, Math.min(stage.width - player.w, player.x + player.vx));

    player.vy += 0.58 * scale;
    player.y += player.vy * scale;
    player.onGround = false;
    for (const p of stage.platforms) {
      const overlapsX = player.x + player.w > p[0] && player.x < p[0] + p[2];
      const wasAbove = player.y + player.h - player.vy * scale <= p[1] + 4;
      if (overlapsX && player.vy >= 0 && wasAbove && player.y + player.h >= p[1] && player.y + player.h <= p[1] + 24) {
        player.y = p[1] - player.h;
        player.vy = 0;
        player.onGround = true;
      }
    }
    if (player.y > H + 100) {
      player.health--;
      if (player.health <= 0) { state = "title"; showMessage("Oh no! Press Enter to try again."); }
      else { player.x = Math.max(40, player.x - 100); player.y = 390; player.vy = 0; showMessage("Careful! You have " + player.health + " hearts left."); }
    }

    for (const gem of gems) {
      if (!gem.taken && intersects(player, { x: gem.x - 12, y: gem.y - 12, w: 24, h: 24 })) {
        gem.taken = true;
        gemsCollected++;
      }
    }

    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      enemy.x += enemy.dir * 1.15 * scale;
      if (Math.abs(enemy.x - enemy.startX) > 85) enemy.dir *= -1;
      if (intersects(player, enemy) && player.invulnerable <= 0) {
        player.health--;
        player.invulnerable = 80;
        player.vy = -7;
        showMessage("Ouch! " + player.health + " hearts left.");
        if (player.health <= 0) { state = "title"; showMessage("Oh no! Press Enter to try again."); }
      }
    }

    if (boss && boss.hp > 0) {
      const dx = (player.x + player.w / 2) - (boss.x + boss.w / 2);
      if (Math.abs(dx) > 95) boss.x += Math.sign(dx) * 0.7 * scale;
      if (intersects(player, boss) && player.invulnerable <= 0) {
        player.health--;
        player.invulnerable = 90;
        player.vy = -8;
        showMessage("The dragon hit you! " + player.health + " hearts left.");
        if (player.health <= 0) { state = "title"; showMessage("Oh no! Press Enter to try again."); }
      }
    }

    const allGems = gemsCollected === gems.length;
    const bossDefeated = !boss || boss.hp <= 0;
    if (player.x > stage.width - 95 && allGems && bossDefeated) {
      if (stageIndex < stages.length - 1) {
        loadStage(stageIndex + 1);
        showMessage("Stage " + (stageIndex + 1) + ": " + stages[stageIndex].name + "!");
      } else {
        state = "won";
      }
    }
    cameraX = Math.max(0, Math.min(stage.width - W, player.x - W * 0.38));
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, stageIndex === 1 ? "#29275d" : stageIndex === 2 ? "#452452" : "#71c7ff");
    gradient.addColorStop(1, stageIndex === 1 ? "#51408a" : stageIndex === 2 ? "#b44b68" : "#d8f6ff");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = ((i * 170 - cameraX * 0.25) % (W + 180) + W + 180) % (W + 180) - 70;
      ctx.fillStyle = stageIndex === 1 ? "#ffffff12" : "#ffffff40";
      ctx.beginPath(); ctx.arc(x, 90 + (i % 3) * 42, 24 + (i % 2) * 12, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw() {
    drawBackground();
    if (state === "title") {
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff"; ctx.font = "bold 54px Trebuchet MS"; ctx.fillText("GEM QUEST", W / 2, 190);
      ctx.font = "22px Trebuchet MS"; ctx.fillText("Explore, collect gems, and save the kingdom!", W / 2, 245);
      ctx.font = "bold 24px Trebuchet MS"; ctx.fillText("Press Enter or Space to start", W / 2, 330);
      if (messageTimer > 0) { ctx.font = "18px Trebuchet MS"; ctx.fillText(message, W / 2, 390); }
      return;
    }
    if (state === "won") {
      ctx.textAlign = "center"; ctx.fillStyle = "#fff";
      ctx.font = "bold 52px Trebuchet MS"; ctx.fillText("YOU SAVED THE KINGDOM!", W / 2, 210);
      ctx.font = "24px Trebuchet MS"; ctx.fillText("All gems collected. Press Enter to play again.", W / 2, 275);
      return;
    }
    const stage = stages[stageIndex];
    ctx.save(); ctx.translate(-cameraX, 0);
    for (const p of stage.platforms) {
      ctx.fillStyle = stageIndex === 1 ? "#8271c9" : stageIndex === 2 ? "#a84f62" : "#55a64b";
      ctx.fillRect(p[0], p[1], p[2], p[3]);
      ctx.fillStyle = stageIndex === 1 ? "#c2b9ff" : stageIndex === 2 ? "#f39b72" : "#8de46d";
      ctx.fillRect(p[0], p[1], p[2], 8);
    }
    for (const gem of gems) if (!gem.taken) {
      const bob = Math.sin(Date.now() / 180 + gem.bob) * 5;
      ctx.save(); ctx.translate(gem.x, gem.y + bob); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#ffdc42"; ctx.fillRect(-10, -10, 20, 20);
      ctx.fillStyle = "#fff3a0"; ctx.fillRect(-5, -8, 6, 6); ctx.restore();
    }
    for (const enemy of enemies) if (enemy.alive) {
      ctx.fillStyle = "#e94f72"; ctx.beginPath(); ctx.ellipse(enemy.x + 17, enemy.y + 17, 18, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "white"; ctx.fillRect(enemy.x + 7, enemy.y + 8, 7, 8); ctx.fillRect(enemy.x + 21, enemy.y + 8, 7, 8);
      ctx.fillStyle = "#382047"; ctx.fillRect(enemy.x + 10, enemy.y + 11, 3, 4); ctx.fillRect(enemy.x + 24, enemy.y + 11, 3, 4);
    }
    if (boss && boss.hp > 0) {
      ctx.fillStyle = boss.hitFlash > 0 ? "#fff" : "#7d2c75";
      ctx.beginPath(); ctx.ellipse(boss.x + 39, boss.y + 43, 41, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f7b642"; ctx.beginPath(); ctx.moveTo(boss.x + 13, boss.y + 20); ctx.lineTo(boss.x + 2, boss.y - 3); ctx.lineTo(boss.x + 25, boss.y + 9); ctx.fill();
      ctx.beginPath(); ctx.moveTo(boss.x + 57, boss.y + 20); ctx.lineTo(boss.x + 76, boss.y - 3); ctx.lineTo(boss.x + 67, boss.y + 27); ctx.fill();
      ctx.fillStyle = "white"; ctx.fillRect(boss.x + 20, boss.y + 31, 12, 13); ctx.fillRect(boss.x + 48, boss.y + 31, 12, 13);
      ctx.fillStyle = "#222"; ctx.fillRect(boss.x + 25, boss.y + 35, 5, 7); ctx.fillRect(boss.x + 52, boss.y + 35, 5, 7);
      ctx.fillStyle = "#32123c"; ctx.fillRect(boss.x + 12, boss.y - 18, 54, 8); ctx.fillStyle = "#ff5368"; ctx.fillRect(boss.x + 12, boss.y - 18, 54 * boss.hp / 5, 8);
    }
    // Portal is bright when the stage goal is complete.
    const ready = gemsCollected === gems.length && (!boss || boss.hp <= 0);
    ctx.fillStyle = ready ? "#fff07a" : "#8e8d9c";
    ctx.beginPath(); ctx.ellipse(stage.width - 55, 450, 25, 40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ready ? "#b16dff" : "#565563"; ctx.beginPath(); ctx.ellipse(stage.width - 55, 450, 15, 30, 0, 0, Math.PI * 2); ctx.fill();

    if (player.invulnerable <= 0 || Math.floor(player.invulnerable / 6) % 2 === 0) {
      // Hero
      ctx.fillStyle = "#3157c8"; ctx.fillRect(player.x + 4, player.y + 17, 27, 31);
      ctx.fillStyle = "#f3bc8e"; ctx.fillRect(player.x + 5, player.y, 26, 22);
      ctx.fillStyle = "#6036a4"; ctx.fillRect(player.x + 2, player.y - 4, 33, 9);
      ctx.fillStyle = "#222"; ctx.fillRect(player.x + (player.facing > 0 ? 23 : 8), player.y + 9, 4, 5);
      ctx.fillStyle = "#26326b"; ctx.fillRect(player.x + 5, player.y + 44, 10, 5); ctx.fillRect(player.x + 21, player.y + 44, 10, 5);
    }
    if (attackCooldown > 8) {
      ctx.strokeStyle = "#fff27a"; ctx.lineWidth = 6; ctx.beginPath();
      const ax = player.facing > 0 ? player.x + player.w + 4 : player.x - 26;
      ctx.arc(ax, player.y + 25, 20, -1.2, 1.2); ctx.stroke();
    }
    ctx.restore();

    const remaining = gems.length - gemsCollected;
    const gateStatus = remaining ? "Collect " + remaining + " gem" + (remaining === 1 ? "" : "s") : (boss && boss.hp > 0 ? "Defeat the dragon!" : "Portal is open!");
    hud.textContent = "Stage " + (stageIndex + 1) + ": " + stage.name + "   |   💎 " + gemsCollected + "/" + gems.length + "   |   " + "♥ ".repeat(Math.max(0, player.health)) + "   |   " + gateStatus + (boss && boss.hp > 0 ? "   |   Dragon: " + boss.hp + "/5" : "");
    if (messageTimer > 0) {
      ctx.fillStyle = "#1c184dcc"; ctx.fillRect(W / 2 - 230, 18, 460, 38);
      ctx.textAlign = "center"; ctx.fillStyle = "white"; ctx.font = "bold 17px Trebuchet MS"; ctx.fillText(message, W / 2, 43);
    }
  }

  function attack() {
    if (state !== "playing" || attackCooldown > 0) return;
    attackCooldown = 18;
    const box = { x: player.facing > 0 ? player.x + player.w : player.x - 48, y: player.y + 4, w: 48, h: player.h - 4 };
    for (const enemy of enemies) if (enemy.alive && intersects(box, enemy)) enemy.alive = false;
    if (boss && boss.hp > 0 && intersects(box, boss)) {
      boss.hp--;
      boss.hitFlash = 8;
      showMessage(boss.hp ? "Dragon hit! " + boss.hp + " more to go!" : "The dragon is defeated!");
    }
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(key)) event.preventDefault();
    keys.add(key);
    if (state === "title" && (key === "Enter" || key === " ")) beginGame();
    else if (state === "won" && (key === "Enter" || key === " ")) beginGame();
    if ((key === "ArrowUp" || key === "w" || key === "W" || key === " ") && state === "playing" && player.onGround) {
      player.vy = -12.5; player.onGround = false;
    }
    if (key === "x" || key === "X") attack();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key));
  window.addEventListener("blur", () => keys.clear());

  function frame(time) {
    const dt = lastTime ? time - lastTime : 16.67;
    lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  loadStage(0);
  requestAnimationFrame(frame);
})();
