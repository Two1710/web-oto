const searchInput = document.querySelector("#station-search");
const cityFilter = document.querySelector("#city-filter");
const resetButton = document.querySelector("#reset-filters");
const stationGrid = document.querySelector("#station-grid");
const resultCount = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");
const quickFilters = [...document.querySelectorAll(".quick-filter")];
const favoriteCount = document.querySelector("#favorite-count");
const stationStatus = document.querySelector("#station-status");
const retryButton = document.querySelector("#retry-stations");
const loadMoreButton = document.querySelector("#load-more-stations");
const locationStatus = document.querySelector("#location-status");
const locateButton = document.querySelector("#locate-me");
const calculator = document.querySelector("#charge-calculator");
const calculatorError = document.querySelector("#calculator-error");
const estimateValue = document.querySelector("#estimate-value");
const CACHE_KEY = "voltgo-openstreetmap-cache-v2";
const FAVORITES_KEY = "voltgo-favorite-station-ids";
const CACHE_DURATION = 6 * 60 * 60 * 1000;
const PAGE_SIZE = 40;

const cityAreas = [
  { name: "Hà Nội", center: [21.0285, 105.8542], bounds: [20.72, 105.55, 21.3, 106.2] },
  { name: "Hải Phòng", center: [20.8449, 106.6881], bounds: [20.65, 106.45, 21.12, 107.0] },
  { name: "Huế", center: [16.4637, 107.5909], bounds: [16.28, 107.38, 16.65, 107.86] },
  { name: "Đà Nẵng", center: [16.0544, 108.2022], bounds: [15.78, 107.92, 16.32, 108.5] },
  { name: "Nha Trang", center: [12.2388, 109.1967], bounds: [12.05, 108.96, 12.48, 109.43] },
  { name: "TP. Hồ Chí Minh", center: [10.8231, 106.6297], bounds: [10.52, 106.38, 11.12, 107.08] },
  { name: "Cần Thơ", center: [10.0452, 105.7469], bounds: [9.88, 105.52, 10.27, 105.98] },
];

let activeFilter = "all";
let displayLimit = PAGE_SIZE;
let stations = [];
let isLoading = false;
let map;
let markerLayer;
let userMarker;
const markersById = new Map();
const favorites = readFavorites();

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved : []);
  } catch (error) {
    console.error("Could not read saved charging station favorites.", error);
    return new Set();
  }
}

function normalizeText(value) {
  return String(value || "")
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function findCity(lat, lon) {
  return cityAreas.find((area) => {
    const [south, west, north, east] = area.bounds;
    return lat >= south && lat <= north && lon >= west && lon <= east;
  })?.name || "Khu vực khác";
}

function isTwoWheelerOnly(tags) {
  const vehicleText = normalizeText([
    tags.name,
    tags.description,
    tags["charging_station"],
    tags["socket:type"],
  ].join(" "));
  const hasCarConnector = Object.keys(tags).some((key) =>
    ["socket:type2", "socket:type2_combo", "socket:ccs", "socket:chademo", "socket:type1"].includes(key)
  );
  return /(xe may|xe dap|scooter|motorcycle|e[- ]?bike|bicycle)/.test(vehicleText) && !hasCarConnector;
}

function normalizeStation(element) {
  const tags = element.tags || {};
  const center = element.center || {};
  const lat = Number(element.lat || center.lat);
  const lon = Number(element.lon || center.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (isTwoWheelerOnly(tags)) return null;

  const id = `${element.type}/${element.id}`;
  const city = findCity(lat, lon);
  const connectors = Object.keys(tags)
    .filter((key) => key.startsWith("socket:") && tags[key] !== "no" && tags[key] !== "0")
    .map((key) => key.slice(7).replace(/_/g, " ").toUpperCase());
  if (!connectors.length && tags.socket) connectors.push(String(tags.socket).toUpperCase());

  const address = [tags["addr:street"], tags["addr:suburb"], tags["addr:city"]]
    .filter(Boolean)
    .join(", ") || `Khu vực ${city}`;

  return {
    id,
    type: element.type,
    osmId: element.id,
    lat,
    lon,
    city,
    tags,
    name: tags.name || tags.brand || tags.operator || "Điểm sạc xe điện",
    operator: tags.operator || tags.brand || "Chưa ghi nhận đơn vị vận hành",
    vinFast: normalizeText([tags.name, tags.operator, tags.brand, tags.network].join(" ")).includes("vinfast"),
    address,
    connectors: connectors.length ? connectors.join(" · ") : "Chưa có thông tin",
    power: tags["charging_station:output"] || tags.maxpower || "",
  };
}

function getCachedStations() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    return cached && cached.expiresAt > Date.now() && Array.isArray(cached.stations)
      ? cached.stations.filter((station) => !isTwoWheelerOnly(station.tags || {}))
      : null;
  } catch (error) {
    console.warn("Could not read cached OpenStreetMap data.", error);
    return null;
  }
}

