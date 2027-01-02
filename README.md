# Stanza

Stanza is a minimal, type-forward WordPress block theme for personal publishing.

![Stanza front page](docs/screenshots/front-page-desktop.jpg)

## Installable ZIP

The repository root is the theme root. To build an installable ZIP from a clone:

```bash
git archive --format=zip --prefix=stanza/ HEAD -o stanza.zip
```

Upload `stanza.zip` in WordPress at **Appearance > Themes > Add New > Upload Theme**.

## Theme Structure

- `theme.json` is the single source of truth: every color, font size, font family, spacing step, radius, and shadow exists exactly once, as a preset. The neutral palette is built on CSS `light-dark()` pairs, so dark mode needs no JavaScript.
- `templates/` contains block templates for home, posts, pages, archives, search, author, tag, 404, projects, and the style guide.
- `parts/` contains reusable header, overlay header, and footer template parts.
- `patterns/` contains hero, feed, subscribe CTA, and project block patterns.
- `styles/` contains dark, light, serif, and mono style variations.
- `blocks/` contains four build-less custom blocks (block.json + render.php + Interactivity API view modules): color mode toggle, subscribe form, parallax card, and an accessible mobile nav drawer.
- `assets/css/blocks/` contains one stylesheet per core block type, loaded on demand with `wp_enqueue_block_style()` — there is no monolithic stylesheet.
- `assets/` contains local fonts, icons, and imagery.

See `CSS-REPORT.md` for every hand-written CSS rule and why it exists, and `DRIFT-LOG.md` for the intentional differences from v1.

## Home Template Variants

The default `Front Page` template keeps the background hero and classic feed. Additional page templates are included for alternate pattern combinations:

- `Home: Profile + Parallax Feed`
- `Home: Side Hero + Typographic Feed`
- `Home: Background Hero + Typographic Feed`

Create or edit a page, choose one of these templates in the page settings, and publish it to preview or use that composition.

### Profile + Parallax Feed

![Profile hero and parallax feed in dark mode](docs/screenshots/home-profile-parallax-desktop-dark.jpg)

![Profile hero and parallax feed in light mode](docs/screenshots/home-profile-parallax-desktop-light.jpg)

### Side Hero + Typographic Feed

![Side hero and typographic feed in dark mode](docs/screenshots/home-side-typographic-desktop-dark.jpg)

![Side hero and typographic feed in light mode](docs/screenshots/home-side-typographic-desktop-light.jpg)

![Side hero and typographic feed on mobile in light mode](docs/screenshots/home-side-typographic-mobile-light.jpg)

### Background Hero + Typographic Feed

![Background hero and typographic feed in dark mode](docs/screenshots/home-background-typographic-desktop-dark.jpg)

![Background hero and typographic feed in light mode](docs/screenshots/home-background-typographic-desktop-light.jpg)

## Project Templates

Stanza includes a `Projects Index` page template and a `Project Detail` page template.

Use `Projects Index` for the main Projects page. It includes the `Project index` pattern: square-cornered project cards with an orange eyebrow, an H3 title, body copy, and a link to the project sub-page.

Use `Project Detail` for individual project pages. The template renders the page title, the page content, and a related-posts section filtered to the `projects` category slug. For the editable project description and external links, insert the `Project detail content` pattern into the page content and update the links for that project.

![Projects index page](docs/screenshots/projects-desktop.jpg)

![Project detail page](docs/screenshots/project-detail-desktop.jpg)

### Project Card Accents

Project cards are Group blocks using the **Project card** block style. The accent bar is the block's own top border: select the card, open **Border**, and pick any palette color (Brand accent, Clay, Mustard, Sage, Petrol, Plum). No helper classes are needed — the v1 `st-project-card is-*` class map was removed in 2.0.

Suggested meanings:

- Brand accent: Featured, primary, or newest project.
- Clay: Members, subscriptions, or commercial work.
- Mustard: Reading, references, books, or source material.
- Sage: Projects and evergreen content.
- Petrol: Photography, media, travel, or visual archives.
- Plum: Notes, personal logs, or process writing.

## Notes and Reading

Both are ordinary posts, so they stay on the site if you change themes.

**Notes:** posts in the category with the slug `notes` use the `Note` template, and the category page shows them whole in a stream. A note does not need a title: its first words are used in WP Admin and the browser tab.

**Reading:** books are posts in a subcategory of the category with the slug `reading`. Create the subcategories `reading-now`, `up-next` and `finished`; the category page has a section for each. A book's title, cover, blurb and author are the post's title, featured image, content and tag. Set its format and link in the **Book details** panel in the post editor. They are saved as the custom fields `stanza_book_format` and `stanza_book_url`.

**Appearance > Stanza** has two switches for each: keep the posts off the homepage and out of the main feed, and do not email them to Jetpack subscribers. Both are off by default.

## Category Accents

Category labels are filled pills. Each category has one color, which is the same in light and dark mode, and the text color is chosen automatically so it is always readable (at least 4.5:1).

Choose colors in **Appearance > Stanza**. Pick a palette color or a custom one for any category, or reset it to its starter color. Colors are saved on the category, so they survive a rename. Palette colors that change between light and dark mode are not offered.

