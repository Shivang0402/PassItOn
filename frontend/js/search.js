const initSearchPage = async () => {
  const browseContainer = document.getElementById("browseItems");
  const searchInput = document.getElementById("searchInput");
  if (!browseContainer || !searchInput) return;

  const profile = await loadProfile();
  if (!profile) return;

  const greeting = document.querySelector(".user_msg");
  if (greeting) greeting.textContent = `Hello, ${profile.name}`;

  const more = document.createElement("button");
  more.textContent = "Load more";
  more.hidden = true;
  browseContainer.after(more);
  let generation = 0;
  let cursor = "";
  const loadItems = async (append = false) => {
    const current = ++generation;
    more.hidden = true;
    const params = new URLSearchParams({ q: searchInput.value });
    if (append) params.set("before", cursor);
    let filtered;
    try {
      filtered = await fetchJson(apiBase + "/items?" + params, { headers: auth.headers });
    } catch (error) {
      if (current === generation) {
        more.hidden = !append;
        showToast(error.message, "error");
      }
      return;
    }
    if (current !== generation) return;
    if (!append) browseContainer.replaceChildren();
    cursor = filtered.at(-1)?._id;
    more.hidden = filtered.length < 24;
    if (!filtered.length && !browseContainer.childElementCount) {
      browseContainer.innerHTML =
        "<p class='empty-state'>No items matched your search.</p>";
      return;
    }

    filtered.forEach((item) => {
      const card = buildItemCard(item, profile.id, async () => {
        try {
          await fetchJson(`${apiBase}/items/${item._id}/claim`, {
            method: "PUT",
            headers: auth.headers,
          });
          showToast("Item reserved successfully.");
          card.remove();
          if (!browseContainer.querySelector(".passiton-card")) {
            browseContainer.innerHTML =
              "<p class='empty-state'>No items left to claim.</p>";
          }
        } catch (error) {
          showToast(error.message, "error");
        }
      });
      browseContainer.appendChild(card);
    });
  };

  let timer;
  more.addEventListener("click", () => loadItems(true));
  searchInput.addEventListener("input", () => {
    generation++;
    more.hidden = true;
    clearTimeout(timer);
    timer = setTimeout(() => loadItems(), 250);
  });
  await loadItems();
};

window.initSearchPage = initSearchPage;
