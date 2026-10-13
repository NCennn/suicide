import { defineStore } from "pinia";
import { api } from "../api";
import type { SafeUser } from "../types";

type State = {
  token: string | null;
  user: SafeUser | null;
  loading: boolean;
  error: string | null;
};

export const useAuthStore = defineStore("auth", {
  state: (): State => ({
    token: null,
    user: null,
    loading: false,
    error: null
  }),
  actions: {
    async login(email: string, password: string) {
      this.loading = true;
      this.error = null;
      try {
        const result = await api.login(email, password);
        this.token = result.token;
        this.user = result.user;
      } catch (error) {
        this.error = error instanceof Error ? error.message : "Login gagal";
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async loginWithGoogle(credential: string) {
      this.loading = true;
      this.error = null;
      try {
        const result = await api.googleLogin(credential);
        this.token = result.token;
        this.user = result.user;
      } catch (error) {
        this.error = error instanceof Error ? error.message : "Login Google gagal";
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async register(payload: { email: string; password: string; fullName: string; studentId?: string; parentWhatsapp: string }) {
      this.loading = true;
      this.error = null;
      try {
        const result = await api.register(payload);
        this.token = result.token;
        this.user = result.user;
      } catch (error) {
        this.error = error instanceof Error ? error.message : "Registrasi gagal";
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async logout() {
      if (this.token) {
        await api.logout(this.token).catch(() => undefined);
      }
      this.token = null;
      this.user = null;
      this.error = null;
    }
  }
});
