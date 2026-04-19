const rawApiUrl = process.env.EXPO_PUBLIC_API_URL ?? '';

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');