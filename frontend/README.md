# GitHub Pages entry

This frontend bundles `public/published/collection.json` and serves local photographs. Shared gallery components live in `app/components/`; `config/backend.json` supplies the editor link and publishing API origin so the gallery can use another compatible backend later.

The public homepage is the photographic slideshow in `cover.html`, `cover.js`, `cover-slideshow.js`, and `cover.css`.
`main.tsx` selects the cover or the dynamically loaded `gallery.tsx` entry, so the
homepage does not load React, Three.js, the photo catalog, or room textures.
Choose and order the homepage slideshow in the published Studio collection **Cover Favorites**. The build uses its photo order and shows the portrait in `public/cover/` if the published collection is empty. Until the collection is published, the cover uses the starter picks in `config/cover-favorites.json`. Their `focusX` values preserve their phone crops. New picks use a centered crop. The contact email is explicitly published as
part of the cover, independently of the private Studio settings export.

`#collections` opens the shared black menu. Existing `?view=collection` and
`?view=about` URLs resolve to this cover; album and region URLs are preserved.
`?view=studio` opens the optional workshop. Its monitor zoom is reversible and
never activates the collection links projected on the screen.

Build with `npm run build:pages`. Run `node --test tests/public-entry.test.mjs`
for entry routing. The Pages workflow publishes the generated output and updates
`docs/`; authored changes do not need a separately committed local build.
