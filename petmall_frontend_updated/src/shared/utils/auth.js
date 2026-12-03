// Logged-in user helpers — single source of truth for "who is the user".

export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
};

const clean = (v) => {
  const s = v === null || v === undefined ? '' : String(v).replace(/^"|"$/g, '').trim();
  return s && s !== 'undefined' && s !== 'null' ? s : '';
};

/**
 * User id as a string ('' if logged out).
 * Login (without OTP) stores only `user`, OTP verify also stores `user_id`,
 * so check the explicit keys first and fall back to the user object.
 */
export const getUserId = () => {
  const direct =
    clean(localStorage.getItem('user_id')) ||
    clean(localStorage.getItem('userId')) ||
    clean(localStorage.getItem('userid'));
  if (direct) return direct;
  const u = getUser();
  return clean(u?.id ?? u?._id ?? u?.user_id);
};

export const isLoggedIn = () => getUserId() !== '';
