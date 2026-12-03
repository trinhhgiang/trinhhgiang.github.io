# Blog Guide

How the technical blog at `/blog/` works and how to publish a post. Each post is a Markdown file. Publishing a post never needs HTML, CSS or JS changes.

## 1. Architecture

The site is a Jekyll site (the AcademicPages template). GitHub Pages builds it automatically from the `master` branch: every push triggers GitHub's built-in "pages build and deployment" job. There is no build step of our own.

That build only allows GitHub's whitelisted plugins, so the blog uses only Liquid templates plus two small vanilla JS files:

| Concern | How it works |
|---|---|
| Posts | Standard Jekyll posts in `_posts/`, URL `/blog/<slug>/` |
| Drafts | Files in `_drafts/`, which GitHub Pages never builds |
| Listing, featured post, categories, tags | Liquid at build time |
| Search, category filter, "show more" | `assets/js/blog-index.js`, works on the rendered list, no index file |
| TOC, reading progress, copy buttons, callouts, captions, image zoom | `assets/js/blog-post.js` |
| Read time | Word count ÷ `words_per_minute` in `_data/blog.yml` |
| RSS / sitemap / robots.txt | `jekyll-feed` → `/feed.xml`, `jekyll-sitemap` → `/sitemap.xml` + `/robots.txt` |
| SEO | `_includes/blog/seo.html`: Open Graph, Twitter card, JSON-LD `BlogPosting` |
| Math / diagrams | MathJax and Mermaid from CDN (`_includes/footer/custom.html`) |

The writing workflow (Claude Code Skills) and the website only share Markdown files. Neither one depends on the other at runtime.

## 2. Folder structure

```text
_posts/YYYY-MM-DD-<slug>.md     published posts
_drafts/<slug>.md               drafts (preview only)
images/blog/<slug>/             cover + figures for a post
templates/blog-post.md          template to copy for new posts
_data/blog.yml                  blog intro, categories, words per minute, page size
_pages/blog/                    /blog/, /blog/tags/, /blog/category/<slug>/
_layouts/blog*.html             page layouts
_includes/blog/                 small template parts (card, meta, share, related, SEO…)
_sass/layout/_blog*.scss        blog styles (all scoped under .blog)
assets/js/blog-*.js             progressive enhancements
scripts/check-blog.rb           post validator (also runs in GitHub Actions)
```

## 3. Writing a new post

1. Pick a slug: lowercase-kebab-case, short, and stable (it becomes the URL), for example `rag-evaluation`.
2. Copy the template:
   ```bash
   cp templates/blog-post.md _drafts/rag-evaluation.md
   mkdir -p images/blog/rag-evaluation
   ```
3. Write the post and put its images in `images/blog/rag-evaluation/`.
4. Validate and preview (sections 6 and 7).
5. Publish (section 8).

## 4. Front matter

| Field | Required | Meaning |
|---|---|---|
| `title` | yes | Article title. Also used for `<title>`, Open Graph and the card. |
| `description` | yes | 1–2 sentences (120–160 chars). Used as the subtitle, card text, meta description and RSS summary. |
| `date` | posts: from filename | Publish date `YYYY-MM-DD`. In `_posts/` the filename date is the default. |
| `updated` | no | Date of the last meaningful revision. Shown as "Updated …" and used as `dateModified`. |
| `category` | yes | Exactly one name from `_data/blog.yml`: AI Agents, LLMs & Generative AI, NLP & Speech AI, AI Engineering, System Architecture, Research & Experiments. |
| `tags` | recommended | 2–5 strings. Each tag gets an anchor on `/blog/tags/`. |
| `featured` | no | `true` makes the post a candidate for the featured slot. The newest featured post wins; with none, the newest post is featured. |
| `draft` | no | `true` while the file is in `_drafts/`. It must be `false` (or removed) in `_posts/`. |
| `cover` | no | Image file name, relative to `images/blog/<slug>/`. A path starting with `/` or `https://` is used as-is. |
| `cover_alt` | with `cover` | Description of the cover for screen readers. |
| `author` | no | Overrides the author name. Defaults to `author.name` in `_config.yml`. |
| `last_modified_at` | no | Optional. Sets `<lastmod>` in `sitemap.xml` (jekyll-sitemap reads this field, not `updated`). |

Missing optional fields are fine:

- No cover: no image block, and social cards fall back to text.
- No description: the first paragraph is used instead, but the validator still reports an error.
- An unknown category is shown as plain text without a link, and the validator reports it.

## 5. Content conventions

