// Each network icon is its own small file, fetched from this site only when shown
const iconFiles = import.meta.glob<string>(
  '/node_modules/@web3icons/core/dist/svgs/networks/branded/*.svg.js',
  { import: 'default' },
)
const iconLoaders = new Map(
  Object.entries(iconFiles).map(([path, load]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.svg.js'.length),
    load,
  ]),
)

/** Icon file names found in the package, for tests */
export const iconFileNames = () => [...iconLoaders.keys()]

// Loaded icons as data URLs, shared by every menu and button
const cache = new Map<string, Promise<string>>()
export const loadIcon = (name: string) => {
  const load = iconLoaders.get(name)
  if (!load) return undefined
  if (!cache.has(name)) {
    // As an <img>, so the SVG can't run anything
    cache.set(
      name,
      load().then((svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
    )
  }
  return cache.get(name)
}
