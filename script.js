const THEME_KEY = "wanderai_theme";
const SESSION_KEY = "wanderai_current_user";

const elements = {
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  toggleSavedBtn: document.getElementById("toggleSavedBtn"),
  savedCount: document.getElementById("savedCount"),
  savedPanel: document.getElementById("savedPanel"),
  closeSavedBtn: document.getElementById("closeSavedBtn"),
  savedList: document.getElementById("savedList"),
  userChip: document.getElementById("userChip"),
  userNameLabel: document.getElementById("userNameLabel"),
  logoutBtn: document.getElementById("logoutBtn"),
  tripForm: document.getElementById("tripForm"),
  originCity: document.getElementById("originCity"),
  destination: document.getElementById("destination"),
  fromDate: document.getElementById("fromDate"),
  toDate: document.getElementById("toDate"),
  travelers: document.getElementById("travelers"),
  budget: document.getElementById("budget"),
  vibe: document.getElementById("vibe"),
  generateBtn: document.getElementById("generateBtn"),
  statusBanner: document.getElementById("statusBanner"),
  loadingSection: document.getElementById("loadingSection"),
  loadingText: document.getElementById("loadingText"),
  resultsSection: document.getElementById("resultsSection"),
  resultTag: document.getElementById("resultTag"),
  tripTitle: document.getElementById("tripTitle"),
  tripSummary: document.getElementById("tripSummary"),
  totalCost: document.getElementById("totalCost"),
  budgetBar: document.getElementById("budgetBar"),
  budgetLegend: document.getElementById("budgetLegend"),
  travelSourceLabel: document.getElementById("travelSourceLabel"),
  travelOptionsGrid: document.getElementById("travelOptionsGrid"),
  itineraryGrid: document.getElementById("itineraryGrid"),
  packingList: document.getElementById("packingList"),
  packingProgress: document.getElementById("packingProgress"),
  foodList: document.getElementById("foodList"),
  localTip: document.getElementById("localTip"),
  cheaperBtn: document.getElementById("cheaperBtn"),
  foodieBtn: document.getElementById("foodieBtn"),
  saveTripBtn: document.getElementById("saveTripBtn"),
  copyPlanBtn: document.getElementById("copyPlanBtn"),
  printBtn: document.getElementById("printBtn"),
  chatFab: document.getElementById("chatFab"),
  chatWidget: document.getElementById("chatWidget"),
  closeChatBtn: document.getElementById("closeChatBtn"),
  chatContextLabel: document.getElementById("chatContextLabel"),
  chatMessages: document.getElementById("chatMessages"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput"),
  chatSendBtn: document.getElementById("chatSendBtn"),
};

let lastRequest = null;
let currentPlan = null;
let chatHistory = [];

// --- Theme ---
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  elements.themeToggleBtn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  localStorage.setItem(THEME_KEY, theme);
}

elements.themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// --- Auth / Session ---
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

function updateAuthUI() {
  const user = getCurrentUser();
  if (!user || !user.email) {
    window.location.replace("login.html");
    return;
  }
  const badge = user.provider === "google" ? "G • " : "👤 ";
  elements.userNameLabel.textContent = `${badge}${user.name || user.email}`;
}

elements.logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  window.location.replace("login.html");
});

// --- Saved Trips ---
function getSavedTripsKey() {
  const user = getCurrentUser();
  return user && user.email
    ? `wanderai_saved_trips_${user.email}`
    : "wanderai_saved_trips_guest";
}

function getSavedTrips() {
  try {
    return JSON.parse(localStorage.getItem(getSavedTripsKey()) || "[]");
  } catch {
    return [];
  }
}

function setSavedTrips(trips) {
  localStorage.setItem(getSavedTripsKey(), JSON.stringify(trips));
  elements.savedCount.textContent = String(trips.length);
}

