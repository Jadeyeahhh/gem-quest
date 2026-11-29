/* Pause, settings, saved stage checkpoints, and boss health UI. Loaded before game.js. */
(() => {
  const canvas = document.getElementById("game");
  const hud = document.getElementById("hud");
  const shell = document.querySelector(".game-shell");
  if (!canvas || !hud || !shell) return;

  const saveKey = "gem-quest-progress-v1";
  const nativeRAF = window.requestAnimationFrame.bind(window);
  let paused = false;
  let deferredFrames = [];
  const downKeys = new Set();
  let progress = { checkpoint: 0, bestStage: 0, gems: 0, defeatedQueen: false };
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || "null");
    if (saved && Number.isInteger(saved.checkpoint)) progress = { ...progress, ...saved };
  } catch (_) {}

  window.requestAnimationFrame = callback => nativeRAF(time => {
    if (paused) deferredFrames.push(callback);
    else callback(time);
  });

  function save() {
    try { localStorage.setItem(saveKey, JSON.stringify(progress)); } catch (_) {}
    updateProgressText();
  }

  function injectStyles() {
    const style = document.createElement("style");
    style.textContent = `
      .game-shell { position: relative; }
      #pause-button { position:absolute; z-index:5; top:12px; right:12px; border:2px solid #fff; border-radius:999px; padding:8px 14px; color:#fff; background:#32256acc; font:bold 15px "Trebuchet MS",sans-serif; cursor:pointer; touch-action:manipulation; }
      #game-menu { position:fixed; z-index:10000; display:none; place-items:center; padding:18px; box-sizing:border-box; border:3px solid #fff; border-radius:14px; color:#fff; background:#21172df2; box-shadow:0 12px 36px #160d2c99; font: bold 18px "Trebuchet MS",sans-serif; text-align:center; }
      #game-menu.open { display:grid; }
      #game-menu .menu-content { width:min(440px,100%); }
      #game-menu h2 { margin:0 0 12px; color:#ffe275; }
      #game-menu p { margin:8px 0 14px; font-size:15px; line-height:1.4; }
      #game-menu label { display:grid; grid-template-columns: minmax(110px,1fr) 2fr 3em; align-items:center; gap:8px; margin:12px 0; text-align:left; font-size:15px; }
      #game-menu input[type=range] { width:100%; accent-color:#ffe275; }
      #game-menu button { margin:6px; border:2px solid #fff; border-radius:10px; padding:10px 16px; color:#fff; background:#64468d; font:bold 15px "Trebuchet MS",sans-serif; cursor:pointer; }
      #boss-health { position:fixed; z-index:4; display:none; height:18px; border:2px solid #fff; border-radius:999px; overflow:hidden; background:#291a35dd; box-shadow:0 2px 9px #24133c88; pointer-events:none; }
      #boss-health-fill { width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#ff568e,#ffb1d0); transition:width 180ms ease; }
      #boss-health-label { position:fixed; z-index:4; display:none; color:#fff; font:bold 13px "Trebuchet MS",sans-serif; text-align:center; text-shadow:0 1px 3px #20112d; pointer-events:none; }
      @media(max-width:700px) { #pause-button { top:7px; right:7px; padding:7px 10px; font-size:13px; } #game-menu label { grid-template-columns:90px 1fr 2.5em; gap:5px; } }
    `;
    document.head.append(style);
  }

  injectStyles();
  const pauseButton = document.createElement("button");
  pauseButton.id = "pause-button";
  pauseButton.type = "button";
  pauseButton.textContent = "Ⅱ Pause";
  pauseButton.setAttribute("aria-label", "Pause game and open settings");
  shell.append(pauseButton);

  const menu = document.createElement("section");
  menu.id = "game-menu";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "game-menu-title");
  menu.innerHTML = `<div class="menu-content"><h2 id="game-menu-title">Paused</h2><p id="saved-progress"></p><label for="music-volume">Music <input id="music-volume" type="range" min="0" max="100" value="22"><span id="music-value">22%</span></label><label for="sfx-volume">Sound effects <input id="sfx-volume" type="range" min="0" max="100" value="100"><span id="sfx-value">100%</span></label><button id="resume-game" type="button">Resume</button></div>`;
  document.body.append(menu);

  const bossBar = document.createElement("div");
  bossBar.id = "boss-health";
  bossBar.setAttribute("role", "progressbar");
  bossBar.setAttribute("aria-label", "Shadow Queen health");
  bossBar.setAttribute("aria-valuemin", "0");
  bossBar.innerHTML = '<div id="boss-health-fill"></div>';
  document.body.append(bossBar);
  const bossLabel = document.createElement("div");
  bossLabel.id = "boss-health-label";
  bossLabel.textContent = "SHADOW QUEEN";
  document.body.append(bossLabel);

  function placeOverlays() {
    const rect = canvas.getBoundingClientRect();
    Object.assign(menu.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    Object.assign(bossBar.style, { left: `${rect.left + rect.width * 0.25}px`, top: `${rect.top + 16}px`, width: `${rect.width * 0.5}px` });
    Object.assign(bossLabel.style, { left: `${rect.left + rect.width * 0.25}px`, top: `${rect.top - 4}px`, width: `${rect.width * 0.5}px` });
  }
  window.addEventListener("resize", placeOverlays);
  window.addEventListener("scroll", placeOverlays, true);
  placeOverlays();

  function updateProgressText() {
    const saved = document.getElementById("saved-progress");
    if (!saved) return;
    const stage = progress.checkpoint ? `Stage ${progress.checkpoint}/3 checkpoint` : "No stage checkpoint yet";
    saved.textContent = `Saved locally · ${stage} · Best stage ${progress.bestStage || 0}/3 · Gems ${progress.gems || 0}/3${progress.defeatedQueen ? " · Queen defeated" : ""}. Defeats restart at the current stage checkpoint.`;
  }
  updateProgressText();

  const audio = () => window.GemQuestAudio;
  const musicSlider = menu.querySelector("#music-volume");
  const sfxSlider = menu.querySelector("#sfx-volume");
  function syncVolumes() {
    const volumes = audio()?.getVolumes?.() || { music: 0.22, sfx: 1 };
    musicSlider.value = String(Math.round(volumes.music * 100));
    sfxSlider.value = String(Math.round(volumes.sfx * 100));
    menu.querySelector("#music-value").textContent = `${musicSlider.value}%`;
    menu.querySelector("#sfx-value").textContent = `${sfxSlider.value}%`;
  }
  function setVolumes() {
    audio()?.setVolumes?.({ music: Number(musicSlider.value) / 100, sfx: Number(sfxSlider.value) / 100 });
    menu.querySelector("#music-value").textContent = `${musicSlider.value}%`;
    menu.querySelector("#sfx-value").textContent = `${sfxSlider.value}%`;
  }
  musicSlider.addEventListener("input", setVolumes);
  sfxSlider.addEventListener("input", setVolumes);
  syncVolumes();

  function releaseKeys() {
    for (const key of downKeys) window.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
    downKeys.clear();
  }
  function setPaused(value) {
    if (paused === value) return;
    if (value) releaseKeys();
    paused = value;
    menu.classList.toggle("open", paused);
    pauseButton.textContent = paused ? "▶ Resume" : "Ⅱ Pause";
    pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game and open settings");
    if (!paused) {
      const callbacks = deferredFrames;
      deferredFrames = [];
      callbacks.forEach(callback => nativeRAF(callback));
    } else {
      menu.querySelector("#game-menu-title").focus?.();
    }
  }
  pauseButton.addEventListener("click", () => setPaused(!paused));
  menu.querySelector("#resume-game").addEventListener("click", () => setPaused(false));

  window.addEventListener("keydown", event => {
    if (event.key === "p" || event.key === "P" || event.key === "Escape") {
      if (event.target instanceof HTMLInputElement && event.target.type === "range") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setPaused(!paused);
      return;
    }
    if (paused) {
      if (event.target instanceof HTMLInputElement && event.target.type === "range") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    downKeys.add(event.key);
  }, true);
  window.addEventListener("keyup", event => {
    if (paused) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    downKeys.delete(event.key);
  }, true);
  window.addEventListener("blur", releaseKeys);

  function updateHud() {
    const text = hud.textContent || "";
    const stageMatch = text.match(/Stage\s+(\d)\/3/);
    const gemMatch = text.match(/Gems:\s*(\d+)\/3/);
    const queenMatch = text.match(/Queen:\s*(\d+)\/(\d+)/);
    if (stageMatch) {
      const stage = Number(stageMatch[1]);
      progress.checkpoint = stage;
      progress.bestStage = Math.max(progress.bestStage || 0, stage);
    }
    if (gemMatch) progress.gems = Math.max(progress.gems || 0, Number(gemMatch[1]));
    if (queenMatch) {
      const current = Number(queenMatch[1]);
      const maximum = Number(queenMatch[2]) || 1;
      bossBar.style.display = "block";
      bossLabel.style.display = "block";
      bossBar.style.width = `${Math.max(0, Math.min(1, canvas.getBoundingClientRect().width * 0.5))}px`;
      bossBar.querySelector("#boss-health-fill").style.width = `${Math.max(0, Math.min(100, current / maximum * 100))}%`;
      bossBar.setAttribute("aria-valuemax", String(maximum));
      bossBar.setAttribute("aria-valuenow", String(current));
      bossLabel.textContent = `SHADOW QUEEN · ${current}/${maximum}`;
      if (current === 0) progress.defeatedQueen = true;
    } else {
      bossBar.style.display = "none";
      bossLabel.style.display = "none";
    }
    save();
  }
  new MutationObserver(updateHud).observe(hud, { childList: true, characterData: true, subtree: true });
  updateHud();
})();
