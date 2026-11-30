# v76 implementation scope

This release fixes the actual monitor placement beside `SELECT ANY DESIGN → GENERATE OUTPUT PACK`.

### Exact placement
- Parent: `#tvxPdfDesignCatalog .tvx-pdf-cat-layout`
- Left column: `.tvx-pdf-cat-selector`
- Right column: `#tvxDesignOutputDock.tvx-dock-visible`
- Preview children: 03A `.eng-visual-card` and 03B `.eng-plan-card` inside `#tvxDesignViewerDockSlot`
- Preserved elsewhere: 03C `#tvxRebarMonitor`

### Layout behavior
- Desktop: two-column grid; monitor 320–390 px.
- Preview: 03A and 03B vertical cards with controlled viewport heights and dock scrolling.
- Narrow containers/mobile: single-column flow with monitor below the selector.
- No fixed overlay positioning.

### Initialization strategy
A static script at the end of `index.html` mounts the source cards during HTML parsing. The later workbench script verifies the mount idempotently and triggers reflow. Both can run without duplicating nodes.

### Cache coherence
CSS/JS query strings, service worker cache, and PWA refresh checker all target v76.