function renderSavedTrips() {
  const trips = getSavedTrips();
  elements.savedCount.textContent = String(trips.length);
  elements.savedList.innerHTML = "";

  if (!trips.length) {
    const empty = document.createElement("p");
    empty.className = "saved-empty";
    empty.textContent = "No saved trips yet. Generate an itinerary and click 'Save Trip'.";
    elements.savedList.appendChild(empty);
    return;
  }

  trips.forEach((entry) => {
    const card = document.createElement("div");
    card.className = "saved-item";

    const info = document.createElement("div");
    const title = document.createElement("h4");
    title.textContent = entry.plan.tripTitle;
    const meta = document.createElement("p");
    meta.textContent = `${entry.plan.estimatedTotalCost} • Saved ${entry.savedAt}`;
    info.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "saved-item-actions";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn btn-primary btn-xs";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", () => {
      lastRequest = entry.request || null;
      renderItinerary(entry.plan);
      elements.savedPanel.classList.add("hidden");
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-outline btn-xs";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      const updated = getSavedTrips().filter((t) => t.id !== entry.id);
      setSavedTrips(updated);
      renderSavedTrips();
    });

    actions.append(openBtn, delBtn);
    card.append(info, actions);
    elements.savedList.appendChild(card);
  });
}

elements.toggleSavedBtn.addEventListener("click", () => {
  elements.savedPanel.classList.toggle("hidden");
  renderSavedTrips();
});

elements.closeSavedBtn.addEventListener("click", () => {
  elements.savedPanel.classList.add("hidden");
});

elements.saveTripBtn.addEventListener("click", () => {
  if (!currentPlan) return;
  const trips = getSavedTrips();
  const entry = {
    id: Date.now(),
    savedAt: new Date().toLocaleDateString(),
    request: lastRequest,
    plan: currentPlan,
  };
  trips.unshift(entry);
  setSavedTrips(trips);
  renderSavedTrips();
  showStatus("Trip saved! View it anytime under 'Saved'.");
});

function showStatus(message, isError = false) {
  if (!message) {
    elements.statusBanner.classList.add("hidden");
    return;
  }
  elements.statusBanner.textContent = message;
  elements.statusBanner.className = `status-banner${isError ? " error" : ""}`;
}

function setLoading(isLoading, message = "Crafting your personalized itinerary with AI...") {
  elements.loadingText.textContent = message;
  elements.loadingSection.classList.toggle("hidden", !isLoading);
  elements.generateBtn.disabled = isLoading;
  elements.cheaperBtn.disabled = isLoading;
  elements.foodieBtn.disabled = isLoading;
}

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    elements.destination.value = chip.dataset.dest;
    elements.destination.focus();
  });
});

