// Header search: which result types exist and in what order they are shown
// Category / SubCategory => PetMall backend search API se aate hain
export const TYPE_ORDER = ['Restaurant', 'Restaurant Item', 'Store', 'Product', 'Category', 'SubCategory'];

/** All items matching the query, best first ("starts with" before "contains"), grouped by type. */
export const filterSearchItems = (items, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const rank = (it) => (it.title.toLowerCase().startsWith(q) ? 0 : 1);
  const matched = items.filter((it) => it.haystack.includes(q)).sort((a, b) => rank(a) - rank(b));
  return TYPE_ORDER.flatMap((t) => matched.filter((it) => it.type === t));
};
