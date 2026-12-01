import { createRouter, createWebHistory } from "vue-router";
import { api } from "./api";
import { useAuthStore } from "./stores/auth";
import LoginView from "./views/LoginView.vue";
import RegisterView from "./views/RegisterView.vue";
import ForgotPasswordView from "./views/ForgotPasswordView.vue";
import DashboardView from "./views/DashboardView.vue";
import TestView from "./views/TestView.vue";
import ChatView from "./views/ChatView.vue";
import LecturerView from "./views/LecturerView.vue";
import ResultsView from "./views/ResultsView.vue";
import VideoResultView from "./views/VideoResultView.vue";
import ProfileView from "./views/ProfileView.vue";
import PatientsView from "./views/PatientsView.vue";
import PatientDetailView from "./views/PatientDetailView.vue";
import PatientHistoryView from "./views/PatientHistoryView.vue";
import AssignmentsView from "./views/AssignmentsView.vue";
import AdminUsersView from "./views/AdminUsersView.vue";
import LandingView from "./views/LandingView.vue";
import ArticlesView from "./views/ArticlesView.vue";
import ArticleDetailView from "./views/ArticleDetailView.vue";
import ManageArticlesView from "./views/ManageArticlesView.vue";
import ArticleEditorView from "./views/ArticleEditorView.vue";

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, top: 80, behavior: "smooth" };
    return { top: 0 };
  },
  routes: [
    { path: "/", component: LandingView },
    { path: "/edukasi", component: ArticlesView },
    { path: "/edukasi/:slug", component: ArticleDetailView },
    { path: "/kelola-artikel", component: ManageArticlesView, meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] } },
    {
      path: "/kelola-artikel/:id(\\d+|baru)",
      component: ArticleEditorView,
      meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"], fullscreen: true }
    },
    { path: "/login", component: LoginView, meta: { guestOnly: true } },
    { path: "/register", component: RegisterView, meta: { guestOnly: true } },
    { path: "/lupa-password", component: ForgotPasswordView, meta: { guestOnly: true } },
    { path: "/reset-password", component: ForgotPasswordView, meta: { guestOnly: true } },
    {
      path: "/dashboard",
      component: DashboardView,
      meta: { requiresAuth: true },
      // Pasien yang sudah tes tapi belum memvalidasi nomor dosen (belum punya penugasan aktif) mendarat di /dosen untuk tes terakhirnya
      // saat masuk ke area aplikasi: aplikasi dibuka, setelah login/daftar, atau dari halaman publik (beranda situs, edukasi; meta START_LOCATION
      // juga kosong). Dari halaman aplikasi (tombol kembali, Beranda) dasbor tetap terbuka. Gagal memuat data tidak menghalangi dasbor.
      beforeEnter: async (_to, from) => {
        const auth = useAuthStore();
        if (auth.user?.role !== "patient" || !auth.token || from.meta.requiresAuth) return true;
        const data = await Promise.all([api.assignments(auth.token), api.myVideoReports(auth.token)]).catch(() => null);
        const latest = data?.[1].videos[0];
        if (!data || !latest || data[0].assignments.some((assignment) => assignment.status === "active")) return true;
        return { path: "/pilih-pendamping", query: { hasil: latest.id } };
      }
    },
    // Tes = rekaman video, PHQ-9, dan analisis; alamat lama dialihkan.
    { path: "/tes", component: TestView, meta: { requiresAuth: true, roles: ["patient"] } },
    { path: "/questionnaire", redirect: "/tes" },
    { path: "/video", redirect: "/tes" },
    { path: "/hasil", component: ResultsView, meta: { requiresAuth: true, roles: ["patient"] } },
    // Tautan lama ke laporan terpisah dibuka ke daftar hasil.
    { path: "/hasil/:id", redirect: "/hasil" },
    { path: "/hasil/video/:id", component: VideoResultView, meta: { requiresAuth: true, report: true, roles: ["patient"] } },
    // Dicetak worker WhatsApp menjadi PDF untuk orang tua dan pimpinan kampus; data disisipkan worker, jadi tanpa login (Docs/06 keputusan M).
    { path: "/laporan/whatsapp", component: VideoResultView, props: { shared: true, embedded: true }, meta: { report: true } },
    { path: "/profil", component: ProfileView, meta: { requiresAuth: true } },
    {
      path: "/chat",
      component: ChatView,
      meta: { requiresAuth: true, fullscreen: true },
      // Pasien baru bisa chat setelah terhubung dengan dosen pendamping lewat nomor HP dosen (/dosen); server tetap menolak kontak tanpa
      // penugasan. Hanya saat masuk ke /chat (bukan saat ganti percakapan); gagal memuat penugasan tidak mengunci chat.
      beforeEnter: async () => {
        const auth = useAuthStore();
        if (auth.user?.role !== "patient" || !auth.token) return true;
        const result = await api.assignments(auth.token).catch(() => null);
        return !result || result.assignments.some((assignment) => assignment.status === "active") || "/pilih-pendamping";
      }
    },
    // Setelah tes, atau dari chat selama belum punya penugasan aktif.
    { path: "/pilih-pendamping", component: LecturerView, meta: { requiresAuth: true, roles: ["patient"] } },
    { path: "/dosen", redirect: "/pilih-pendamping" },
    { path: "/collaboration", redirect: "/chat" },
    // Halaman pasien: profesional untuk pasien yang ditugaskan; admin membaca semua pasien tanpa aksi (keputusan 2026-10-28).
    { path: "/pasien", component: PatientsView, meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] } },
    // Halaman pasien = laporan tes terakhir: tata letak laporan (tanpa navbar & navigasi bawah aplikasi di ponsel).
    { path: "/pasien/:id", component: PatientDetailView, meta: { requiresAuth: true, report: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] } },
    { path: "/pasien/:id/riwayat", component: PatientHistoryView, meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] } },
    // Halaman laporan pasien dipakai ulang; patientId mengalihkan pemuatan ke endpoint /care.
    { path: "/pasien/:patientId/hasil/video/:id", component: VideoResultView, meta: { requiresAuth: true, report: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] } },
    { path: "/penugasan", component: AssignmentsView, meta: { requiresAuth: true, roles: ["admin"] } },
    { path: "/pengguna", component: AdminUsersView, meta: { requiresAuth: true, roles: ["admin"] } }
  ]
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.restore();
  if (to.meta.requiresAuth && !auth.user) {
    return "/login";
  }
  // Pembatasan peran di klien hanya untuk navigasi; otorisasi sebenarnya ada di server.
  const roles = to.meta.roles as string[] | undefined;
  if (roles && auth.user && !roles.includes(auth.user.role)) {
    return "/dashboard";
  }
  if (to.meta.guestOnly && auth.user) {
    return "/dashboard";
  }
  return true;
});
