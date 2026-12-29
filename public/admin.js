(() => {
  const sidebar = document.getElementById("adminSidebar");
  const backdrop = document.querySelector("[data-admin-backdrop]");
  const openButtons = document.querySelectorAll("[data-admin-menu-toggle]");
  const closeButtons = document.querySelectorAll("[data-admin-menu-close]");

  if (!sidebar) {
    return;
  }

  const setOpen = (open) => {
    sidebar.classList.toggle("is-open", open);
    document.body.classList.toggle("admin-nav-open", open);
    if (backdrop) {
      backdrop.classList.toggle("is-visible", open);
      backdrop.setAttribute("aria-hidden", open ? "false" : "true");
    }
    openButtons.forEach((button) => {
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
  };

  openButtons.forEach((button) => {
    button.addEventListener("click", () => setOpen(true));
  });

  closeButtons.forEach((button) => {
    button.addEventListener("click", () => setOpen(false));
  });

  if (backdrop) {
    backdrop.addEventListener("click", () => setOpen(false));
  }

  sidebar.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) {
      setOpen(false);
    }
  });

  document.querySelectorAll("[data-admin-delete]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const username = link.getAttribute("data-admin-delete") || "this user";
      if (!window.confirm("Delete " + username + "?")) {
        event.preventDefault();
      }
    });
  });

  const userSearchInput = document.querySelector("[data-admin-user-search]");
  const userRows = Array.from(document.querySelectorAll("[data-admin-user-row]"));
  const noResultsRow = document.querySelector("[data-admin-users-no-results]");
  const visibleCount = document.querySelector("[data-admin-users-visible]");

  if (userSearchInput && userRows.length > 0) {
    const applyUserFilter = () => {
      const query = userSearchInput.value.trim().toLowerCase();
      let matches = 0;

      userRows.forEach((row) => {
        const haystack = (row.getAttribute("data-search") || row.textContent || "").toLowerCase();
        const isMatch = query === "" || haystack.includes(query);
        row.hidden = !isMatch;
        if (isMatch) {
          matches += 1;
        }
      });

      if (noResultsRow) {
        noResultsRow.hidden = matches !== 0;
      }
      if (visibleCount) {
        visibleCount.textContent = String(matches);
      }
    };

    userSearchInput.addEventListener("input", applyUserFilter);
    applyUserFilter();
  }
})();
