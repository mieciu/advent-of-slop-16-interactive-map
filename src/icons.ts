const paths: Record<string, string> = {
  train:
    '<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 5v6M7 21l2-3m8 3-2-3M8 14h1m6 0h1"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m7 13 3-5 4-1 2 5 4 2m-7-6-2 7 4 3 2 4m-6-8-2 5-4 3"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M7 19l1-4-4-1m13-9-1 4 4 1"/>',
  atlas: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  city: '<path d="M3 21V8h7v13m0-16 8-2v18M1 21h21M6 11v1m0 3v1m7-8v1m2-2v1m-2 4v1m2-2v1m-2 4v1m2-2v1"/>',
  block: '<path d="M4 21V7l8-4 8 4v14H4Zm0-14 8 4 8-4M12 11v10M7 11v2m0 2v2m9-6v2m0 2v2"/>',
  tree: '<path d="m9 2-5 7h3l-5 7h14l-5-7h3L9 2Zm0 14v5m7-17 4 6h-2l4 6h-4m-1 0v5"/>',
  water:
    '<path d="M2 10q2.5 3 5 0 2.5 3 5 0 2.5 3 5 0 2.5 3 5 0M2 15q2.5 3 5 0 2.5 3 5 0 2.5 3 5 0 2.5 3 5 0M5 6l3-3 3 3"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 13l9 5 9-5"/>',
  arrow: '<path d="m8 16 8-8M8 8h8v8"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon: '<path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-32 12 12)"/><circle cx="12" cy="12" r="2"/>',
  grid: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v4"/>',
  cross: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
}
export const icon = (id: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[id] ?? ''}</svg>`
