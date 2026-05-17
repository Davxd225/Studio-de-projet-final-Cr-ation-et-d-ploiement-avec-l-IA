/* ============================================================
   CineWave — Application cinéma JS Vanilla
   ============================================================ */

/* ===== CONFIG ===== */

const TMDB_KEY = "8265bd1679663a7ea12ac168da84d2e8";
const TMDB = "https://api.themoviedb.org/3";

const IMG = "https://image.tmdb.org/t/p/w500";
const IMG_HD = "https://image.tmdb.org/t/p/original";

/* ===== CATÉGORIES ===== */

const CATEGORIES = {
  trending: "/trending/movie/week",
  top_rated: "/movie/top_rated",
  action: "/discover/movie?with_genres=28&sort_by=popularity.desc",
  sci_fi: "/discover/movie?with_genres=878&sort_by=popularity.desc",
  animation: "/discover/movie?with_genres=16&sort_by=popularity.desc",
};

/* ===== ÉTAT ===== */

let currentPage = 1;
let currentQuery = "";
let favorites = JSON.parse(localStorage.getItem("cw_favs")) || [];

/* ===== API ===== */

async function tmdb(path) {
  const separator = path.includes("?") ? "&" : "?";

  const url =
    `${TMDB}${path}${separator}` +
    `api_key=${TMDB_KEY}&language=fr-FR`;

  const res = await fetch(url);

  if (!res.ok) throw new Error("Erreur TMDB : " + res.status);

  return await res.json();
}

/* ===== IMAGE ===== */

function posterUrl(movie) {
  return movie.poster_path
    ? IMG + movie.poster_path
    : `https://placehold.co/400x600/13131f/e50914?text=${encodeURIComponent(
        movie.title || "Film"
      )}`;
}

/* ===== CARTE ===== */

function cardHTML(movie, index = 0) {
  const year = (movie.release_date || "").slice(0, 4) || "—";
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "—";
  const isFav = favorites.includes(movie.id);

  return `
    <article class="card" data-id="${movie.id}" style="animation-delay:${index * 40}ms">

      <div class="card-poster">

        <button class="card-fav ${isFav ? "active" : ""}" data-fav="${movie.id}">
          ★
        </button>

        <img src="${posterUrl(movie)}" alt="${movie.title}" loading="lazy"/>

      </div>

      <div class="card-body">

        <h3 class="card-title">${movie.title}</h3>

        <div class="card-meta">
          <span>${year}</span>
          <span class="card-rating">★ ${rating}</span>
        </div>

        <p class="card-desc">
          ${movie.overview || "Pas de description disponible."}
        </p>

        <button class="card-btn" data-details="${movie.id}">
          Voir détails
        </button>

      </div>

    </article>
  `;
}

/* ===== SKELETON ===== */

function renderSkeletons(container, n = 10) {
  container.innerHTML = Array.from({ length: n })
    .map(() => `<div class="skeleton"></div>`)
    .join("");
}

/* ===== GRID ===== */

function renderGrid(container, movies) {
  if (!movies.length) {
    container.innerHTML = `<p class="empty">Aucun film trouvé.</p>`;
    return;
  }

  container.innerHTML = movies.map(cardHTML).join("");
}

/* ===== CATÉGORIES ===== */

async function loadCategory(key) {
  const grid = document.querySelector(`.grid[data-category="${key}"]`);
  if (!grid) return;

  renderSkeletons(grid, 10);

  try {
    const data = await tmdb(CATEGORIES[key]);
    renderGrid(grid, (data.results || []).slice(0, 12));
  } catch (err) {
    console.warn("Fallback DEMO :", key);
  }
}

async function loadAllCategories() {
  await Promise.all(Object.keys(CATEGORIES).map(loadCategory));
}

/* ===== RECHERCHE ===== */
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchSection = document.getElementById("searchSection");
const searchGrid = document.getElementById("searchGrid");
const noResults = document.getElementById("noResults");

let searchTimeout = null;

/* ===== UX LOADING ===== */

function showLoading() {
  searchGrid.innerHTML = `
    <div style="padding:40px;text-align:center;opacity:.7">
      🔍 Recherche en cours...
    </div>
  `;
}

/* ===== SEARCH TMDB ===== */

async function searchMovies(query, page = 1) {
  try {
    showLoading();

    const res = await fetch(
      `${TMDB}/search/movie?api_key=${TMDB_KEY}&language=fr-FR&query=${encodeURIComponent(query)}&page=${page}`
    );

    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      searchGrid.innerHTML = "";
      noResults.classList.remove("hidden");
      return;
    }

    noResults.classList.add("hidden");

    renderGrid(searchGrid, data.results);

    searchSection.classList.remove("hidden");

  } catch (error) {
    console.error(error);

    searchGrid.innerHTML = `
      <div style="padding:40px;text-align:center;color:red">
        ❌ Erreur de recherche
      </div>
    `;
  }
}

