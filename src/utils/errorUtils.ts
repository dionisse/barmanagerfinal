/** Safely extracts a readable message from unknown values thrown by browser APIs. */
export const getErrorMessage = (error: unknown, fallback = 'Erreur inconnue'): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') return error.message;
  return fallback;
};

export const getErrorName = (error: unknown): string =>
  error instanceof Error ? error.name : '';
