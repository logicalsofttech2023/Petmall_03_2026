// The restaurant the user is ordering from. Router state is lost on refresh,
// so the detail page saves it here and checkout reads it back.
const KEY = 'bhyyve_active_restaurant';

export const saveActiveRestaurant = (restaurant) => {
  if (!restaurant?.id) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(restaurant));
  } catch {
    // storage full / disabled: router state still works
  }
};

export const getActiveRestaurant = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};