// --- Curated Instant Presets (Goa, Manali, Tokyo, Jaipur) ---
const CURATED_PRESETS = {
  goa: {
    cost: { Budget: "₹8,500 – ₹12,000", Moderate: "₹16,000 – ₹24,000", Luxury: "₹45,000+" },
    days: [
      {
        theme: "North Goa Beaches & Forts",
        morning: { title: "Chapora Fort & Vagator", description: "Start early for panoramic sea views from Chapora Fort and a quiet walk along Vagator Beach.", cost: "₹200" },
        afternoon: { title: "Anjuna Flea Market & Cafe Lunch", description: "Browse local crafts and enjoy coastal seafood at a beachside shack.", cost: "₹800" },
        evening: { title: "Baga Sunset & Tito's Lane", description: "Catch golden hour by the Arabian Sea followed by live music and dinner.", cost: "₹1,200" },
      },
      {
        theme: "Heritage Old Goa & Latin Quarter",
        morning: { title: "Basilica of Bom Jesus", description: "Explore UNESCO-listed Portuguese-era churches in peaceful morning light.", cost: "₹150" },
        afternoon: { title: "Fontainhas Heritage Walk", description: "Stroll past colorful colonial houses in Panjim and stop at a traditional bakery.", cost: "₹600" },
        evening: { title: "Mandovi River Cruise", description: "Relax on a sunset river cruise with Goan folk performances.", cost: "₹700" },
      },
      {
        theme: "South Goa Serenity",
        morning: { title: "Palolem Beach Kayaking", description: "Paddle through calm crescent waters and spot coastal rock formations.", cost: "₹500" },
        afternoon: { title: "Cabo de Rama Fort", description: "Visit the cliffside fort overlooking untouched southern coastline.", cost: "₹400" },
        evening: { title: "Agonda Beach Dinner", description: "Unwind with a candlelit dinner right on the quiet sandy shore.", cost: "₹1,100" },
      },
    ],
    packing: ["Breathable cotton outfits", "SPF 50+ sunscreen & sunglasses", "Flip-flops & water sandals", "Light rain/wind jacket", "Power bank & waterproof phone pouch", "Reusable water bottle"],
    foods: [
      { name: "Goan Fish Curry & Rice", description: "Tangy coconut-based curry spiced with local kokum and fresh catch." },
      { name: "Pork Vindaloo / Veg Xacuti", description: "Rich, aromatic Goan curry paired with warm poi bread." },
      { name: "Bebinca", description: "Traditional layered coconut milk and caramel pudding." },
    ],
    proTip: "Renting a scooter is the easiest way to hop between beaches, but always carry a valid license and helmet.",
  },
  manali: {
    cost: { Budget: "₹7,500 – ₹11,000", Moderate: "₹15,000 – ₹22,000", Luxury: "₹40,000+" },
    days: [
      {
        theme: "Old Manali & Cedar Forests",
        morning: { title: "Hadimba Devi Temple", description: "Walk through towering deodar cedar trees to visit the ancient pagoda-style temple.", cost: "₹100" },
        afternoon: { title: "Old Manali Riverside Cafes", description: "Try wood-fired pizza and Himalayan trout by the Manalsu river.", cost: "₹750" },
        evening: { title: "Mall Road Stroll", description: "Shop for woolen shawls and warm up with steaming momos and chai.", cost: "₹500" },
      },
      {
        theme: "Solang Valley Adventure",
        morning: { title: "Solang Valley Snow Point", description: "Head up early for cable car views, zorbing, or seasonal snow activities.", cost: "₹1,200" },
        afternoon: { title: "Atal Tunnel & Sissu Drive", description: "Cross the engineering marvel into Lahaul Valley for dramatic mountain peaks.", cost: "₹900" },
        evening: { title: "Vashisht Hot Springs", description: "Soak in natural geothermal springs before a cozy Himachali dinner.", cost: "₹400" },
      },
      {
        theme: "Waterfalls & Village Life",
        morning: { title: "Jogini Waterfall Trek", description: "A scenic 1.5-hour hike past apple orchards with valley views.", cost: "₹150" },
        afternoon: { title: "Naggar Castle Visit", description: "Explore the historic stone-and-wood castle and Roerich Art Gallery.", cost: "₹550" },
        evening: { title: "Bonfire & Acoustic Night", description: "End your trip with local siddu and stargazing in the crisp mountain air.", cost: "₹700" },
      },
    ],
    packing: ["Thermal innerwear & fleece jacket", "Sturdy trekking shoes", "Moisturizer & lip balm", "Sunglasses for snow glare", "Woolen cap & gloves", "Daypack & power bank"],
    foods: [
      { name: "Siddu", description: "Steamed local wheat bun stuffed with spiced walnut or lentil filling, served with ghee." },
      { name: "Himalayan River Trout", description: "Pan-seared fresh mountain trout with herbs and butter." },
      { name: "Tibetan Thukpa & Momos", description: "Hot noodle soup and steamed dumplings perfect for chilly evenings." },
    ],
    proTip: "Start for Solang Valley before 8:00 AM to beat highway traffic and get clearer mountain views.",
  },
  tokyo: {
    cost: { Budget: "$450 – $650", Moderate: "$900 – $1,400", Luxury: "$2,500+" },
    days: [
      {
        theme: "Tradition Meets Skyline",
        morning: { title: "Senso-ji Temple, Asakusa", description: "Walk through Kaminarimon Gate and Nakamise shopping street before crowds peak.", cost: "$10" },
        afternoon: { title: "Ueno Park & Akihabara", description: "Stroll museum-lined paths, then explore anime, retro games, and electronics.", cost: "$25" },
        evening: { title: "Tokyo Skytree & Sumida River", description: "Watch the city light up from the observation deck and dine nearby.", cost: "$35" },
      },
      {
        theme: "Pop Culture & Shibuya Crossing",
        morning: { title: "Meiji Jingu Shrine", description: "Step into a tranquil forested shrine right next to bustling Harajuku.", cost: "Free" },
        afternoon: { title: "Takeshita Street & Omotesando", description: "Sample crepes and browse indie boutiques and flagship architecture.", cost: "$30" },
        evening: { title: "Shibuya Sky & Izakaya Alley", description: "Experience the world's busiest crossing and grab yakitori in Nonbei Yokocho.", cost: "$40" },
      },
      {
        theme: "Markets & Bay Views",
        morning: { title: "Tsukiji Outer Market", description: "Taste fresh tamagoyaki, matcha, and sushi for breakfast.", cost: "$20" },
        afternoon: { title: "teamLab Planets / Odaiba", description: "Immerse yourself in interactive digital art installations by the bay.", cost: "$32" },
        evening: { title: "Shinjuku Omoide Yokocho", description: "End with ramen in lantern-lit alleyways and skyline views from the Metro building.", cost: "$25" },
      },
    ],
    packing: ["Comfortable walking shoes", "IC transit card / Suica on phone", "Compact umbrella", "Portable Wi-Fi or eSIM", "Coin pouch for vending machines", "Light layers"],
    foods: [
      { name: "Tonkotsu Ramen", description: "Rich slow-simmered pork broth noodles with chashu and soft-boiled egg." },
      { name: "Tsukiji Sushi & Tamagoyaki", description: "Ultra-fresh nigiri and sweet layered Japanese omelet." },
      { name: "Matcha Soft Serve", description: "Creamy ceremonial-grade green tea dessert." },
    ],
    proTip: "Get a digital Suica or Pasmo card in your phone wallet—it works on almost all trains, buses, and convenience stores.",
  },
  jaipur: {
    cost: { Budget: "₹7,000 – ₹10,000", Moderate: "₹14,000 – ₹21,000", Luxury: "₹42,000+" },
    days: [
      {
        theme: "Forts & Royal Palaces",
        morning: { title: "Amer Fort", description: "Explore the hilltop sandstone-and-marble fort and its glittering Sheesh Mahal.", cost: "₹350" },
        afternoon: { title: "Hawa Mahal & City Palace", description: "Photograph the iconic honeycomb facade and tour royal courtyards.", cost: "₹700" },
        evening: { title: "Nahargarh Fort Sunset", description: "Watch the Pink City glow at dusk from the Aravalli ridge.", cost: "₹500" },
      },
      {
        theme: "Observatories & Bazaars",
        morning: { title: "Jantar Mantar & Albert Hall", description: "See giant astronomical instruments and Indo-Saracenic architecture.", cost: "₹400" },
        afternoon: { title: "Johari & Bapu Bazaar", description: "Hunt for block-printed textiles, juttis, and traditional lac bangles.", cost: "₹900" },
        evening: { title: "Chokhi Dhani Cultural Dinner", description: "Enjoy folk dances, puppet shows, and an authentic Rajasthani thali.", cost: "₹1,000" },
      },
      {
        theme: "Stepwells & Hidden Gems",
        morning: { title: "Panna Meena ka Kund", description: "Visit the symmetrical geometric stepwell tucked behind Amer.", cost: "Free" },
        afternoon: { title: "Patrika Gate & Cafe Stop", description: "Admire vibrant hand-painted arches and relax at a heritage cafe.", cost: "₹550" },
        evening: { title: "Jal Mahal & Lassi", description: "Take an evening walk by Man Sagar Lake with chilled kulhad lassi.", cost: "₹300" },
      },
    ],
    packing: ["Light breathable cotton clothes", "Hat & sunglasses", "Comfortable walking sandals", "Scarf/shawl for temples", "Sunscreen & water bottle", "Camera & power bank"],
    foods: [
      { name: "Dal Baati Churma", description: "Baked wheat spheres served with spiced lentils and sweet crushed churma." },
      { name: "Pyaaz Kachori", description: "Flaky, spicy onion-filled pastry best eaten hot for breakfast." },
      { name: "Ghevar", description: "Crisp honeycomb-textured Rajasthani sweet soaked in saffron syrup." },
    ],
    proTip: "Buy the composite monument ticket at your first stop—it saves both money and queue time across major Jaipur sights.",
  },
};

