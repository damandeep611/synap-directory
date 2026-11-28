# Mockup source files (reference only)

These are the source files of the approved mockups. The rendered images are in `public/mockups/*.png`.

- They are **not** runnable app code and must **not** be imported into the app.
- They use a custom template format (`<x-dc>`, `<sc-for>`, `<sc-if>`, `{{holes}}`). Ignore the template syntax.
- Use them to read **exact values**: colours, font sizes, paddings, gaps, border radii, heights, borders, shadows and transition timings. Every value is written inline in `style="..."` or computed in the `<script>` block at the bottom.
- Sample data in them (bookmark names, counts) is fake. Real data comes from the database.

| File | Screen | Image |
|---|---|---|
| `Sidebar.dc.html` | Shared sidebar (admin and visitor modes) | visible in every image |
| `Main.dc.html` | Home with AI search | `public/mockups/home.png` |
| `Library.dc.html` | Category page (prop `admin` switches visitor/admin) | `library-visitor.png`, `library-admin.png` |
| `AdminView.dc.html` | Wrapper that renders Library with `admin=true` | `library-admin.png` |
| `Detail.dc.html` | Bookmark detail modal | `bookmark-detail.png` |
| `QuickAdd.dc.html` | Quick-add dialog | `quick-add.png` |
| `Prompts.dc.html` | Prompts page with fill-in drawer | `prompts.png` |
| `Manage.dc.html` | Manage bookmarks table + bulk bar | `manage.png` |
| `Taxonomy.dc.html` | Categories / kinds / tags admin | `taxonomy.png` |
| `Palette.dc.html` | ⌘K command palette | `command-palette.png` |
| `Login.dc.html` | Sign-in page | `login.png` |
