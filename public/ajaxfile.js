let ajaxfile = (str) => {
  const escapeHtml = (value) => {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const hasValue = (value) => value !== null && value !== undefined && String(value).trim() !== "";
  const displayValue = (value) => (hasValue(value) ? escapeHtml(value) : "—");
  const safeUrl = (value) => {
    if (!hasValue(value)) {
      return "";
    }
    const trimmed = String(value).trim();
    try {
      const parsed = new URL(trimmed);
      const protocol = parsed.protocol.toLowerCase();
      return (protocol === "http:" || protocol === "https:") ? trimmed : "";
    } catch (e) {
      return "";
    }
  };

  let xhttp = new XMLHttpRequest();
  xhttp.onreadystatechange = function () {
    if (this.readyState == 4 && this.status == 200) {
      let tblbody = document.getElementById("tblbody");
      tblbody.innerHTML = "";

      let responseData = this.responseText;
      let jsonobj = JSON.parse(responseData);

      if (!Array.isArray(jsonobj) || jsonobj.length === 0) {
        let row = document.createElement("tr");
        row.className = "admin-empty-row";
        let col = document.createElement("td");
        col.setAttribute("colspan", "16");
        col.innerHTML = '<div class="admin-table-empty"><p class="admin-table-empty-title">No movies available</p><p class="admin-table-empty-text">Try a different search or add a new movie to the catalogue.</p></div>';
        row.appendChild(col);
        tblbody.appendChild(row);
        return;
      }

      jsonobj.forEach((item, index) => {
        let row = document.createElement("tr");

        let col = document.createElement("td");
        col.className = "admin-cell-num";
        col.textContent = String(index + 1);
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-title";
        col.textContent = hasValue(item.title) ? String(item.title) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-desc";
        const description = hasValue(item.description) ? String(item.description) : "—";
        col.innerHTML = '<span class="admin-desc-text" title="' + escapeHtml(description) + '">' + escapeHtml(description) + '</span>';
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-nowrap";
        col.textContent = hasValue(item.release_date) ? String(item.release_date) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.textContent = hasValue(item.genre) ? String(item.genre) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.textContent = hasValue(item.director) ? String(item.director) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.textContent = hasValue(item.language) ? String(item.language) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.textContent = hasValue(item.country) ? String(item.country) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-nowrap";
        col.textContent = hasValue(item.budget) ? String(item.budget) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-nowrap";
        col.textContent = hasValue(item.revenue) ? String(item.revenue) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-nowrap";
        col.textContent = hasValue(item.runtime) ? String(item.runtime) : "—";
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "admin-cell-poster";
        const posterUrl = safeUrl(item.poster_url);
        if (posterUrl) {
          const title = hasValue(item.title) ? String(item.title) : "movie";
          col.innerHTML = '<img src="' + escapeHtml(posterUrl) + '" alt="Poster for ' + escapeHtml(title) + '" class="admin-poster-thumb" loading="lazy">';
        } else {
          col.innerHTML = '<span class="admin-poster-placeholder" aria-label="No poster available">No poster</span>';
        }
        row.appendChild(col);

        col = document.createElement("td");
        const trailerUrl = safeUrl(item.trailer_url);
        if (trailerUrl) {
          col.innerHTML = '<a href="' + escapeHtml(trailerUrl) + '" target="_blank" rel="noopener noreferrer" class="admin-link-pill">Watch</a>';
        } else {
          col.innerHTML = '<span class="admin-muted-dash">—</span>';
        }
        row.appendChild(col);

        col = document.createElement("td");
        const movieUrl = safeUrl(item.movie_url);
        if (movieUrl) {
          col.innerHTML = '<a href="' + escapeHtml(movieUrl) + '" target="_blank" rel="noopener noreferrer" class="admin-link-pill admin-link-pill--gold">Play</a>';
        } else {
          col.innerHTML = '<span class="admin-muted-dash">—</span>';
        }
        row.appendChild(col);

        const mid = encodeURIComponent(String(item.mid === undefined || item.mid === null ? "" : item.mid));

        col = document.createElement("td");
        col.className = "text-center";
        col.innerHTML = '<a href="/deletemovie?mid=' + mid + '" class="admin-btn admin-btn-danger admin-btn-sm">Delete</a>';
        row.appendChild(col);

        col = document.createElement("td");
        col.className = "text-center";
        col.innerHTML = '<a href="/updatemovie?mid=' + mid + '" class="admin-btn admin-btn-outline admin-btn-sm">Update</a>';
        row.appendChild(col);

        tblbody.appendChild(row);
      });
    }
  };
  xhttp.open("GET", "/moviesearch?sm=" +(str), true);
  xhttp.send();
}
