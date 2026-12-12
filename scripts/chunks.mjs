// Which scripts the production build keeps out of the file that starts the app (nc-red.js) and loads the first time a
// screen needs them (site/lazy-chunks.js; scripts/build.mjs writes nc-<name>.js and the list the page reads).
//
// A script may only go here when nothing outside its chunk uses what it defines while the app starts or while another
// screen is open: not at load time, not through window.X?.y() in another screen's code, not through a name kept in a
// string (CombatDock reaches the combat calculators that way), and not to validate saved or imported data (NetTools and
// GMTools do that, so they stay in the core file). tests/lazy-chunks.test.cjs checks the parts of this that can be
// checked from the source; everything else was read by hand and is recorded next to each entry.
//
//   files  scripts of site/index.html, in any order (the build keeps index.html's order)
//   probe  a global the files define; the page knows the chunk has run when it exists
//   views  the screens (state.view) that need the chunk; it is loaded before any of them is drawn
//
// The stylesheets of these scripts stay in nc-red.css: moving them would change the order of the cascade.
export const CHUNKS = {
  // The PDF reader of the rules book. Only app.js reaches it: the screen itself (view 'book'), its bookmark and search
  // handlers (both return at once outside that screen) and the «open page» action, which waits for the chunk.
  book: { probe: 'Book', views: ['book'], files: ['book.js', 'book-search.js', 'book-toc.js', 'book-bookmarks.js', 'book-memory.js'] },
  // The «Complete Package» character builder. Its entry point is the choice screen, so both screens load it.
  builder: { probe: 'Builder', views: ['builder', 'builder-choice'], files: ['builder.js'] },
  // The cart of the shop. catalog.js and app.js use it only on the catalog screen and fall back to «no cart» without it.
  shop: { probe: 'ShopCart', views: ['catalog'], files: ['shop-cart.js'] },
  // Not here, on purpose: campaigns (campaign-io.js). Home.nextTurn() opens that screen and presses a button on it in the
  // same breath, which only works when the screen is drawn at once.
  // The repair bench (view 'repair') and the cyber-surgery planner (a card of view 'medical'). Both are reached only from
  // app.js, behind the screen test of their click handlers; the rest of those two screens (crafting, projects, medicine)
  // stays in the core file because the sheet and the calendar use it.
  workshop: { probe: 'RepairTools', views: ['repair', 'medical'], files: ['repair-tools.js', 'cyber-surgery.js'] },
  // The tracker UI and the calculators it reaches by name. The sheet waits for the real screen with afterView().
  // vehicle-tools.js is also used by garage.js, and martial-arts.js validates imports: both stay in the core.
  'combat-calc': {
    probe: 'CombatDock', views: ['combat'],
    files: ['autofire-tools.js', 'area-tools.js', 'grapple-tools.js', 'hazard-tools.js',
      'weapon-reference.js', 'cyberweapons.js', 'combat-dock.js'],
  },
  // Only the NET desk edits and generates architectures. The live projection into a room starts on that same desk.
  // The validator (net-tools.js) and the runner's sheet and room modules stay available before opening the desk.
  net: { probe: 'NetEditor', views: ['net'], files: ['net-generator.js', 'net-editor.js', 'net-link.js'] },
  // The hub listens for deep links even outside this screen. Its optional tools are drawn only on the GM screen.
  // Campaigns wait for that render before jumping to a specific tool.
  // Keep the two table scripts in core: GMExtras.loadPrep() checks every saved result while the app starts.
  gm: {
    probe: 'NightMarket', views: ['gm'],
    files: ['night-market.js', 'night-city.js', 'clock-file.js', 'npc-filter.js'],
  },
};