function getDefaultBreakdown(budget, vibe, refinement) {
  if (refinement === "cheaper" || budget === "Budget") {
    return { stay: 35, food: 30, activities: 15, transport: 20 };
  }
  if (refinement === "foodie" || vibe === "Foodie") {
    return { stay: 35, food: 38, activities: 15, transport: 12 };
  }
  if (budget === "Luxury") {
    return { stay: 50, food: 22, activities: 18, transport: 10 };
  }
  return { stay: 40, food: 25, activities: 20, transport: 15 };
}

function buildCuratedItinerary({ destination, days, fromDate, toDate, travelers, budget, vibe, refinement }) {
  const key = destination.trim().toLowerCase();
  const preset = CURATED_PRESETS[key];
  if (!preset) return null;

  const dayCount = Number(days) || 3;
  const isCheaper = refinement === "cheaper";
  const isFoodie = refinement === "foodie";
  const groupText = travelers || "Couple (2 People)";
  const dateText = fromDate && toDate ? ` (${formatShortDate(fromDate)} – ${formatShortDate(toDate)})` : "";
  const budgetBreakdown = getDefaultBreakdown(budget, vibe, refinement);

  const groupTip = groupText.includes("Solo")
    ? "Great for solo travelers: consider central hostels or guided day walks to meet people."
    : groupText.includes("Family")
    ? "Family pace tip: keep afternoons relaxed and book private cabs for point-to-point comfort."
    : groupText.includes("Friends")
    ? "Group tip: splitting a multi-seater cab or villa keeps per-person costs much lower."
    : "Couple tip: sunset viewpoints and advance dinner reservations make evenings effortless.";

  const generatedDays = Array.from({ length: dayCount }, (_, i) => {
    const base = preset.days[i % preset.days.length];
    const suffix = i >= preset.days.length ? " (Extended Explorer)" : "";
    return {
      day: i + 1,
      theme: `${base.theme}${suffix}`,
      morning: { ...base.morning, cost: isCheaper ? "Budget / Free" : base.morning.cost },
      afternoon: {
        ...base.afternoon,
        title: isFoodie ? `${base.afternoon.title} + Local Food Crawl` : base.afternoon.title,
        cost: isCheaper ? "Low-cost local spot" : base.afternoon.cost,
      },
      evening: { ...base.evening, cost: isCheaper ? "Street food & walk" : base.evening.cost },
      notes: [],
    };
  });

  return {
    tripTitle: `${dayCount}-Day ${vibe} Escape to ${destination}`,
    summary: `Tailored for ${groupText}${dateText} on a ${budget.toLowerCase()} budget with a ${vibe.toLowerCase()} vibe${
      isCheaper ? ", optimized for maximum savings" : isFoodie ? ", packed with extra culinary stops" : ""
    }.`,
    estimatedTotalCost: `${isCheaper ? preset.cost.Budget : preset.cost[budget] || preset.cost.Moderate} (${groupText.split(" ")[0]})`,
    budgetBreakdown,
    days: generatedDays,
    packingList: preset.packing,
    localFoods: preset.foods,
    proTip: `${preset.proTip} ${groupTip}`,
  };
}

