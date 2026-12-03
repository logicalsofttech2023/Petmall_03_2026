/** Scroll a horizontal slider by `amount` px. */
export const scrollByAmount = (ref, direction, amount = 300) => {
  ref.current?.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
};

/** Fluid section heading size. */
export const sectionTitleStyle = { fontSize: 'clamp(1.35rem, 1rem + 1.4vw, 1.75rem)' };
