const examples = document.querySelector(".examples");
const toggle = examples.querySelector(".motion-toggle");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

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
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("waiting");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.1 });

  document.querySelectorAll("#how li, .faq, .join").forEach((element) => {
    element.classList.add("waiting");
    observer.observe(element);
  });
}
