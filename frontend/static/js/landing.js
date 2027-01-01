const examples = document.querySelector(".examples");
const toggle = examples.querySelector(".motion-toggle");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function openAnswer(hash) {
  const answer = document.getElementById(hash.slice(1));
  if (answer instanceof HTMLDetailsElement) answer.open = true;
}

openAnswer(location.hash);
window.addEventListener("hashchange", () => openAnswer(location.hash));
document.querySelectorAll('footer a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => openAnswer(link.hash));
});

for (const group of examples.querySelectorAll(".finds")) {
  const copy = group.cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  group.after(copy);
}

function updateMotion() {
  toggle.hidden = reduced.matches;
  examples.classList.toggle("moving", !reduced.matches);
}

updateMotion();
reduced.addEventListener("change", updateMotion);
toggle.addEventListener("click", () => {
  const paused = examples.classList.toggle("paused");
  toggle.textContent = paused ? "Resume motion" : "Pause motion";
});

if ("IntersectionObserver" in window && !reduced.matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.intersectionRatio < 0.15) continue;
        entry.target.classList.remove("waiting");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
  );

  document.querySelectorAll("#how li, .faq, .join").forEach((element) => {
    element.classList.add("waiting");
    observer.observe(element);
  });
}

const menu = document.querySelector(".menu");
const header = document.querySelector("header");
const navigation = document.querySelector("#navigation");
menu.hidden = false;

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
}

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", () => setMenu(false));
for (const event of ["focusin", "click"]) {
  document.addEventListener(event, (e) => {
    if (!header.contains(e.target)) setMenu(false);
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});

const entryLinks = [...document.querySelectorAll('a[href="/pages/login.html"]')].map((link) => ({
  link,
  label: link.firstChild.textContent,
}));
window.addEventListener("pageshow", async () => {
  try {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    const signedIn = response.ok && Boolean((await response.json()).collegeId);
    for (const { link, label } of entryLinks) {
      link.href = signedIn ? "/pages/dashboard.html" : "/pages/login.html";
      link.firstChild.textContent = signedIn ? "Open dashboard " : label;
    }
  } catch {
    // Keep account entry points available when the server cannot be reached.
  }
});

// Scrub the existing animation so a swipe can cross the loop boundary.
for (const lane of examples.querySelectorAll(".lane")) {
  let start;
  lane.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.pointerType === "mouse" || reduced.matches) return;
    const animations = lane.getAnimations({ subtree: true }).filter((a) => a.animationName === "glide");
    if (!animations.length) return;
    lane.setPointerCapture(event.pointerId);
    lane.classList.add("dragging");
    const { duration, direction } = animations[0].effect.getTiming();
    const speed = ((direction === "reverse" ? 1 : -1) * duration) / lane.firstElementChild.offsetWidth;
    start = { x: event.clientX, time: animations[0].currentTime, animations, duration, speed };
  });
  lane.addEventListener("pointermove", (event) => {
    if (!start || !event.isPrimary) return;
    const { x, time, animations, duration, speed } = start;
    const next = (time + (event.clientX - x) * speed) % duration;
    for (const animation of animations) animation.currentTime = (next + duration) % duration;
  });
  lane.addEventListener("lostpointercapture", () => {
    start = null;
    lane.classList.remove("dragging");
  });
}

const demoButtons = document.querySelectorAll(".demo-login button");
for (const button of demoButtons) {
  button.addEventListener("click", async () => {
    const status = document.querySelector('.demo-login [role="status"]');
    status.textContent = "Signing in…";
    demoButtons.forEach(entry => entry.disabled = true);
    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-PassItOn": "1" },
        body: JSON.stringify({ account: button.dataset.account }),
      });
      if (response.ok) {
        const staff = ["admin", "moderator"].includes(button.dataset.account);
        location.assign(staff ? "/pages/staff.html" : "/pages/dashboard.html");
        return;
      }
      status.textContent = (await response.json()).message;
    } catch {
      status.textContent = "Could not start the demo. Please try again.";
    }
    demoButtons.forEach(entry => entry.disabled = false);
  });
}
