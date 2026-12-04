const searchInput = document.querySelector("#station-search");
const cityFilter = document.querySelector("#city-filter");
const resetButton = document.querySelector("#reset-filters");
const stationCards = [...document.querySelectorAll(".station-card")];
const resultCount = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");

function filterStations() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("vi");
  const selectedCity = cityFilter.value;
  let visibleCount = 0;

  stationCards.forEach((card) => {
    const matchesSearch = card.dataset.search.toLocaleLowerCase("vi").includes(searchTerm);
    const matchesCity = selectedCity === "all" || card.dataset.city === selectedCity;
    const isVisible = matchesSearch && matchesCity;

    card.hidden = !isVisible;
    if (isVisible) visibleCount += 1;
  });

  resultCount.textContent = visibleCount;
  emptyState.hidden = visibleCount > 0;
}

searchInput.addEventListener("input", filterStations);
cityFilter.addEventListener("change", filterStations);
resetButton.addEventListener("click", () => {
  searchInput.value = "";
  cityFilter.value = "all";
  filterStations();
  searchInput.focus();
});