function formatShortDate(dateStr, offsetDays = 0) {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function initDatesAndQuery() {
  const today = new Date();
  const toIso = (d) => d.toISOString().split("T")[0];
  const start = new Date(today);
  start.setDate(today.getDate() + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 2);

  elements.fromDate.min = toIso(today);
  elements.fromDate.value = toIso(start);
  elements.toDate.min = elements.fromDate.value;
  elements.toDate.value = toIso(end);

  elements.fromDate.addEventListener("change", () => {
    elements.toDate.min = elements.fromDate.value;
    if (elements.toDate.value < elements.fromDate.value) {
      elements.toDate.value = elements.fromDate.value;
    }
  });

  const params = new URLSearchParams(window.location.search);
  const destParam = params.get("dest");
  if (destParam) {
    elements.destination.value = destParam;
  }
}

async function fetchPlaceImage(query, fallbackLabel) {
  const searchTerm = (query || fallbackLabel || "").trim();
  if (!searchTerm) return null;
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      searchTerm
    )}&gsrlimit=1&prop=pageimages&pithumbsize=640&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const pages = data?.query?.pages;
    if (!pages) return null;
    const first = Object.values(pages)[0];
    return first?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

async function fetchTravelOptions(origin, destination) {
  try {
    const params = new URLSearchParams({
      origin: origin || "",
      destination: destination || "",
    });
    const res = await fetch(`/api/travel-options?${params.toString()}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function renderTravelOptions(travelData) {
  elements.travelOptionsGrid.innerHTML = "";
  if (!travelData || !Array.isArray(travelData.options)) {
    elements.travelSourceLabel.textContent = "Check routes online";
    return;
  }

  elements.travelSourceLabel.textContent = travelData.distanceKm
    ? `${travelData.origin} → ${travelData.destination} (${travelData.distanceKm} km • ${travelData.sourceLabel})`
    : `${travelData.sourceLabel} • ${travelData.destination}`;

  travelData.options.forEach((opt) => {
    const card = document.createElement("div");
    card.className = "travel-option-card";

    const top = document.createElement("div");
    top.className = "travel-option-top";

    const mode = document.createElement("span");
    mode.className = "travel-option-mode";
    mode.textContent = `${opt.icon} ${opt.mode}`;

    const time = document.createElement("span");
    time.className = "travel-option-time";
    time.textContent = opt.duration;

    top.append(mode, time);

    const cost = document.createElement("div");
    cost.className = "travel-option-cost";
    cost.textContent = opt.estCost;

    const detail = document.createElement("p");
    detail.className = "travel-option-detail";
    detail.textContent = opt.detail;

    const link = document.createElement("a");
    link.className = "btn btn-outline btn-xs";
    link.href = opt.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `${opt.linkLabel} ↗`;

    card.append(top, cost, detail, link);
    elements.travelOptionsGrid.appendChild(card);
  });
}

// --- Render Results ---
function renderBudgetBreakdown(breakdown) {
  const data = breakdown || { stay: 40, food: 25, activities: 20, transport: 15 };
  const categories = [
    { key: "stay", label: "Stay", color: "#0f766e" },
    { key: "food", label: "Food", color: "#f97316" },
    { key: "activities", label: "Activities", color: "#3b82f6" },
    { key: "transport", label: "Transport", color: "#8b5cf6" },
  ];

  elements.budgetBar.innerHTML = "";
  elements.budgetLegend.innerHTML = "";

  categories.forEach((cat) => {
    const pct = Number(data[cat.key]) || 0;
    const seg = document.createElement("div");
    seg.className = "budget-segment";
    seg.style.width = `${pct}%`;
    seg.style.background = cat.color;
    seg.title = `${cat.label}: ${pct}%`;
    elements.budgetBar.appendChild(seg);

    const item = document.createElement("span");
    item.className = "legend-item";
    const dot = document.createElement("span");
    dot.className = "legend-dot";
    dot.style.background = cat.color;
    const text = document.createElement("span");
    text.textContent = `${cat.label} (${pct}%)`;
    item.append(dot, text);
    elements.budgetLegend.appendChild(item);
  });
}

function createSlotElement(label, slot) {
  const div = document.createElement("div");
  div.className = "slot";

  const top = document.createElement("div");
  top.className = "slot-top";

  const timeSpan = document.createElement("span");
  timeSpan.className = "slot-time";
  timeSpan.textContent = label;

  const costSpan = document.createElement("span");
  costSpan.className = "slot-cost";
  costSpan.textContent = slot.cost || "";

  top.append(timeSpan, costSpan);

  const title = document.createElement("h4");
  title.textContent = slot.title;

  const desc = document.createElement("p");
  desc.textContent = slot.description;

  div.append(top, title, desc);
  return div;
}

function createNotesSection(dayObj) {
  if (!Array.isArray(dayObj.notes)) dayObj.notes = [];

  const wrapper = document.createElement("div");
  wrapper.className = "day-notes";

  const list = document.createElement("div");
  list.className = "notes-list";

  function refreshNotes() {
    list.innerHTML = "";
    dayObj.notes.forEach((noteText, idx) => {
      const pill = document.createElement("div");
      pill.className = "note-pill";

      const span = document.createElement("span");
      span.textContent = `📌 ${noteText}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "note-del-btn";
      delBtn.textContent = "✕";
      delBtn.title = "Remove note";
      delBtn.addEventListener("click", () => {
        dayObj.notes.splice(idx, 1);
        refreshNotes();
      });

      pill.append(span, delBtn);
      list.appendChild(pill);
    });
  }

  refreshNotes();

  const form = document.createElement("form");
  form.className = "note-form";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Add custom stop or note...";

  const addBtn = document.createElement("button");
  addBtn.type = "submit";
  addBtn.className = "btn btn-outline btn-xs";
  addBtn.textContent = "+ Add";

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    dayObj.notes.push(val);
    input.value = "";
    refreshNotes();
  });

  form.append(input, addBtn);
  wrapper.append(list, form);
  return wrapper;
}