- **Headings:** start at `##`. The page title is the only `#`. `##` and `###` headings go into the table of contents.
- **Code:** use fenced blocks with a language (` ```python `, ` ```ts `, ` ```bash `, ` ```json `). Each block gets a language label and a copy button automatically.
- **Images:**
  ```markdown
  ![Alt text that describes the image](/images/blog/<slug>/figure.png "Caption shown under the image")
  ```
  - The title in quotes becomes the caption.
  - Images are lazy-loaded and can be clicked to zoom.
  - Paths must start with `/`.
  - Keep images under 400 KB (WebP/AVIF, or SVG for diagrams) and about 1600 px wide.
- **Diagrams:** a ` ```mermaid ` block renders in the browser and follows light/dark mode. For complex diagrams, export an SVG to `images/blog/<slug>/`.
- **Math (kramdown + MathJax):** write `$$x^2$$` inside a sentence for inline math, and put `$$` on lines of their own for a display equation. A single `$` is not math; it stays plain text, so prices like $5 are safe.
- **Callouts:** use the GitHub syntax, so drafts render correctly on GitHub too.
  ```markdown
  > [!NOTE]
  > Text. Also: [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]
  ```
- **Tables:** standard GFM tables. They scroll horizontally on small screens.
- **Links to other posts:** `/blog/<slug>/`.
- **Style:** explain how something works, not just what it is. Every factual claim needs a source in a References section. No filler intros.

## 6. Validation

```bash
ruby scripts/check-blog.rb                     # all posts and drafts
ruby scripts/check-blog.rb _drafts/my-post.md  # one file
```

The validator only needs Ruby's standard library. It checks:

- Front matter parses.
- Required fields are present and the category is a valid one.
- Dates are valid.
- The cover and images exist.
- No `draft: true` is left in `_posts/`.
- Slugs are unique and not reserved.

It warns about large images, missing alt text and future dates. The "Check blog posts" GitHub Action runs the same script on every push that touches posts or blog images.

## 7. Local preview

With Docker (no local Ruby setup needed):

```bash
docker compose build                       # first time only
docker compose run --rm --service-ports jekyll-site \
  jekyll serve -H 0.0.0.0 --drafts --config _config.yml,_config_docker.yml
# open http://localhost:4000/blog/
```

Without Docker, using Ruby + Bundler:

```bash
bundle install
bundle exec jekyll serve --drafts --config _config.yml,_config_docker.yml
```

- `--drafts` includes everything in `_drafts/`. Drafts show a "Draft — not published" badge.
- Leave out `--drafts` to see exactly what production will publish.
- To check the production listing filter as well, add `JEKYLL_ENV=production`.

## 8. Publishing

1. Run `ruby scripts/check-blog.rb _drafts/<slug>.md` and fix any errors.
2. Move the draft to `_posts/` with the publish date in the filename, and set `draft: false`:
   ```bash
   git mv _drafts/<slug>.md _posts/2026-12-15-<slug>.md
   ```
3. Run `ruby scripts/check-blog.rb` again.
4. Commit and push to `master`. GitHub Pages rebuilds automatically, and the post appears at `https://trinhhgiang.github.io/blog/<slug>/` within about a minute. Progress is visible in the repository's **Actions** tab ("pages build and deployment").

**Updating a published post:** edit the file in `_posts/` and set `updated:` (and optionally `last_modified_at:`). Do not rename the file, because that changes the URL.

**Unpublishing:** move the file back to `_drafts/`.

## 9. Drafts vs published

| Location | `draft` | Built on GitHub Pages | Listed |
|---|---|---|---|
| `_drafts/` | `true` | never | only in local `--drafts` previews |
| `_posts/` | `false` / absent | yes | yes |
| `_posts/` | `true` | yes (page exists!) | hidden from listings in production. **The validator fails on this.** |

The location decides whether a post is published. The `draft` flag is a second safety net.

**Future dates:** `_config.yml` has `future: true` (needed for talks), so a post dated in the future is published immediately. Use the real publish date.

## 10. Hand-off from the writing workflow

The Claude Code Skills workflow should write one Markdown file to `_drafts/<slug>.md`, following `templates/blog-post.md`, and put its images in `images/blog/<slug>/`. Publishing is then steps 1–4 of section 8. Nothing in the website needs to change.

## 11. Adding a category

1. Add `{name, slug, description}` to `categories` in `_data/blog.yml`.
2. Copy any file in `_pages/blog/category/`, then change its `title`, `description`, `blog_category` and `permalink`.
3. Update the category list in `templates/blog-post.md`.

Keep the taxonomy small. Tags are the place for finer topics.
