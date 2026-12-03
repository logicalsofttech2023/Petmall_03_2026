// PetMall backend (Node/Express/MySQL) ka HTTP client.
// Baaki purani bhyyve APIs apne purane client (shared/api/client.js) se hi chalti rehti hain.
import axios from 'axios';

export const PETMALL_API_URL = (import.meta.env.VITE_PETMALL_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
// Uploaded images (/uploads/xxx.jpg) backend ke root se serve hoti hain (/api ke bina)
export const PETMALL_FILE_URL = PETMALL_API_URL.replace(/\/api$/, '');

/** Backend ka relative image path -> full URL */
export const petmallImage = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${PETMALL_FILE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

// ---------- token storage ----------
const ACCESS_KEY = 'pm_access_token';
const REFRESH_KEY = 'pm_refresh_token';

export const getAccessToken = () => localStorage.getItem(ACCESS_KEY);
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

/**
 * Login ke baad session save karta hai.
 * `user` key purane pages ke format me bhi rakhi hai (id, fname, lname, name, phone...) taaki
 * Header / ProtectedRoute / getUserId() pehle jaise kaam karein.
 */
export const saveSession = ({ user, accessToken, refreshToken }) => {
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  if (user) {
    const legacy = {
      ...user,
      fname: user.firstName,
      lname: user.lastName,
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      mobile: user.phone,
    };
    localStorage.setItem('user', JSON.stringify(legacy));
    localStorage.setItem('user_id', String(user.id));
  }
};

export const clearSession = () => {
  [ACCESS_KEY, REFRESH_KEY, 'user', 'user_id'].forEach((k) => localStorage.removeItem(k));
};

/** Backend error se user ko dikhane layak message */
export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  const d = err?.response?.data;
  if (d?.details?.length) return d.details[0].message;
  return d?.message || (err?.code === 'ERR_NETWORK' ? 'Cannot reach server. Please try again.' : err?.message) || fallback;
};

// ---------- axios instance ----------
export const petmallClient = axios.create({
  baseURL: PETMALL_API_URL,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  timeout: 30000,
});

petmallClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Access token expire ho to refresh token se naya le kar request dobara bhejo (ek hi baar)
let refreshing = null;
petmallClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    // login/register/refresh/logout ke liye refresh mat karo; /auth/me ke liye karo
    const isAuthCall = /^\/auth\/(login|register|refresh|logout)/.test(original?.url || '');
    const code = error.response?.data?.code;

    if (error.response?.status === 401 && code === 'TOKEN_INVALID' && !original._retry && !isAuthCall) {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearSession();
        return Promise.reject(error);
      }
      original._retry = true;
      try {
        refreshing =
          refreshing ||
          axios
            .post(`${PETMALL_API_URL}/auth/refresh`, { refreshToken })
            .then((r) => {
              saveSession({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken });
              return r.data.accessToken;
            })
            .finally(() => {
              refreshing = null;
            });
        const newToken = await refreshing;
        original.headers.Authorization = `Bearer ${newToken}`;
        return petmallClient(original);
      } catch (e) {
        clearSession();
        return Promise.reject(e);
      }
    }
    return Promise.reject(error);
  },
);





// // PetMall backend (Node/Express/MySQL) ka HTTP client.
// // Baaki purani bhyyve APIs apne purane client (shared/api/client.js) se hi chalti rehti hain.
// import axios from 'axios';

// export const PETMALL_API_URL = (import.meta.env.VITE_PETMALL_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
// // Uploaded images (/uploads/xxx.jpg) backend ke root se serve hoti hain (/api ke bina)
// export const PETMALL_FILE_URL = PETMALL_API_URL.replace(/\/api$/, '');

// /** Backend ka relative image path -> full URL */
// export const petmallImage = (url) => {
//   if (!url) return '';
//   if (/^https?:\/\//i.test(url)) return url;
//   return `${PETMALL_FILE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
// };

// // ---------- token storage ----------
// const ACCESS_KEY = 'pm_access_token';
// const REFRESH_KEY = 'pm_refresh_token';

// export const getAccessToken = () => localStorage.getItem(ACCESS_KEY);
// export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

// /**
//  * Login ke baad session save karta hai.
//  * `user` key purane pages ke format me bhi rakhi hai (id, fname, lname, name, phone...) taaki
//  * Header / ProtectedRoute / getUserId() pehle jaise kaam karein.
//  */
// export const saveSession = ({ user, accessToken, refreshToken }) => {
//   if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
//   if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
//   if (user) {
//     const legacy = {
//       ...user,
//       fname: user.firstName,
//       lname: user.lastName,
//       name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
//       mobile: user.phone,
//     };
//     localStorage.setItem('user', JSON.stringify(legacy));
//     localStorage.setItem('user_id', String(user.id));
//   }
// };

// export const clearSession = () => {
//   [ACCESS_KEY, REFRESH_KEY, 'user', 'user_id'].forEach((k) => localStorage.removeItem(k));
// };

// /** Backend error se user ko dikhane layak message */
// export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
//   const d = err?.response?.data;
//   if (d?.details?.length) return d.details[0].message;
//   return d?.message || (err?.code === 'ERR_NETWORK' ? 'Cannot reach server. Please try again.' : err?.message) || fallback;
// };

// // ---------- axios instance ----------
// export const petmallClient = axios.create({
//   baseURL: PETMALL_API_URL,
//   headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
//   timeout: 30000,
// });

// petmallClient.interceptors.request.use((config) => {
//   const token = getAccessToken();
//   if (token) config.headers.Authorization = `Bearer ${token}`;
//   return config;
// });

// // Access token expire ho to refresh token se naya le kar request dobara bhejo (ek hi baar)
// let refreshing = null;
// petmallClient.interceptors.response.use(
//   (res) => res,
//   async (error) => {
//     const original = error.config;
//     const isAuthCall = original?.url?.startsWith('/auth/');
//     const code = error.response?.data?.code;

//     if (error.response?.status === 401 && code === 'TOKEN_INVALID' && !original._retry && !isAuthCall) {
//       const refreshToken = getRefreshToken();
//       if (!refreshToken) {
//         clearSession();
//         return Promise.reject(error);
//       }
//       original._retry = true;
//       try {
//         refreshing =
//           refreshing ||
//           axios
//             .post(`${PETMALL_API_URL}/auth/refresh`, { refreshToken })
//             .then((r) => {
//               saveSession({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken });
//               return r.data.accessToken;
//             })
//             .finally(() => {
//               refreshing = null;
//             });
//         const newToken = await refreshing;
//         original.headers.Authorization = `Bearer ${newToken}`;
//         return petmallClient(original);
//       } catch (e) {
//         clearSession();
//         return Promise.reject(e);
//       }
//     }
//     return Promise.reject(error);
//   },
// );
