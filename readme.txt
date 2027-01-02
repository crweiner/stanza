=== Stanza ===
Contributors: crweiner
Requires at least: 7.2
Tested up to: 7.2
Requires PHP: 8.4
Stable tag: 2.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A minimal, type-forward block theme for single-author publishing and personal essays.

== Description ==

Stanza is a minimal WordPress block theme for personal publishing. Version 2.0 expresses the entire design through WordPress primitives: theme.json presets, block supports, block style variations with per-block on-demand CSS, and four build-less custom blocks.

**Design tokens (theme.json):** a light-dark() neutral palette (background, foreground, secondary/tertiary text, surface, border) plus a mode-stable brand accent and five tag accent colors (clay, mustard, sage, petrol, plum); nine fluid font sizes (meta through display); three bundled font families (Manrope variable, Libre Baskerville, JetBrains Mono); a 4–80px spacing scale; chip/button/pill radius presets; card and lift shadows; and a hero scrim gradient.

**Color modes:** the palette is built on CSS light-dark(), so the site follows the visitor's OS scheme with zero JavaScript. The header toggle stores a per-visitor override; the Dark and Light style variations force a scheme site-wide. Serif and Mono variations switch the type mood.

**Templates:** front-page/home (background hero + classic feed), index, single (12-column article grid with sticky author meta), page, archive, tag (parallax feed), author, search, 404, plus custom templates: Projects Index, Project Detail, Style Guide, and three alternate home layouts (Profile + Parallax, Side Hero + Typographic, Background Hero + Typographic).

**Patterns (`stanza/*`):** hero-typographic, hero-side, hero-background, feed-classic, feed-typographic, feed-parallax, subscribe-cta, project-index, project-detail-content, project-posts.

**Block styles:** Classic card and Project card (Group), Kicker (Paragraph), Pill (Search). Outline and Secondary button styles ship as theme.json variations.

**Custom blocks:** Color mode toggle, Subscribe form (pluggable provider slot), Parallax card (reduced-motion aware), Nav drawer (accessible mobile navigation). All build-less — block.json + render.php + Interactivity API view modules.

**Hooks and filters:**
* `stanza_subscribe_form_html` — return provider markup to replace the subscribe form internals.
* `stanza_mailpoet_form_id` — return a MailPoet form id to render in the subscribe slot.
* `stanza_category_accents` — change the starter colors for category labels (category slug => palette slug).
* Category links receive `stanza-category-{slug}` classes for custom CSS.
* Query Loop blocks honor a `stanzaCategorySlug` query attribute (used by the project-posts pattern).
* Multipage posts get `stanza-page-links` pagination markup via `wp_link_pages_args`.

== Frequently Asked Questions ==

= How do I use the alternate home page layouts? =

Create or edit a page, then choose one of Stanza's included home templates from the page template settings.

= How do I use the project templates? =

Use the Projects Index template for the main Projects page. Use the Project Detail template for individual project pages, and insert the Project detail content pattern into the page content for editable descriptions and external links.

Related posts on Project Detail pages are filtered to the `projects` category slug.

= How should I connect the subscription forms? =

Hook a newsletter provider: return markup from the `stanza_subscribe_form_html` filter, or install MailPoet and return a form id from `stanza_mailpoet_form_id`. Without a provider the form renders disabled and says so — it never pretends to subscribe anyone.

= How do I change a project card's accent color? =

Select the Project card Group block and set its top Border color to any palette color — the accent bar is a regular border, no helper classes needed.

= How do I post notes or books? =

For notes, add posts to a category with the slug `notes`. Titles are optional. For books, create a category with the slug `reading` and the subcategories `reading-now`, `up-next` and `finished`, then add a post to one of them and fill in Book details in the post editor. Appearance > Stanza can keep either off the homepage and out of Jetpack newsletters.

= How do I change a category's color? =

Go to Appearance > Stanza. Pick a palette color or a custom color for any category, or reset it to its starter color. The label's text color is chosen for you so it stays readable.

= How do I add my own named color? =

In the Site Editor, go to Styles > Colors > Edit palette, add a color under Custom, name it, and save. It then appears in every list on Appearance > Stanza, as long as it is fully opaque. Your colors are kept when the theme is updated.

= Does Stanza provide syntax highlighting for code blocks? =

No. Stanza styles the core Code block, but syntax highlighting, copy buttons, and Gist or GitHub embed behavior should be provided by a code-focused plugin.

== Privacy ==

Stanza does not include tracking or analytics. The color mode toggle stores a local browser preference in localStorage under the key `stanza-color-mode`; this value is not sent to the site owner or any third party by the theme.

== Changelog ==

= 2.2.0 =
* Notes: posts in a category with the slug `notes` get a compact layout and do not need a title. The category page shows whole notes, grouped by day.
* Reading: a category with the slug `reading` becomes a page of books, by status: `reading-now`, `up-next` and `finished`. The post editor has a Book details panel for format and link.
* Appearance > Stanza can keep Notes and Reading off the homepage and out of the main feed, and out of Jetpack newsletters. All four switches are off by default.
* Existing sites with a category called `notes` or `reading` will see its page change, and posts in `notes` use the new layout.
* The header fits the narrowest phones, and long site titles break instead of pushing the menu off the screen.

= 2.1.4 =
* The footer's copyright year updates itself. If you have customized the footer, type `[stanza_year]` where the year should go.

= 2.1.3 =
* New 404 page: a short explanation, search, and your three newest posts. If you have customized the 404 template, your version stays until you reset it.
* Secondary buttons are grey, as intended, instead of looking the same as primary ones. The style can now also be picked in the editor.