To add a named color to the lists, open **Site Editor > Styles > Colors > Edit palette**, add it under **Custom**, and save. It must be fully opaque. The settings page links there. Saved colors and custom palette colors live in the database, so updating the theme does not change them.

Without a saved color, `members`, `reading`, `projects`, `photography`, and `notes` use their starter colors (as do Reading's three status subcategories, which match it), and every other category uses the brand accent. A child theme or plugin can change the starters:

```php
add_filter( 'stanza_category_accents', function ( $accents ) {
	$accents['travel'] = 'tag-petrol'; // Category slug => palette slug.
	return $accents;
} );
```

The theme also adds a `stanza-category-{slug}` class to category links, so you can set a color with CSS in **Site Editor > Styles > Additional CSS**. CSS like this overrides the color chosen in **Appearance > Stanza**:

```css
.taxonomy-category .stanza-category-new-slug {
	--stanza-category-accent: var(--wp--preset--color--tag-sage);
}
```

A child theme should be packaged and installed as its own theme with its own theme folder and `style.css` header. Do not bundle a child theme inside the Stanza parent theme ZIP and expect WordPress to install both themes automatically.

## Newsletter and Subscription Forms

The hero and CTA patterns use the `stanza/subscribe-form` block — a pill email capture with a pluggable provider slot. A newsletter or membership plugin owns the actual signup, list sync, double opt-in, and consent behavior; without a provider the form renders disabled and says so. It never pretends to subscribe anyone.

Provider slot priority:

1. **`stanza_subscribe_form_html` filter** — return any provider's form markup (Jetpack Forms, Mailchimp embed, a membership modal trigger) and the block wraps it in the pill styling:

   ```php
   add_filter( 'stanza_subscribe_form_html', fn () => $my_form_markup );
   ```

2. **MailPoet** — detected automatically. With MailPoet active, the block renders your oldest enabled MailPoet form, normalized to the pill look; installing MailPoet and publishing a form is all that is required, with no code. An email + submit form (MailPoet's default) becomes the same single pill as the native form; a form with more fields stacks one pill per text field, and MailPoet's inline CAPTCHA step is styled to match.

   To pin a specific form instead of the auto-detected one, return its id from the `stanza_mailpoet_form_id` filter:

   ```php
   add_filter( 'stanza_mailpoet_form_id', fn () => 3 );
   ```

   The detected id is cached in the `stanza_mailpoet_form_id` transient for an hour and flushed whenever a plugin is activated or deactivated. If MailPoet is active but has no enabled form, administrators see a notice in the form's place pointing at **MailPoet → Forms**; visitors see the neutral "not set up yet" message.

3. **Native form action** — set the block's "Form action URL" attribute to a real endpoint (e.g. a list provider's POST URL).

## Code Blocks

Stanza styles the core WordPress Code block for readable monospace text, horizontal scrolling, and a small orange accent rule. The theme intentionally does not provide syntax parsing, copy-to-clipboard controls, or Gist/GitHub embed behavior.

Use a code-focused plugin for those features so highlighted code, copy buttons, and external code embeds remain available if the site changes themes. A good plugin should render accessible controls, support common language classes such as `language-php` or `language-js`, and leave normal GitHub or Gist URLs as clean links or embeds in post content.

## Privacy

Stanza does not include tracking or analytics. The color mode toggle stores a local browser preference in `localStorage` under the key `stanza-color-mode`; this value is not sent to the site owner or any third party by the theme.

## Local Development

This theme was tested against WordPress Studio and WordPress 7.0. Use Studio WP-CLI from the site root:

```bash
studio wp theme activate stanza
```

## Updates via Git Updater

Stanza ships the headers [Git Updater](https://github.com/afragen/git-updater) needs, so an installed copy can update itself straight from this repository:

```
Update URI: https://github.com/crweiner/stanza
GitHub Theme URI: https://github.com/crweiner/stanza
Primary Branch: main
Release Asset: true
```

Install Git Updater, and Stanza appears under **Settings → Git Updater → Themes**. No extra configuration is needed for a public repository.

**Updates are driven by releases, not by commits.** Git Updater compares the installed version against the `Version:` header in `style.css` on `main`. Pushing a commit to `main` without touching that header offers no update. `Release Asset: true` means the update downloads the `stanza.zip` built and attached by `.github/workflows/release-theme-zip.yml`, which is the packaged theme — not a source archive containing `README.md`, `docs/`, or `.github/`.

To cut a release:

1. Bump `Version:` in `style.css` (and `Stable tag:` in `readme.txt`) on `main`.
2. Tag that commit `vX.Y.Z` and publish a GitHub Release for the tag.
3. The workflow builds `stanza.zip`, verifies its contents, and attaches it to the release.

The workflow fails the build if the tag and the `Version:` header disagree, so a release can never advertise a version the theme does not report.

## Licensing

Stanza is licensed under the GNU General Public License v2.0 or later (`GPL-2.0-or-later`), matching the recommended license for WordPress themes.

Solo by Ghost Foundation is acknowledged in `THIRD-PARTY-NOTICES.md` as MIT-licensed design inspiration only. Stanza is independent and is not a port, copy, fork, or derivative of Solo.
