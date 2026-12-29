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
})();
