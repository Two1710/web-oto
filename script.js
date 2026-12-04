const searchInput = document.querySelector("#station-search");
const cityFilter = document.querySelector("#city-filter");
const resetButton = document.querySelector("#reset-filters");
const stationCards = [...document.querySelectorAll(".station-card")];
const resultCount = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");
const favoriteButtons = [...document.querySelectorAll(".favorite-button")];
const quickFilters = [...document.querySelectorAll(".quick-filter")];
const favoriteCount = document.querySelector("#favorite-count");
const calculator = document.querySelector("#charge-calculator");
const calculatorError = document.querySelector("#calculator-error");
const estimateValue = document.querySelector("#estimate-value");
let activeFilter = "all";
const favorites = new Set(JSON.parse(localStorage.getItem("voltgo-favorites") || "[]"));

function filterStations() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("vi");
  const selectedCity = cityFilter.value;
  let visibleCount = 0;

  stationCards.forEach((card, index) => {
    const matchesSearch = card.dataset.search.toLocaleLowerCase("vi").includes(searchTerm);
    const matchesCity = selectedCity === "all" || card.dataset.city === selectedCity;
    const matchesFavorites = activeFilter !== "favorites" || favorites.has(card.dataset.city);
    const isVisible = matchesSearch && matchesCity && matchesFavorites;

    card.hidden = !isVisible;
    if (isVisible) visibleCount += 1;
    favoriteButtons[index].classList.toggle("is-favorite", favorites.has(card.dataset.city));
    favoriteButtons[index].setAttribute("aria-pressed", String(favorites.has(card.dataset.city)));
    favoriteButtons[index].textContent = favorites.has(card.dataset.city) ? "♥" : "♡";
  });

  resultCount.textContent = visibleCount;
  emptyState.hidden = visibleCount > 0;
  favoriteCount.textContent = favorites.size;
}

searchInput.addEventListener("input", filterStations);
cityFilter.addEventListener("change", filterStations);
favoriteButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    const city = stationCards[index].dataset.city;
    if (favorites.has(city)) {
      favorites.delete(city);
    } else {
      favorites.add(city);
    }
    localStorage.setItem("voltgo-favorites", JSON.stringify([...favorites]));
    filterStations();
  });
});
quickFilters.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    quickFilters.forEach((filterButton) => {
      filterButton.classList.toggle("active", filterButton === button);
      filterButton.setAttribute("aria-pressed", String(filterButton === button));
    });
    filterStations();
  });
});
resetButton.addEventListener("click", () => {
  searchInput.value = "";
  cityFilter.value = "all";
  activeFilter = "all";
  quickFilters.forEach((button) => {
    const isActive = button.dataset.filter === "all";
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  filterStations();
  searchInput.focus();
});

calculator.addEventListener("submit", (event) => {
  event.preventDefault();
  const capacity = Number(document.querySelector("#battery-capacity").value);
  const current = Number(document.querySelector("#current-charge").value);
  const target = Number(document.querySelector("#target-charge").value);
  const power = Number(document.querySelector("#charger-power").value);
  const isInvalid = current < 0 || current >= target || target > 100 || capacity <= 0 || power <= 0;

  calculatorError.hidden = !isInvalid;
  if (isInvalid) return;

  const minutes = Math.ceil((capacity * ((target - current) / 100) / (power * 0.88)) * 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  estimateValue.textContent = hours > 0 ? `~ ${hours} giờ ${remainingMinutes} phút` : `~ ${minutes} phút`;
});

filterStations();
