/* Gem Quest adaptive audio — Web Audio API, no external assets */
(() => {
  let context = null;
  let master = null;
  let musicGain = null;
  let musicTimer = null;
  let currentMood = null;

  function ensureAudio() {
    if (context) {
      if (context.state === "suspended") context.resume().catch(() => {});
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.38;
    master.connect(context.destination);
    musicGain = context.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(master);
  }

  function tone(frequency, start, duration, options = {}) {
    ensureAudio();
    if (!context) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = options.type || "sine";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime + start);

    if (options.slide) {
      oscillator.frequency.exponentialRampToValueAtTime(options.slide, context.currentTime + start + duration);
    }

    gain.gain.setValueAtTime(0.0001, context.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(options.volume || 0.14, context.currentTime + start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + duration);

    oscillator.connect(gain);
    gain.connect(options.music ? musicGain : master);
    oscillator.start(context.currentTime + start);
    oscillator.stop(context.currentTime + start + duration + 0.03);
  }

  function playNotes(notes, spacing = 0.22, options = {}) {
    notes.forEach((note, index) => {
      if (note) tone(note, index * spacing, options.duration || 0.18, { ...options, music: true });
    });
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  }

  function startMusic(mood) {
    ensureAudio();
    if (!context || currentMood === mood) return;
    currentMood = mood;
    stopMusic();

    if (mood === "title") {
      const melody = [261.63, 329.63, 392.0, 329.63, 440.0, 392.0, 329.63, 293.66];
      const chord = [196.0, 246.94, 293.66];
      const tick = () => { playNotes(melody, 0.28, { duration: 0.22, volume: 0.10, type: "triangle" }); chord.forEach(f => tone(f, 0, 2.1, { volume: 0.025, type: "sine", music: true })); };
      tick(); musicTimer = setInterval(tick, 2250);
    } else if (mood === "explore") {
      const melody = [329.63, 392.0, 440.0, 392.0, 493.88, 440.0, 392.0, 349.23];
      const tick = () => playNotes(melody, 0.25, { duration: 0.20, volume: 0.085, type: "triangle" });
      tick(); musicTimer = setInterval(tick, 2000);
    } else if (mood === "boss") {
      const melody = [98.0, 98.0, 116.54, 98.0, 130.81, 116.54, 98.0, 87.31];
      const tick = () => playNotes(melody, 0.18, { duration: 0.14, volume: 0.10, type: "sawtooth" });
      tick(); musicTimer = setInterval(tick, 1450);
    } else if (mood === "victory") {
      stopMusic();
      playNotes([261.63, 329.63, 392.0, 523.25, 659.25, 783.99], 0.17, { duration: 0.42, volume: 0.16, type: "triangle" });
      setTimeout(() => playNotes([392.0, 523.25, 659.25, 783.99], 0.16, { duration: 0.48, volume: 0.13, type: "sine" }), 850);
    }
  }

  function sfx(name) {
    ensureAudio();
    if (!context) return;

    if (name === "jump") {
      tone(240, 0, 0.12, { slide: 420, volume: 0.10, type: "square" });
    } else if (name === "gem") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.08, 0.35, { volume: 0.13, type: "triangle" }));
    } else if (name === "attack") {
      tone(180, 0, 0.09, { slide: 90, volume: 0.11, type: "sawtooth" });
    } else if (name === "hurt") {
      tone(220, 0, 0.24, { slide: 75, volume: 0.13, type: "sawtooth" });
    } else if (name === "bossHit") {
      tone(110, 0, 0.16, { slide: 55, volume: 0.16, type: "square" });
    }
  }

  window.GemQuestAudio = { ensureAudio, startMusic, sfx };

  function unlock() {
    ensureAudio();
    if (document.getElementById("hud")?.textContent.includes("FINAL BATTLE") && currentMood !== "boss") startMusic("boss");
  }

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);

  const hud = document.getElementById("hud");
  if (hud) {
    startMusic("title");
    new MutationObserver(() => {
      const text = hud.textContent || "";
      if (text.includes("FINAL BATTLE")) startMusic("boss");
      else if (/Queen:\s*0\//.test(text)) startMusic("victory");
      else if (/Stage \d\/3/.test(text)) startMusic("explore");
    }).observe(hud, { childList: true, characterData: true, subtree: true });
  }
})();
