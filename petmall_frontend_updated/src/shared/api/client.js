// Shared HTTP client + storage helper (used by user and restaurant APIs).
import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_BASE_URL;
export const IMAGE_BASE_URL = import.meta.env.VITE_IMAGE_BASE_URL;
export const VIDEO_BASE_URL = import.meta.env.VITE_VIDEO_BASE_URL;

/** localStorage value, JSON-parsed when possible ('' / 'undefined' / 'null' -> fallback). */
export const getStored = (key, fallback = null) => {
  const raw = localStorage.getItem(key);
  if (raw === null || raw === '' || raw === 'undefined' || raw === 'null') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  timeout: 30000,
});