= 2.1.2 =
* Inline code now looks the same everywhere: in bulleted and numbered lists in the editor, and in headings, captions, table headers, quote credits, details, verse, comments, and bold or linked text. Before, only code directly inside a paragraph, list item or table cell was styled, and the editor's lists and tables missed it.
* Inline code in buttons, kickers and colored text takes the color of the text around it, so it stays readable in dark mode.
* Keyboard keys, sample output and preformatted text use the theme's code font.
* Quote credits use the small, quiet style the theme intended, matching pullquotes.
* Tables use thin hairline borders instead of heavy text-colored ones. Tables with their own border settings keep them.
* Striped tables and the Calendar block are readable in dark mode.
* Giving a block a custom border color no longer turns its text pale grey.

= 2.1.1 =
* Blocks that plugins add after the post content, such as the Jetpack Like button, now sit below the text on single posts instead of in the empty column beside it. If you have customized the Single Posts template in the Site Editor, reset it or make the same change there.
* The Jetpack Like button no longer has a white box behind it in dark mode.

= 2.1.0 =
* New Appearance > Stanza page: choose a color for each category label, preview it on light and dark, and reset to the starter colors. Choices are kept when the theme is updated.
* Category labels are now filled pills instead of outlines. Each category has one color in both light and dark mode, with white or dark text chosen so it is always readable. Existing sites will see their labels change.
* Categories without their own color are now solid orange.
* Child categories no longer take their parent's color, and colors now work with a custom category URL base or plain permalinks.
* New `stanza_category_accents` filter for changing the starter colors. Colors set with `--stanza-category-accent` in Additional CSS still work, and override the settings page.
* Now requires WordPress 7.2 and PHP 8.4. Sites on older versions will not be offered this update.

= 2.0.6 =
* Focus outlines on links, buttons, search, comments, the colour-mode toggle and the menu now meet 3:1 contrast in light mode; they stay bright orange on photos and in the open menu.
* Project labels use the readable accent-text colour.
* Opening the mobile menu reliably moves focus to its Close button: the menu becomes visible on its first frame instead of partway through the fade.
* Menus are named Primary, Mobile and Footer for screen readers, the mobile menu no longer nests one navigation landmark inside another, and the header and footer are no longer wrapped twice.
* Post cards have one link each: the title. On classic cards it covers the whole card, so the image still opens the post.
* Single posts show an "Updated" date when a post was edited on a later day than it was published, and the previous/next links are named Posts.

= 2.0.5 =
* Fixed small lazy-loaded featured images stretching to 1500px tall in feed cards; small images now sit inside a frame that matches the other cards.

= 2.0.4 =
* Keep long search titles within narrow screens and make search hints readable in dark mode.

= 2.0.3 =
* Fixed mobile drawer focus containment, background inertness and desktop resize cleanup.
* Made shared Subscribe links reach the homepage form and improved labeled MailPoet fields and focus states.
* Improved text contrast, expansion targets, signup heading hierarchy and small legacy image framing.

= 2.0.2 =
* Fixed invisible MailPoet email and text fields in the subscribe-form block, with visible pill surfaces and readable text in light and dark modes.
* Email-and-submit forms now share a single pill; forms with more fields keep a stacked layout.
* Improved the inline CAPTCHA field and icon contrast, validation error text, success message sizing, and keyboard focus styling.

= 2.0.1 =
* The subscribe form now detects MailPoet on its own: with MailPoet active it renders the oldest enabled form, so no code is required. The stanza_mailpoet_form_id filter still pins a specific form, and stanza_subscribe_form_html still takes priority over both.
* The form's admin-only placeholder now distinguishes "no newsletter plugin installed" from "MailPoet is active but has no form yet".
* Added Git Updater headers so installed copies update from GitHub releases (GitHub Theme URI, Primary Branch, Release Asset), plus an Update URI so a same-slug theme on wordpress.org cannot hijack updates.
* The release workflow now fails when a tag does not match the Version and Stable tag headers.

= 2.0.0 =
* Complete rebuild on WordPress primitives: theme.json is the single source of truth for every color, size, font, radius, and shadow.
* light-dark() color system with zero-JS OS scheme support; Dark/Light/Serif/Mono style variations.
* Four build-less custom blocks: color mode toggle, subscribe form, parallax card, accessible nav drawer.
* Per-block on-demand stylesheets replace the monolithic stylesheet (2,544 lines of CSS reduced to ~600).
* Native block supports replace bespoke layout CSS (grid article layout, cover hero, aspect-ratio images, sticky meta).

= 1.0.0 =
* Initial release.

== Resources ==

Stanza is licensed under the GNU General Public License v2.0 or later.

Solo by Ghost Foundation is acknowledged as MIT-licensed design inspiration only. Stanza is an independent WordPress block theme and is not a port, copy, fork, or derivative of Solo.
Source: https://github.com/TryGhost/Solo
License: MIT
Copyright: Copyright (c) 2013-2026 Ghost Foundation

Manrope font
Source: https://github.com/sharanda/manrope
License: SIL Open Font License 1.1
Copyright: Copyright (c) 2018-2024, Mikhail Sharanda and The Manrope Project Authors

Libre Baskerville font
Source: https://github.com/impallari/Libre-Baskerville
License: SIL Open Font License 1.1
Copyright: Copyright (c) 2012, Pablo Impallari

JetBrains Mono font
Source: https://github.com/JetBrains/JetBrainsMono
License: SIL Open Font License 1.1
Copyright: Copyright (c) 2020, JetBrains s.r.o.

SVG icons
Source: Stanza design system
License: GPLv2 or later
Copyright: Copyright (c) 2026 Chandler Weiner

Hero image
Source: https://wordpress.org/photos/photo/27768b496c/
License: CC0 1.0 Universal
Attribution: CC0 licensed photo by Abdullah Mamun from the WordPress Photo Directory.
