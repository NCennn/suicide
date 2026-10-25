import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "./stores/auth";
import LoginView from "./views/LoginView.vue";
import RegisterView from "./views/RegisterView.vue";
import DashboardView from "./views/DashboardView.vue";
import TestView from "./views/TestView.vue";
import ChatView from "./views/ChatView.vue";
import CampusLeadersView from "./views/CampusLeadersView.vue";
import ResultsView from "./views/ResultsView.vue";
import ResultDetailView from "./views/ResultDetailView.vue";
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
    { path: "/kelola-artikel", component: ManageArticlesView, meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    {
      path: "/kelola-artikel/:id(\\d+|baru)",
      component: ArticleEditorView,
      meta: { requiresAuth: true, roles: ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist"], fullscreen: true }
    },
    { path: "/login", component: LoginView, meta: { guestOnly: true } },
    { path: "/register", component: RegisterView, meta: { guestOnly: true } },
    { path: "/dashboard", component: DashboardView, meta: { requiresAuth: true } },
    // Tes terpadu: rekaman video lalu kuesioner; alamat lama dialihkan.
    { path: "/tes", component: TestView, meta: { requiresAuth: true, roles: ["patient"] } },
    { path: "/questionnaire", redirect: "/tes" },
    { path: "/video", redirect: "/tes" },
    { path: "/hasil", component: ResultsView, meta: { requiresAuth: true, roles: ["patient"] } },
    { path: "/hasil/:id", component: ResultDetailView, meta: { requiresAuth: true, report: true, roles: ["patient"] } },
    { path: "/hasil/video/:id", component: VideoResultView, meta: { requiresAuth: true, report: true, roles: ["patient"] } },
    // Dicetak worker WhatsApp menjadi PDF untuk orang tua dan pimpinan kampus; data disisipkan worker, jadi tanpa login (Docs/06 keputusan M).
    { path: "/laporan/whatsapp", component: VideoResultView, props: { shared: true, embedded: true }, meta: { report: true } },
    { path: "/profil", component: ProfileView, meta: { requiresAuth: true } },
    { path: "/chat", component: ChatView, meta: { requiresAuth: true, fullscreen: true } },
    { path: "/collaboration", redirect: "/chat" },
    { path: "/pasien", component: PatientsView, meta: { requiresAuth: true, roles: ["lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    // Halaman pasien = laporan tes terakhir: tata letak laporan (tanpa navbar & navigasi bawah aplikasi di ponsel).
    { path: "/pasien/:id", component: PatientDetailView, meta: { requiresAuth: true, report: true, roles: ["lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    { path: "/pasien/:id/riwayat", component: PatientHistoryView, meta: { requiresAuth: true, roles: ["lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    // Halaman laporan pasien dipakai ulang; patientId mengalihkan pemuatan ke endpoint /care.
    { path: "/pasien/:patientId/hasil/:id", component: ResultDetailView, meta: { requiresAuth: true, report: true, roles: ["lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    { path: "/pasien/:patientId/hasil/video/:id", component: VideoResultView, meta: { requiresAuth: true, report: true, roles: ["lecturer", "psychologist", "external_psychologist", "psychiatrist"] } },
    { path: "/penugasan", component: AssignmentsView, meta: { requiresAuth: true, roles: ["admin"] } },
    { path: "/pengguna", component: AdminUsersView, meta: { requiresAuth: true, roles: ["admin"] } },
    { path: "/pimpinan-kampus", component: CampusLeadersView, meta: { requiresAuth: true, roles: ["admin"] } }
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
