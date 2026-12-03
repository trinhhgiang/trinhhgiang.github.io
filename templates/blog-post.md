---
# Copy this file to _drafts/<slug>.md to start a post (see BLOG_GUIDE.md).
# Lines starting with # are YAML comments and can stay or go.
title: "Clear, specific title (≤ 70 characters)"
description: "One or two sentences, 120–160 characters, saying what the reader will learn. Used on cards, in search and in SEO."
date: 2026-01-31            # publish date (YYYY-MM-DD); for _posts/ the filename date must match
# updated: 2026-02-15       # set when you make a meaningful revision
category: "AI Engineering"  # exactly one of: AI Agents | LLMs & Generative AI | NLP & Speech AI |
                            #   AI Engineering | System Architecture | Research & Experiments
tags:                       # 2–5 tags; reuse existing tags (see /blog/tags/) before inventing new ones
  - LLM
  - Evaluation
featured: false             # true = candidate for the featured slot on /blog/ (newest featured wins)
draft: true                 # set to false when moving the file to _posts/
cover: cover.png            # optional; file in images/blog/<slug>/ (PNG/JPG/WebP/SVG, ~1600×900, < 400 KB)
cover_alt: "What the cover image shows, for screen readers"
# author: "Giang"           # optional; defaults to the site author
---

Open with the problem in two or three sentences: who runs into it, and what this article gives them. No long preamble.

## First section heading

Use `##` for sections and `###` / `####` for subsections. They build the table of contents automatically — keep them short.

Paragraph text with `inline code`, **bold** for key terms, and [links](https://example.com).

```python
# Fenced code blocks need a language for highlighting and the language label.
def example() -> str:
    return "hello"
```

![Alt text describing the image](/images/blog/<slug>/figure.png "Optional caption shown under the image")

| Column | Column |
|---|---|
| Cell | Cell |

```mermaid
flowchart LR
  A[Input] --> B[Process] --> C[Output]
```

Inline math $$E = mc^2$$ (double dollars inside a sentence) and display math (double dollars on their own lines):

$$
\text{score} = \frac{\text{correct}}{\text{total}}
$$

> [!NOTE]
> Callouts: NOTE, TIP, IMPORTANT, WARNING, CAUTION. Use sparingly — at most one or two per section.

## Conclusion

What the reader should remember, and where to go next.

## References

1. Author, *Title*, Publisher/Venue, Year. URL
