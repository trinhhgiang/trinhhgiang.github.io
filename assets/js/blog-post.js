/* Blog article enhancements. Plain JS, no dependencies.
 * The article is fully readable without this file; everything here is progressive enhancement:
 * table of contents, heading anchors, reading progress, code copy buttons, callouts,
 * image captions + zoom, and scrollable tables. */
(function () {
  "use strict";

  var content = document.getElementById("article-content");
  if (!content) return;

  /* ---------- Headings: anchors + table of contents ---------- */
  function buildToc() {
    var headings = content.querySelectorAll("h2[id], h3[id]");
    var toc = document.querySelector(".blog-toc");
    var nav = toc && toc.querySelector(".blog-toc__nav");

    var titles = {};
    headings.forEach(function (h) {
      titles[h.id] = h.textContent.trim();
      var a = document.createElement("a");
      a.className = "blog-anchor";
      a.href = "#" + h.id;
      a.setAttribute("aria-label", "Link to section: " + titles[h.id]);
      a.textContent = "#";
      h.appendChild(a);
    });

    if (!nav || headings.length < 2) return;

    var list = document.createElement("ol");
    var links = {};
    var currentSub = null;
    headings.forEach(function (h) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = titles[h.id];
      li.appendChild(a);
      links[h.id] = a;
      if (h.tagName === "H3" && list.lastElementChild) {
        if (!currentSub) {
          currentSub = document.createElement("ol");
          list.lastElementChild.appendChild(currentSub);
        }
        currentSub.appendChild(li);
      } else {
        currentSub = null;
        list.appendChild(li);
      }
    });
    nav.appendChild(list);
    toc.hidden = false;

    /* Collapse the TOC by default on small screens. */
    var details = toc.querySelector("details");
    if (details && window.matchMedia("(max-width: 1023px)").matches) details.open = false;

    /* Highlight the section currently being read: the last heading above the top of the viewport. */
    var active = null;
    var ticking = false;
    function spy() {
      ticking = false;
      var current = headings[0];
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top <= 120) current = headings[i]; else break;
      }
      var link = links[current.id];
      if (link === active) return;
      if (active) { active.classList.remove("is-active"); active.removeAttribute("aria-current"); }
      active = link;
      active.classList.add("is-active");
      active.setAttribute("aria-current", "location");
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(spy); }
    }, { passive: true });
    spy();
  }

  /* ---------- Reading progress ---------- */
  function readingProgress() {
    var bar = document.querySelector(".blog-progress__bar");
    if (!bar) return;
    var ticking = false;
    function update() {
      var rect = content.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var ratio = total > 0 ? Math.min(Math.max(-rect.top / total, 0), 1) : 1;
      bar.style.transform = "scaleX(" + ratio + ")";
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Clipboard helper ---------- */
  function copyWithTextarea(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "absolute";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok ? Promise.resolve() : Promise.reject(new Error("copy failed"));
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return copyWithTextarea(text); });
    }
    return copyWithTextarea(text);
  }

  function flash(button, label, message) {
    label.textContent = message;
    button.classList.add("is-done");
    setTimeout(function () { label.textContent = button.dataset.label; button.classList.remove("is-done"); }, 1800);
  }

  /* ---------- Code blocks: language label + copy button ---------- */
  var LANG_NAMES = { js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", typescript: "TypeScript",
    py: "Python", python: "Python", sh: "Shell", bash: "Bash", shell: "Shell", console: "Console",
    json: "JSON", yaml: "YAML", yml: "YAML", html: "HTML", css: "CSS", sql: "SQL", go: "Go",
    rust: "Rust", java: "Java", plaintext: "Text", text: "Text", diff: "Diff", toml: "TOML", markdown: "Markdown" };

  function enhanceCode() {
    content.querySelectorAll("div.highlighter-rouge").forEach(function (block) {
      var pre = block.querySelector("pre");
      if (!pre) return;
      var match = block.className.match(/language-([\w+-]+)/);
      var lang = match ? match[1] : "text";

      var bar = document.createElement("div");
      bar.className = "blog-code__bar";
      var name = document.createElement("span");
      name.className = "blog-code__lang";
      name.textContent = LANG_NAMES[lang] || lang;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "blog-code__copy";
      button.dataset.label = "Copy";
      button.setAttribute("aria-label", "Copy " + name.textContent + " code to clipboard");
      var label = document.createElement("span");
      label.textContent = "Copy";
      label.setAttribute("aria-live", "polite");
      button.appendChild(label);
      button.addEventListener("click", function () {
        copyText(pre.innerText.replace(/\n$/, "")).then(
          function () { flash(button, label, "Copied"); },
          function () { flash(button, label, "Press Ctrl+C"); }
        );
      });
      bar.appendChild(name);
      bar.appendChild(button);
      block.classList.add("blog-code");
      block.insertBefore(bar, block.firstChild);
      pre.setAttribute("tabindex", "0");
      pre.setAttribute("aria-label", name.textContent + " code");
    });
  }

  /* ---------- Callouts: GitHub-style  > [!NOTE] / [!TIP] / [!WARNING] / [!IMPORTANT] / [!CAUTION] ---------- */
  var CALLOUTS = { NOTE: "Note", TIP: "Tip", IMPORTANT: "Important", WARNING: "Warning", CAUTION: "Caution" };

  function enhanceCallouts() {
    content.querySelectorAll("blockquote").forEach(function (bq) {
      var p = bq.querySelector("p");
      if (!p || !p.firstChild || p.firstChild.nodeType !== 3) return;
      var m = p.firstChild.nodeValue.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
      if (!m) return;
      var type = m[1].toUpperCase();
      p.firstChild.nodeValue = p.firstChild.nodeValue.slice(m[0].length);
      if (p.firstChild.nodeValue === "" && p.childNodes.length > 1 && p.childNodes[1].nodeName === "BR") {
        p.removeChild(p.childNodes[1]);
      }
      if (p.textContent.trim() === "") p.parentNode.removeChild(p);

      var aside = document.createElement("aside");
      aside.className = "blog-callout blog-callout--" + type.toLowerCase();
      aside.setAttribute("role", "note");
      var title = document.createElement("p");
      title.className = "blog-callout__title";
      title.textContent = CALLOUTS[type];
      aside.appendChild(title);
      while (bq.firstChild) aside.appendChild(bq.firstChild);
      bq.parentNode.replaceChild(aside, bq);
    });
  }

  /* ---------- Images: title -> caption, click to zoom ---------- */
  function enhanceImages() {
    var dialog = document.querySelector(".blog-lightbox");
    var canZoom = dialog && typeof dialog.showModal === "function";
    var zoomImg = dialog && dialog.querySelector("img");

    content.querySelectorAll("img").forEach(function (img) {
      var parent = img.parentElement;
      /* Markdown images live alone in a <p>; promote them to <figure> with an optional caption. */
      if (parent.tagName === "P" && parent.childElementCount === 1 && parent.textContent.trim() === "") {
        var figure = document.createElement("figure");
        figure.className = "blog-figure";
        parent.parentNode.replaceChild(figure, parent);
        figure.appendChild(img);
        if (img.title) {
          var cap = document.createElement("figcaption");
          cap.textContent = img.title;
          figure.appendChild(cap);
          img.removeAttribute("title");
        }
      }
      if (!canZoom || img.closest("a")) return;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "blog-zoom";
      button.setAttribute("aria-label", "Enlarge image" + (img.alt ? ": " + img.alt : ""));
      img.parentNode.insertBefore(button, img);
      button.appendChild(img);
      button.addEventListener("click", function () {
        zoomImg.src = img.currentSrc || img.src;
        zoomImg.alt = img.alt;
        dialog.showModal();
      });
    });

    if (canZoom) {
      dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    }
  }

  /* ---------- Tables: horizontal scroll container ---------- */
  function enhanceTables() {
    content.querySelectorAll("table").forEach(function (table) {
      if (table.closest(".highlight")) return; /* rouge line-number tables */
      var wrap = document.createElement("div");
      wrap.className = "blog-table";
      wrap.setAttribute("tabindex", "0");
      wrap.setAttribute("role", "region");
      wrap.setAttribute("aria-label", "Table (scrollable)");
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
  }

  /* ---------- Share: copy link ---------- */
  function enhanceShare() {
    var button = document.querySelector(".blog-share__copy");
    if (!button) return;
    var label = button.querySelector("span");
    button.dataset.label = label.textContent;
    label.setAttribute("aria-live", "polite");
    button.hidden = false;
    button.addEventListener("click", function () {
      copyText(button.dataset.copyUrl).then(
        function () { flash(button, label, "Link copied"); },
        function () { flash(button, label, "Copy failed"); }
      );
    });
  }

  enhanceCallouts();
  enhanceCode();
  enhanceImages();
  enhanceTables();
  buildToc();
  enhanceShare();
  readingProgress();
})();
