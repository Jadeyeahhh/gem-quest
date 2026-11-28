(() => {
  const controls = document.getElementById("touch-controls");
  const canvas = document.getElementById("game");
  if (!controls || !canvas) return;

  function sendKey(type, key) {
    window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  }

  for (const button of controls.querySelectorAll("[data-key]")) {
    const key = button.dataset.key;
    const press = (event) => {
      event.preventDefault();
      if (button.dataset.pointer === String(event.pointerId)) return;
      button.dataset.pointer = String(event.pointerId);
      button.classList.add("is-pressed");
      try { button.setPointerCapture(event.pointerId); } catch (_) {}
      sendKey("keydown", key);
    };
    const release = (event) => {
      if (button.dataset.pointer !== String(event.pointerId)) return;
      delete button.dataset.pointer;
      button.classList.remove("is-pressed");
      sendKey("keyup", key);
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  // On phones, tapping the title screen starts the game; Enter is ignored during play.
  canvas.addEventListener("pointerup", () => {
    if (window.matchMedia("(pointer: coarse)").matches) sendKey("keydown", "Enter");
  });
})();