function cacheStations(items) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      expiresAt: Date.now() + CACHE_DURATION,
      stations: items,
    }));
  } catch (error) {
    console.warn("Could not cache OpenStreetMap data.", error);
  }
}

function createMap() {
  if (!window.L) {
    locationStatus.textContent = "Không tải được thư viện bản đồ. Danh sách điểm sạc vẫn có thể tải bên dưới.";
    console.error("Leaflet did not load; the interactive map is unavailable.");
    return;
  }

  map = L.map("charging-map", { scrollWheelZoom: false, attributionControl: false }).setView([16.35, 107.65], 5.2);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  window.setTimeout(() => map.invalidateSize(), 100);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function popupContent(station) {
  const wrapper = createElement("div", "station-popup");
  wrapper.append(
    createElement("h3", "", station.name),
    createElement("p", "", `${station.city} · ${station.connectors}`)
  );
  const osmLink = createElement("a", "", "Chi tiết trên OpenStreetMap ↗");
  osmLink.href = `https://www.openstreetmap.org/${station.id}`;
  osmLink.target = "_blank";
  osmLink.rel = "noopener noreferrer";
  wrapper.append(osmLink);
  return wrapper;
}

function visibleStations() {
  const query = normalizeText(searchInput.value.trim());
  const selectedCity = cityFilter.value;
  return stations.filter((station) => {
    const matchesSearch = !query || normalizeText([
      station.name,
      station.operator,
      station.city,
      station.address,
      station.connectors,
    ].join(" ")).includes(query);
    const matchesCity = selectedCity === "all" || station.city === selectedCity;
    const matchesFilter = activeFilter === "favorites"
      ? favorites.has(station.id)
      : activeFilter !== "vinfast" || station.vinFast;
    return matchesSearch && matchesCity && matchesFilter;
  });
}

function renderMarkers(visible) {
  if (!markerLayer) return;
  markerLayer.clearLayers();
  markersById.clear();
  visible.forEach((station) => {
    const isFavorite = favorites.has(station.id);
    const marker = L.marker([station.lat, station.lon], {
      icon: L.divIcon({
        className: "",
        html: `<span class="station-marker${isFavorite ? " favorite" : ""}${station.vinFast ? " vinfast" : ""}"></span>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    });
    marker.bindPopup(popupContent(station));
    marker.addTo(markerLayer);
    markersById.set(station.id, marker);
  });
}

function focusStation(station) {
  const marker = markersById.get(station.id);
  if (!map || !marker) return;
  map.setView([station.lat, station.lon], Math.max(map.getZoom(), 14), { animate: true });
  marker.openPopup();
}

function renderStationCard(station) {
  const card = createElement("article", "station-card");
  const topLine = createElement("div", "card-topline");
  const typeLabel = createElement("span", "station-type");
  typeLabel.append(createElement("span"), document.createTextNode(station.vinFast ? " TRẠM CÓ NHÃN VINFAST" : " ĐIỂM SẠC OSM"));
  const favoriteButton = createElement("button", "favorite-button", favorites.has(station.id) ? "♥" : "♡");
  favoriteButton.type = "button";
  favoriteButton.setAttribute("aria-label", `${favorites.has(station.id) ? "Bỏ lưu" : "Lưu"} ${station.name}`);
  favoriteButton.setAttribute("aria-pressed", String(favorites.has(station.id)));
  favoriteButton.classList.toggle("is-favorite", favorites.has(station.id));
  favoriteButton.addEventListener("click", () => {
    if (favorites.has(station.id)) favorites.delete(station.id);
    else favorites.add(station.id);
    displayLimit = PAGE_SIZE;
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
    } catch (error) {
      stationStatus.textContent = "Không lưu được mục yêu thích trên thiết bị này.";
      console.error("Could not save charging station favorites.", error);
    }
    renderStations();
  });
  topLine.append(typeLabel, favoriteButton);

  const title = createElement("h3", "", station.name);
  const address = createElement("p", "station-address", `⌖ ${station.address}`);
  const meta = createElement("div", "station-meta");
  const details = createElement("div");
  details.append(
    createElement("span", "meta-label", "Đơn vị vận hành"),
    createElement("strong", "", station.operator)
  );
  const connector = createElement("span", "connector-pill", station.connectors);
  meta.append(details, connector);

  const detailTags = createElement("div", "station-detail");
  if (station.power) detailTags.append(createElement("span", "", `Công suất: ${station.power}`));
  detailTags.append(createElement("span", "", station.city));

  const selectButton = createElement("button", "directions-link");
  selectButton.type = "button";
  selectButton.append(document.createTextNode("Xem trên bản đồ"));
  selectButton.append(createElement("span", "", "⌖"));
  selectButton.addEventListener("click", () => focusStation(station));

  card.append(topLine, title, address, meta, detailTags, selectButton);
  return card;
}

function renderStations() {
  const visible = visibleStations();
  const displayed = visible.slice(0, displayLimit);
  stationGrid.removeAttribute("data-loading");
  stationGrid.replaceChildren(...displayed.map(renderStationCard));
  loadMoreButton.hidden = displayed.length >= visible.length;
  loadMoreButton.textContent = `Xem thêm ${Math.min(PAGE_SIZE, visible.length - displayed.length)} điểm sạc`;
  resultCount.textContent = String(visible.length);
  favoriteCount.textContent = String(favorites.size);
  emptyState.hidden = visible.length > 0 || stations.length === 0;
  if (stations.length === 0 && (isLoading || !retryButton.hidden)) return;
  if (stations.length === 0) {
    stationStatus.hidden = false;
    stationStatus.textContent = "OpenStreetMap chưa ghi nhận điểm sạc trong các khu vực đang tra cứu.";
    return;
  }
  stationStatus.hidden = false;
  stationStatus.textContent = `${stations.length} điểm sạc từ OpenStreetMap · nhấn điểm ghim để xem chi tiết`;
  renderMarkers(visible);
}

function buildOverpassQuery() {
  const selectors = cityAreas.map(({ bounds: [south, west, north, east] }) =>
    `nwr["amenity"="charging_station"](${south},${west},${north},${east});`
  );
  return `[out:json][timeout:35];(${selectors.join("")});out center tags;`;
}

async function fetchStations() {
  const endpoints = [
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass-api.de/api/interpreter",
  ];
  let lastError;
  for (const endpoint of endpoints) {
    try {
      const requestUrl = `${endpoint}?data=${encodeURIComponent(buildOverpassQuery())}`;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 45000);
      try {
        const response = await fetch(requestUrl, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`OpenStreetMap query failed with HTTP ${response.status}`);
        const payload = await response.json();
        const uniqueStations = new Map();
        (payload.elements || []).forEach((element) => {
          const station = normalizeStation(element);
          if (station) uniqueStations.set(station.id, station);
        });
        const items = [...uniqueStations.values()];
        cacheStations(items);
        return items;
      } finally {
        window.clearTimeout(timeout);
      }
    } catch (error) {
      lastError = error;
      console.warn(`OpenStreetMap endpoint failed: ${endpoint}`, error);
    }
  }
  throw lastError || new Error("No OpenStreetMap endpoint responded.");
}

async function loadStations() {
  isLoading = true;
  stationStatus.hidden = false;
  stationStatus.textContent = "Đang tải điểm sạc từ OpenStreetMap…";
  retryButton.hidden = true;
  const cached = getCachedStations();
  if (cached) {
    stations = cached;
    isLoading = false;
    renderStations();
    return;
  }

  try {
    stations = await fetchStations();
    isLoading = false;
    renderStations();
    if (map && stations.length) {
      const bounds = L.latLngBounds(stations.map((station) => [station.lat, station.lon]));
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 11 });
    }
  } catch (error) {
    isLoading = false;
    stationGrid.replaceChildren();
    stationStatus.hidden = false;
    stationStatus.textContent = "Chưa kết nối được OpenStreetMap. Kiểm tra mạng rồi thử tải lại.";
    retryButton.hidden = false;
    resultCount.textContent = "0";
    emptyState.hidden = true;
    console.error("Could not load charging stations from OpenStreetMap.", error);
  }
}

function setActiveFilter(filter) {
  activeFilter = filter;
  displayLimit = PAGE_SIZE;
  quickFilters.forEach((button) => {
    const isActive = button.dataset.filter === filter;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  renderStations();
}

searchInput.addEventListener("input", () => {
  displayLimit = PAGE_SIZE;
  renderStations();
});
cityFilter.addEventListener("change", () => {
  const area = cityAreas.find((item) => item.name === cityFilter.value);
  if (area && map) map.setView(area.center, 10);
  displayLimit = PAGE_SIZE;
  renderStations();
});
quickFilters.forEach((button) => {
  button.addEventListener("click", () => setActiveFilter(button.dataset.filter));
});
resetButton.addEventListener("click", () => {
  searchInput.value = "";
  cityFilter.value = "all";
  displayLimit = PAGE_SIZE;
  setActiveFilter("all");
  if (map) map.setView([16.35, 107.65], 5.2);
  searchInput.focus();
});
retryButton.addEventListener("click", loadStations);
loadMoreButton.addEventListener("click", () => {
  displayLimit += PAGE_SIZE;
  renderStations();
});

locateButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    locationStatus.textContent = "Trình duyệt này không hỗ trợ xác định vị trí.";
    return;
  }
  locationStatus.textContent = "Đang xác định vị trí của bạn…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (map) {
        map.setView([coords.latitude, coords.longitude], 13);
        if (userMarker) userMarker.remove();
        userMarker = L.circleMarker([coords.latitude, coords.longitude], {
          radius: 8,
          color: "#fff",
          weight: 3,
          fillColor: "#4b83cf",
          fillOpacity: 1,
        }).addTo(map).bindPopup("Vị trí của bạn");
      }
      locationStatus.textContent = "Bản đồ đã chuyển đến vị trí của bạn.";
    },
    (error) => {
      locationStatus.textContent = error.code === error.PERMISSION_DENIED
        ? "Bạn chưa cấp quyền truy cập vị trí."
        : "Không xác định được vị trí. Hãy thử lại.";
      console.warn("Could not determine the user's location.", error);
    },
    { enableHighAccuracy: false, timeout: 10000 }
  );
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

stationGrid.replaceChildren();
createMap();
loadStations();
window.addEventListener("resize", () => {
  if (map) window.setTimeout(() => map.invalidateSize(), 100);
});
renderStations();
