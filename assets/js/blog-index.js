/* Blog index: client-side search, category filter and "show more".
 * Works on the server-rendered list (data-* attributes on each .post-card), so no search index
 * or network request is needed. Without JavaScript every article is simply listed. */
(function () {
  "use strict";

  var list = document.getElementById("blog-list");
  var input = document.getElementById("blog-search-input");
  if (!list || !input) return;

  var items = Array.prototype.slice.call(list.querySelectorAll(".blog-list__item"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".blog-cats [data-category]"));
  var featured = document.querySelector("[data-featured-section]");
  var status = document.querySelector(".blog-status");
  var empty = document.querySelector(".blog-noresults");
  var more = document.querySelector(".blog-more");
  var pageSize = parseInt(list.getAttribute("data-page-size"), 10) || 10;

  var state = { q: "", category: "", limit: pageSize };

  items.forEach(function (item) {
    var card = item.querySelector(".post-card");
    item._haystack = [card.dataset.title, card.dataset.desc, card.dataset.tags, card.dataset.category.replace(/-/g, " ")].join(" ");
    item._category = card.dataset.category;
  });

  function matches(item, terms) {
    if (state.category && item._category !== state.category) return false;
    for (var i = 0; i < terms.length; i++) {
      if (item._haystack.indexOf(terms[i]) === -1) return false;
    }
    return true;
  }

  function render() {
    var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var filtering = terms.length > 0 || state.category !== "";
    var shown = 0;
    var total = 0;
    var visibleItems = [];

    /* The featured post sits above the list; avoid showing it twice unless the reader is filtering. */
    if (featured) featured.hidden = filtering;

    items.forEach(function (item) {
      var isFeaturedDup = !filtering && item.hasAttribute("data-is-featured") && featured;
      var ok = !isFeaturedDup && matches(item, terms);
      if (ok) total++;
      var visible = ok && shown < state.limit;
      if (visible) { shown++; visibleItems.push(item); }
      item.hidden = !visible;
    });

    empty.hidden = total !== 0;
    more.hidden = shown >= total;
    if (!more.hidden) more.textContent = "Show more articles (" + (total - shown) + " more)";

    status.textContent = filtering
      ? total + (total === 1 ? " article" : " articles") + " found"
      : "";

    chips.forEach(function (chip) {
      if (chip.dataset.category === state.category) chip.setAttribute("aria-current", "page");
      else chip.removeAttribute("aria-current");
    });
    return visibleItems;
  }

  function syncUrl() {
    var params = new URLSearchParams(window.location.search);
    if (state.q) params.set("q", state.q); else params.delete("q");
    if (state.category) params.set("category", state.category); else params.delete("category");
    var qs = params.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
  }

  function update(changes) {
    for (var k in changes) state[k] = changes[k];
    state.limit = pageSize;
    render();
    syncUrl();
  }

  /* Initial state from the URL (?q=...&category=...). */
  var params = new URLSearchParams(window.location.search);
  state.q = params.get("q") || "";
  state.category = params.get("category") || "";
  input.value = state.q;

  var debounce;
  input.addEventListener("input", function () {
    clearTimeout(debounce);
    debounce = setTimeout(function () { update({ q: input.value.trim() }); }, 80);
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (input.value) { e.preventDefault(); input.value = ""; update({ q: "" }); }
      else input.blur();
    }
  });

  /* Press "/" anywhere (outside form fields) to jump to search. */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement.isContentEditable) return;
    e.preventDefault();
    input.focus();
  });

  /* Category chips filter in place; they remain normal links to category pages without JS. */
  chips.forEach(function (chip) {
    chip.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      var cat = chip.dataset.category;
      update({ category: state.category === cat ? "" : cat });
    });
  });

  more.addEventListener("click", function () {
    var before = state.limit;
    state.limit += pageSize;
    var firstNew = render()[before];
    /* Move focus to the first newly revealed article for keyboard users. */
    if (firstNew) {
      var link = firstNew.querySelector(".post-card__title a");
      if (link) link.focus();
    }
  });

  var reset = document.querySelector("[data-reset]");
  if (reset) reset.addEventListener("click", function () {
    input.value = "";
    update({ q: "", category: "" });
    input.focus();
  });

  render();
})();
