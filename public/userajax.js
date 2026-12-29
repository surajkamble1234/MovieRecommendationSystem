(() => {
  const toggle = document.querySelector("[data-user-menu-toggle]");
  const nav = document.querySelector("[data-user-nav-links]");
  if (!toggle || !nav) return;
  nav.classList.add("is-collapsible");
  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  setOpen(false);
  toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 767) setOpen(false);
  });
})();

(() => {
  const ICONS = {
    film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"></path></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"></path><circle cx="7.5" cy="7.5" r="1.5"></circle></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m10 8 6 4-6 4V8Z"></path></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m10 9 5 3-5 3V9Z"></path></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4V4Z"></path><path d="M12 7v6M9 10h6"></path></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>',
    thumb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"></path><path d="M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.2 6a2 2 0 0 1-2 1.7H7V10l4-8a2 2 0 0 1 4 1.9V5.9Z"></path></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 8v5M12 16h.01"></path></svg>'
  };

  const init = () => {
    const page = document.querySelector(".user-movies-page");
    if (!page || page.dataset.moviesInitialized === "true") {
      return;
    }
    page.dataset.moviesInitialized = "true";

    const grid = document.getElementById("userMoviesGrid");
    const results = document.getElementById("userMoviesResults");
    const status = document.getElementById("userMoviesStatus");
    const form = document.getElementById("userMoviesSearchForm");
    const searchInput = document.getElementById("userMoviesSearch");
    const genreSelect = document.getElementById("userMoviesGenre");
    const clearButton = document.querySelector("[data-user-movies-reset]");

    if (!grid || !results || !form || !searchInput || !genreSelect) {
      return;
    }

    let debounceTimer = null;
    let controller = null;
    let requestSequence = 0;
    let displayedQuery = "";
    let latestQuery = "";

    const hasValue = (value) => value !== null && value !== undefined && String(value).trim() !== "";

    const createElement = (tagName, className, text) => {
      const node = document.createElement(tagName);
      if (className) {
        node.className = className;
      }
      if (text !== undefined && text !== null) {
        node.textContent = text;
      }
      return node;
    };

    const createMetaItem = (className, iconSvg, text) => {
      const item = createElement("span", "user-movies-meta-item" + (className ? " " + className : ""));
      item.innerHTML = iconSvg;
      item.appendChild(createElement("span", "", text));
      return item;
    };

    const setActionContent = (node, iconSvg, label) => {
      node.innerHTML = iconSvg;
      node.appendChild(createElement("span", "", label));
    };

    const createExternalAction = (url, className, iconSvg, label, ariaLabel) => {
      const link = createElement("a", "user-movies-action " + className);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", ariaLabel);
      setActionContent(link, iconSvg, label);
      return link;
    };

    const createDisabledAction = (iconSvg, label, title) => {
      const action = createElement("span", "user-movies-action user-movies-action-disabled");
      action.setAttribute("aria-disabled", "true");
      action.title = title;
      setActionContent(action, iconSvg, label);
      return action;
    };

    const createInternalAction = (href, className, iconSvg, label, ariaLabel) => {
      const link = createElement("a", "user-movies-action" + (className ? " " + className : ""));
      link.href = href;
      link.setAttribute("aria-label", ariaLabel);
      setActionContent(link, iconSvg, label);
      return link;
    };

    const createMovieCard = (item) => {
      const movie = item && typeof item === "object" ? item : {};
      const title = hasValue(movie.title) ? String(movie.title) : "Untitled movie";
      const card = createElement("article", "user-movies-card");

      const posterWrap = createElement("div", "user-movies-poster-wrap");
      const fallback = createElement("div", "user-movies-poster-fallback");
      fallback.setAttribute("aria-hidden", "true");
      fallback.innerHTML = ICONS.film;
      fallback.appendChild(createElement("span", "", "Poster unavailable"));
      posterWrap.appendChild(fallback);

      if (hasValue(movie.poster_url)) {
        const poster = document.createElement("img");
        poster.className = "user-movies-poster-img";
        poster.src = String(movie.poster_url).trim();
        poster.alt = "Poster for " + title;
        poster.loading = "lazy";
        poster.decoding = "async";
        posterWrap.appendChild(poster);
      }

      card.appendChild(posterWrap);

      const body = createElement("div", "user-movies-card-body");
      body.appendChild(createElement("h3", "user-movies-title", title));

      if (hasValue(movie.release_date) || hasValue(movie.genre) || hasValue(movie.language)) {
        const meta = createElement("div", "user-movies-meta");

        if (hasValue(movie.release_date)) {
          meta.appendChild(createMetaItem("", ICONS.calendar, String(movie.release_date)));
        }
        if (hasValue(movie.genre)) {
          meta.appendChild(createMetaItem("user-movies-meta-genre", ICONS.tag, String(movie.genre)));
        }
        if (hasValue(movie.language)) {
          meta.appendChild(createMetaItem("", ICONS.globe, String(movie.language)));
        }

        body.appendChild(meta);
      }

      if (hasValue(movie.description)) {
        body.appendChild(createElement("p", "user-movies-desc", String(movie.description)));
      }

      const actions = createElement("div", "user-movies-actions");

      if (hasValue(movie.trailer_url)) {
        actions.appendChild(createExternalAction(
          String(movie.trailer_url).trim(),
          "user-movies-action-primary",
          ICONS.play,
          "Trailer",
          "Watch trailer for " + title
        ));
      } else {
        actions.appendChild(createDisabledAction(ICONS.play, "Trailer", "No trailer available"));
      }

      if (hasValue(movie.movie_url)) {
        actions.appendChild(createExternalAction(
          String(movie.movie_url).trim(),
          "user-movies-action-outline",
          ICONS.video,
          "Watch",
          "Watch " + title
        ));
      } else {
        actions.appendChild(createDisabledAction(ICONS.video, "Watch", "No movie link available"));
      }

      const encodedMid = encodeURIComponent(String(movie.mid));

      actions.appendChild(createInternalAction(
        "/watchlist?mid=" + encodedMid,
        "",
        ICONS.bookmark,
        "Add to Watchlist",
        "Add " + title + " to watchlist"
      ));

      actions.appendChild(createInternalAction(
        "/ratinguser?mid=" + encodedMid,
        "",
        ICONS.star,
        "Rate / Review",
        "Rate and review " + title
      ));

      actions.appendChild(createInternalAction(
        "/recommended?mid=" + encodedMid,
        "user-movies-action-wide",
        ICONS.thumb,
        "Recommend",
        "Recommend " + title
      ));

      body.appendChild(actions);
      card.appendChild(body);
      return card;
    };

    const bindPosterFallbacks = (root) => {
      root.querySelectorAll(".user-movies-poster-img").forEach((poster) => {
        if (poster.dataset.fallbackBound === "true") {
          return;
        }
        poster.dataset.fallbackBound = "true";
        poster.addEventListener("error", () => {
          poster.classList.add("is-hidden");
        }, { once: true });
        if (poster.complete && poster.naturalWidth === 0) {
          poster.classList.add("is-hidden");
        }
      });
    };

    const setBusy = (busy) => {
      results.classList.toggle("is-loading", busy);
      grid.setAttribute("aria-busy", busy ? "true" : "false");
    };

    const showState = (options) => {
      const state = createElement("div", "user-movies-empty" + (options.isError ? " user-movies-error" : ""));
      state.setAttribute("role", options.isError ? "alert" : "status");

      const iconWrap = createElement("div", "user-movies-empty-icon");
      iconWrap.setAttribute("aria-hidden", "true");
      iconWrap.innerHTML = options.iconSvg || ICONS.film;
      state.appendChild(iconWrap);

      state.appendChild(createElement("h2", "", options.title));
      state.appendChild(createElement("p", "", options.message));

      if (options.buttonLabel && options.onButtonClick) {
        const button = createElement("button", "user-btn user-btn-outline", options.buttonLabel);
        button.type = "button";
        button.addEventListener("click", options.onButtonClick);
        state.appendChild(button);
      }

      grid.replaceChildren(state);
    };

    const resetFilters = () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      searchInput.value = "";
      genreSelect.value = "";
      loadMovies("", true);
    };

    const renderMovies = (movies, query) => {
      if (!movies.length) {
        if (query) {
          showState({
            title: "No movies found",
            message: "We couldn't find any movies matching your search. Try a different title or genre, or clear your filters.",
            buttonLabel: "Clear filters",
            onButtonClick: resetFilters
          });
        } else {
          showState({
            title: "No movies available yet",
            message: "The MovieGyan library has no movies to show right now. Please check back soon."
          });
        }
        return;
      }

      const fragment = document.createDocumentFragment();
      movies.forEach((movie) => {
        fragment.appendChild(createMovieCard(movie));
      });
      grid.replaceChildren(fragment);
      bindPosterFallbacks(grid);
    };

    const showErrorState = (query) => {
      showState({
        isError: true,
        iconSvg: ICONS.alert,
        title: "Unable to load movies",
        message: "We couldn't fetch the movie library right now. Please check your connection and try again.",
        buttonLabel: "Try Again",
        onButtonClick: () => loadMovies(query, true)
      });
    };

    const loadMovies = (rawQuery, force = false) => {
      const query = String(rawQuery || "").trim();

      if (!force && query === latestQuery) {
        return;
      }

      latestQuery = query;

      if (controller) {
        controller.abort();
      }

      const currentController = new AbortController();
      controller = currentController;
      const requestNumber = ++requestSequence;

      setBusy(true);
      if (status) {
        status.textContent = "Loading movies...";
      }

      fetch("/moviesearch?sm=" + encodeURIComponent(query), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: currentController.signal
      }).then((response) => {
        if (!response.ok) {
          throw new Error("Movie search request failed");
        }
        return response.json();
      }).then((data) => {
        if (requestNumber !== requestSequence) {
          return;
        }
        if (!Array.isArray(data)) {
          throw new Error("Unexpected movie search response");
        }

        controller = null;
        setBusy(false);
        if (status) {
          status.textContent = query ? 'Showing results for "' + query + '"' : "";
        }
        renderMovies(data, query);
        displayedQuery = query;
        latestQuery = query;
      }).catch((error) => {
        if (error && error.name === "AbortError") {
          return;
        }
        if (requestNumber !== requestSequence) {
          return;
        }

        controller = null;
        latestQuery = displayedQuery;
        setBusy(false);
        if (status) {
          status.textContent = "";
        }
        showErrorState(query);
      });
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      genreSelect.value = "";
      const query = searchInput.value.trim();
      searchInput.value = query;
      loadMovies(query, true);
    });

    searchInput.addEventListener("input", () => {
      genreSelect.value = "";
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        loadMovies(searchInput.value);
      }, 350);
    });

    genreSelect.addEventListener("change", () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      searchInput.value = "";
      loadMovies(genreSelect.value);
    });

    if (clearButton) {
      clearButton.addEventListener("click", resetFilters);
    }

    bindPosterFallbacks(grid);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