function updatePackingProgress() {
  const checkboxes = elements.packingList.querySelectorAll('input[type="checkbox"]');
  const checked = Array.from(checkboxes).filter((cb) => cb.checked).length;
  elements.packingProgress.textContent = `${checked} / ${checkboxes.length} packed`;
}

function renderItinerary(plan) {
  currentPlan = plan;
  if (elements.chatContextLabel) {
    elements.chatContextLabel.textContent = `Context: ${plan.tripTitle}`;
  }

  elements.resultTag.textContent = "✨ AI Generated Plan";
  elements.tripTitle.textContent = plan.tripTitle;
  elements.tripSummary.textContent = plan.summary;
  elements.totalCost.textContent = plan.estimatedTotalCost;

  renderBudgetBreakdown(plan.budgetBreakdown);

  elements.itineraryGrid.innerHTML = "";
  plan.days.forEach((dayObj, idx) => {
    const card = document.createElement("article");
    card.className = "day-card";

    // Day place photo banner
    const media = document.createElement("div");
    media.className = "day-media";
    const mediaLabel = document.createElement("span");
    mediaLabel.className = "day-media-label";
    mediaLabel.textContent = dayObj.morning?.title || dayObj.theme;
    media.appendChild(mediaLabel);

    const imgQuery =
      dayObj.imageQuery ||
      `${dayObj.morning?.title || dayObj.theme} ${lastRequest?.destination || ""}`.trim();
    fetchPlaceImage(imgQuery, lastRequest?.destination).then((imgUrl) => {
      if (!imgUrl) return;
      const img = document.createElement("img");
      img.src = imgUrl;
      img.alt = dayObj.theme;
      img.loading = "lazy";
      media.prepend(img);
    });

    const header = document.createElement("div");
    header.className = "day-header";

    const headerText = document.createElement("div");
    const badge = document.createElement("span");
    badge.className = "day-badge";
    const dateLabel = formatShortDate(plan.fromDate || lastRequest?.fromDate, idx);
    badge.textContent = dateLabel ? `Day ${dayObj.day} • ${dateLabel}` : `Day ${dayObj.day}`;

    const theme = document.createElement("h3");
    theme.className = "day-title";
    theme.textContent = dayObj.theme;

    headerText.append(badge, theme);
    header.appendChild(headerText);

    card.append(
      media,
      header,
      createSlotElement("🌅 Morning", dayObj.morning),
      createSlotElement("☀️ Afternoon", dayObj.afternoon),
      createSlotElement("🌙 Evening", dayObj.evening),
      createNotesSection(dayObj)
    );

    elements.itineraryGrid.appendChild(card);
  });

  elements.packingList.innerHTML = "";
  (plan.packingList || []).forEach((item) => {
    const li = document.createElement("li");
    li.className = "packing-item";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.addEventListener("change", updatePackingProgress);

    const span = document.createElement("span");
    span.textContent = item;

    label.append(checkbox, span);
    li.appendChild(label);
    elements.packingList.appendChild(li);
  });
  updatePackingProgress();

  elements.foodList.innerHTML = "";
  (plan.localFoods || []).forEach((food) => {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = food.name;
    const span = document.createElement("span");
    span.textContent = food.description;
    li.append(strong, span);
    elements.foodList.appendChild(li);
  });

  elements.localTip.textContent = plan.proTip || "";
  elements.resultsSection.classList.remove("hidden");
  elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

// --- Copy Plan ---
elements.copyPlanBtn.addEventListener("click", async () => {
  if (!currentPlan) return;
  const lines = [
    `${currentPlan.tripTitle} (${currentPlan.estimatedTotalCost})`,
    currentPlan.summary,
    "",
  ];
  currentPlan.days.forEach((d) => {
    lines.push(`Day ${d.day}: ${d.theme}`);
    lines.push(`- Morning: ${d.morning.title} (${d.morning.cost})`);
    lines.push(`- Afternoon: ${d.afternoon.title} (${d.afternoon.cost})`);
    lines.push(`- Evening: ${d.evening.title} (${d.evening.cost})`);
    if (d.notes && d.notes.length) {
      lines.push(`- Notes: ${d.notes.join("; ")}`);
    }
    lines.push("");
  });
  lines.push(`Pro Tip: ${currentPlan.proTip}`);

  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    showStatus("Itinerary copied to clipboard!");
  } catch {
    showStatus("Could not access clipboard—use Print / PDF instead.", true);
  }
});

