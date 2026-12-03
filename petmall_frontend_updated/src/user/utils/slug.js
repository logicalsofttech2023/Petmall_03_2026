// "Home Cleaning & Repair" -> "home-cleaning-and-repair"
export const toSlug = (str = '') =>
  String(str)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');   