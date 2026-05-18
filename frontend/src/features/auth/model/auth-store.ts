/**
 * Zustand-хранилище JWT после логина/регистрации.
 *
 * Токен дублируется в ``sessionStorage`` под ключом ``wms-token`` — его читает {@link configureApiAuth}
 * в ``shared/api/client.ts``, чтобы все ``fetch`` несли ``Authorization: Bearer``.
 *
 * ``PREVIOUS_TOKEN_STORAGE_KEY`` («token»): одноразовая **миграция** со старого ключа раннего прототипа;
 * не удалять без осознанного отказа от обратной совместимости для уже открытых вкладок.
 */
import { create } from "zustand";

const STORAGE_KEY = "wms-token";
/** Старый ключ localStorage/sessionStorage из раннего клиента; при наличии переносим в ``STORAGE_KEY``. */
const PREVIOUS_TOKEN_STORAGE_KEY = "token";

function readToken(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const legacy = sessionStorage.getItem(PREVIOUS_TOKEN_STORAGE_KEY);
  if (legacy) {
    sessionStorage.setItem(STORAGE_KEY, legacy);
    sessionStorage.removeItem(PREVIOUS_TOKEN_STORAGE_KEY);
  }
  return sessionStorage.getItem(STORAGE_KEY);
}

type AuthState = {
  token: string | null;
  setToken: (token: string | null) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  token: readToken(),
  setToken: (token) => {
    if (typeof sessionStorage !== "undefined") {
      if (token) sessionStorage.setItem(STORAGE_KEY, token);
      else sessionStorage.removeItem(STORAGE_KEY);
    }
    set({ token });
  },
  clear: () => {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(PREVIOUS_TOKEN_STORAGE_KEY);
    }
    set({ token: null });
  },
}));