// --- Orchestrator ---
async function generateTrip(requestParams) {
  lastRequest = requestParams;
  showStatus("");
  elements.resultsSection.classList.add("hidden");
  setLoading(
    true,
    requestParams.refinement
      ? `Refining your ${requestParams.destination} itinerary...`
      : `Planning your ${requestParams.days}-day trip to ${requestParams.destination}...`
  );

  // Fetch free travel options (OpenStreetMap + OSRM) in parallel
  const travelPromise = fetchTravelOptions(requestParams.originCity, requestParams.destination);

  // Use instant curated plans for featured destinations (Goa, Manali, Tokyo, Jaipur)
  const curated = buildCuratedItinerary(requestParams);
  if (curated) {
    curated.fromDate = requestParams.fromDate;
    curated.toDate = requestParams.toDate;
    const [, travelData] = await Promise.all([
      new Promise((resolve) => setTimeout(resolve, 350)),
      travelPromise,
    ]);
    setLoading(false);
    renderTravelOptions(travelData);
    renderItinerary(curated);
    return;
  }

  // Use AI models (Gemini primary, Groq fallback) for any new destination
  try {
    const [res, travelData] = await Promise.all([
      fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestParams),
      }),
      travelPromise,
    ]);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to generate itinerary.");
    }
    data.fromDate = requestParams.fromDate;
    data.toDate = requestParams.toDate;
    setLoading(false);
    renderTravelOptions(travelData);
    renderItinerary(data);
  } catch (err) {
    setLoading(false);
    showStatus(err.message || "Could not generate itinerary.", true);
  }
}