/* ===== TRIGGER SEARCH ===== */

function triggerSearch() {
  const query = searchInput.value.trim();

  if (!query) return;

  searchMovies(query);
}

/* ===== DEBOUNCE INPUT ===== */

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimeout);

  const query = searchInput.value.trim();

  if (!query) {
    searchSection.classList.add("hidden");
    return;
  }

  searchTimeout = setTimeout(() => {
    searchMovies(query);
  }, 500); // anti spam API
});

/* ===== ENTER KEY ===== */

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    triggerSearch();
  }
});

/* ===== BUTTON CLICK ===== */

if (searchBtn) {
  searchBtn.addEventListener("click", triggerSearch);
}
/* ===== PAGINATION ===== */

function updatePagination(page, total) {
  document.getElementById("pageInfo").textContent =
    `Page ${page} / ${total}`;

  document.getElementById("prevPage").disabled = page <= 1;
  document.getElementById("nextPage").disabled = page >= total;
}

document.getElementById("prevPage")?.addEventListener("click", () => {
  if (currentQuery) doSearch(currentQuery, currentPage - 1);
});

document.getElementById("nextPage")?.addEventListener("click", () => {
  if (currentQuery) doSearch(currentQuery, currentPage + 1);
});

/* ===== MODAL ===== */

const modal = document.getElementById("modal");
const modalBody = document.getElementById("modalBody");

async function openModal(id) {
  if (!modal) return;

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  modalBody.innerHTML = `<div style="padding:60px;text-align:center">Chargement...</div>`;

  try {
    const movie = await tmdb(`/movie/${id}`);

    const backdrop = movie.backdrop_path
      ? IMG_HD + movie.backdrop_path
      : posterUrl(movie);

    modalBody.innerHTML = `
      <div class="modal-hero">
        <img src="${backdrop}" alt="${movie.title}">
      </div>

      <div class="modal-content">
        <h2 class="modal-title">${movie.title}</h2>
        <p class="modal-overview">${movie.overview || ""}</p>
      </div>
    `;

  } catch (err) {
    modalBody.innerHTML = `<p>Erreur chargement film</p>`;
  }
}

function closeModal() {
  modal?.classList.add("hidden");
  document.body.style.overflow = "";
}

modal?.addEventListener("click", (e) => {
  if (e.target.dataset.close !== undefined) closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

/* ===== FAVORIS ===== */

function toggleFav(id) {
  const index = favorites.indexOf(id);

  if (index >= 0) favorites.splice(index, 1);
  else favorites.push(id);

  localStorage.setItem("cw_favs", JSON.stringify(favorites));

  document.querySelectorAll(`[data-fav="${id}"]`)
    .forEach(btn => btn.classList.toggle("active"));
}

/* ===== EVENTS GLOBAL ===== */

document.addEventListener("click", (e) => {

  const favBtn = e.target.closest("[data-fav]");
  if (favBtn) {
    toggleFav(+favBtn.dataset.fav);
    return;
  }

  const detailBtn = e.target.closest("[data-details]");
  if (detailBtn) {
    openModal(+detailBtn.dataset.details);
    return;
  }

  const card = e.target.closest(".card");
  if (card) openModal(+card.dataset.id);
});

/* ===== SCROLL ===== */

const navbar = document.getElementById("navbar");
const toTop = document.getElementById("toTop");

window.addEventListener("scroll", () => {
  navbar?.classList.toggle("scrolled", window.scrollY > 20);
  toTop?.classList.toggle("show", window.scrollY > 400);
});

toTop?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ===== THÈME ===== */

const themeBtn = document.getElementById("themeToggle");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (themeBtn) themeBtn.textContent = theme === "light" ? "☀️" : "🌙";
}

applyTheme(localStorage.getItem("cw_theme") || "dark");

themeBtn?.addEventListener("click", () => {
  const current =
    document.documentElement.dataset.theme === "light"
      ? "dark"
      : "light";

  applyTheme(current);
  localStorage.setItem("cw_theme", current);
});

/* ===== NAVBAR BURGER FIX (IMPORTANT) ===== */

const burger = document.getElementById("burger");
const navLinks = document.getElementById("navLinks");

if (burger && navLinks) {
  burger.addEventListener("click", () => {
    navLinks.classList.toggle("open");
    burger.textContent = navLinks.classList.contains("open") ? "✕" : "☰";
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      burger.textContent = "☰";
    });
  });
}

/* ===== INIT ===== */

pagination?.style && (pagination.style.display = "none");
loadAllCategories();