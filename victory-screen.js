(() => {
  const hud = document.getElementById("hud");
  const canvas = document.getElementById("game");
  if (!hud || !canvas) return;

  let screen = null;

  function placeScreen() {
    if (!screen) return;
    const rect = canvas.getBoundingClientRect();
    Object.assign(screen.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`
    });
  }

  function returnToTitle() {
    window.location.reload();
  }

  function showVictory() {
    if (screen) return;
    screen = document.createElement("div");
    screen.setAttribute("role", "dialog");
    screen.setAttribute("aria-modal", "true");
    screen.setAttribute("aria-labelledby", "victory-title");
    Object.assign(screen.style, {
      position: "fixed",
      zIndex: "9999",
      display: "grid",
      placeItems: "center",
      padding: "24px",
      boxSizing: "border-box",
      border: "4px solid white",
      borderRadius: "14px",
      background: "radial-gradient(ellipse at 50% 35%, #68468f 0%, #2b204e 75%)",
      color: "white",
      textAlign: "center",
      fontFamily: '"Trebuchet MS", sans-serif',
      boxShadow: "0 16px 40px #2d1d7366",
      cursor: "pointer",
      touchAction: "manipulation"
    });

    const content = document.createElement("div");
    const title = document.createElement("h1");
    title.id = "victory-title";
    title.textContent = "VICTORY!";
    Object.assign(title.style, { margin: "0 0 16px", fontSize: "clamp(36px, 8vw, 72px)", color: "#ffe275", textShadow: "0 3px 12px #ff78b8" });
    const message = document.createElement("p");
    message.textContent = "The Shadow Queen is defeated! Lila saved the gems!";
    Object.assign(message.style, { margin: "0 0 28px", fontSize: "clamp(18px, 3.5vw, 30px)" });
    const prompt = document.createElement("p");
    prompt.textContent = "Press ENTER or SPACE, or tap to return to the title screen";
    Object.assign(prompt.style, { margin: "0", fontSize: "clamp(14px, 2.5vw, 21px)", lineHeight: "1.5" });
    content.append(title, message, prompt);
    screen.append(content);
    screen.addEventListener("pointerup", returnToTitle);
    document.body.append(screen);
    placeScreen();
    window.addEventListener("resize", placeScreen);
    window.addEventListener("scroll", placeScreen, true);
  }

  window.addEventListener("keydown", event => {
    if (!screen || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    returnToTitle();
  }, true);

  const observer = new MutationObserver(() => {
    if (/Queen:\s*0\/\d+/.test(hud.textContent || "")) showVictory();
  });
  observer.observe(hud, { childList: true, characterData: true, subtree: true });
  if (/Queen:\s*0\/\d+/.test(hud.textContent || "")) showVictory();
})();