elements.tripForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const destination = elements.destination.value.trim();
  const originCity = elements.originCity.value.trim();
  if (!destination) return;

  const fromDate = elements.fromDate.value;
  const toDate = elements.toDate.value;
  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);
  const diffDays = Math.round((end - start) / 86400000) + 1;

  if (!fromDate || !toDate || diffDays < 1) {
    showStatus("Please select a valid From and To date.", true);
    return;
  }
  if (diffDays > 10) {
    showStatus("Please select a trip range of up to 10 days.", true);
    return;
  }

  generateTrip({
    originCity,
    destination,
    days: diffDays,
    fromDate,
    toDate,
    travelers: elements.travelers.value,
    budget: elements.budget.value,
    vibe: elements.vibe.value,
    refinement: null,
  });
});

elements.cheaperBtn.addEventListener("click", () => {
  if (!lastRequest) return;
  generateTrip({ ...lastRequest, budget: "Budget", refinement: "cheaper" });
});

elements.foodieBtn.addEventListener("click", () => {
  if (!lastRequest) return;
  generateTrip({ ...lastRequest, vibe: "Foodie", refinement: "foodie" });
});

elements.printBtn.addEventListener("click", () => {
  window.print();
});

// Initialize
applyTheme(localStorage.getItem(THEME_KEY) || "light");
updateAuthUI();
initDatesAndQuery();
renderSavedTrips();

// --- AI Trip Chat Assistant ---
function appendChatMessage(role, text, isTyping = false) {
  const div = document.createElement("div");
  div.className = `chat-msg ${role === "user" ? "chat-msg-user" : "chat-msg-ai"}${isTyping ? " chat-msg-typing" : ""}`;
  div.textContent = text;
  elements.chatMessages.appendChild(div);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
  return div;
}

async function sendChatMessage(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  appendChatMessage("user", trimmed);
  chatHistory.push({ role: "user", text: trimmed });
  elements.chatInput.value = "";
  elements.chatSendBtn.disabled = true;

  const typingBubble = appendChatMessage("ai", "Thinking...", true);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: trimmed,
        tripContext: currentPlan,
        history: chatHistory,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not reach AI assistant.");
    }
    typingBubble.classList.remove("chat-msg-typing");
    typingBubble.textContent = data.reply;
    chatHistory.push({ role: "ai", text: data.reply });
  } catch (err) {
    typingBubble.classList.remove("chat-msg-typing");
    typingBubble.textContent = `⚠️ ${err.message || "Unable to reply right now."}`;
  } finally {
    elements.chatSendBtn.disabled = false;
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
  }
}

elements.chatFab.addEventListener("click", () => {
  elements.chatWidget.classList.toggle("hidden");
  if (!elements.chatWidget.classList.contains("hidden")) {
    elements.chatInput.focus();
  }
});

elements.closeChatBtn.addEventListener("click", () => {
  elements.chatWidget.classList.add("hidden");
});

elements.chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChatMessage(elements.chatInput.value);
});

document.querySelectorAll(".chat-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    sendChatMessage(chip.dataset.q);
  });
});
