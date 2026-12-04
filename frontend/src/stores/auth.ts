import { defineStore } from "pinia";
import { api, readStoredToken, storeToken, type AuthResponse } from "../api";
import type { SafeUser } from "../types";

type State = {
  token: string | null;
  user: SafeUser | null;
  loading: boolean;
  error: string | null;
};

export const useAuthStore = defineStore("auth", {
  state: (): State => ({
    token: readStoredToken(),
    user: null,
    loading: false,
    error: null
  }),
  actions: {
    setSession(result: AuthResponse) {
      this.token = result.token;
      this.user = result.user;
      storeToken(result.token);
    },
    // Setelah refresh hanya token yang tersimpan; data user diambil ulang dari server.
    async restore() {
      if (!this.token || this.user) return;
      try {
        this.user = (await api.me(this.token)).user;
      } catch {
        this.token = null;
        storeToken(null);
      }
    },
    async login(email: string, password: string) {
      this.loading = true;
      this.error = null;
      try {
        this.setSession(await api.login(email, password));
      } catch (error) {
        this.error = error instanceof Error ? error.message : "Login gagal";
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async loginParent(phone: string, code: string) {
      this.loading = true;
      this.error = null;
      try {
        this.setSession(await api.verifyParentOtp(phone, code));
      } catch {
        this.error = "Kode tidak dapat diverifikasi. Periksa kode atau minta kode baru.";
        throw new Error(this.error);
      } finally {
        this.loading = false;
      }
    },
    async loginWithGoogle(credential: string) {
      this.loading = true;
      this.error = null;
      try {
        this.setSession(await api.googleLogin(credential));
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
        this.setSession(await api.register(payload));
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
      // Logout di server tidak mencabut JWT, jadi token wajib dihapus dari storage.
      storeToken(null);
    }
  }
});
