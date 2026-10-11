import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "./stores/auth";
import LoginView from "./views/LoginView.vue";
import RegisterView from "./views/RegisterView.vue";
import DashboardView from "./views/DashboardView.vue";
import QuestionnaireView from "./views/QuestionnaireView.vue";
import VideoView from "./views/VideoView.vue";
import CollaborationView from "./views/CollaborationView.vue";
import LandingView from "./views/LandingView.vue";
import ArticlesView from "./views/ArticlesView.vue";
import ArticleDetailView from "./views/ArticleDetailView.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: LandingView },
    { path: "/edukasi", component: ArticlesView },
    { path: "/edukasi/:slug", component: ArticleDetailView },
    { path: "/login", component: LoginView, meta: { guestOnly: true } },
    { path: "/register", component: RegisterView, meta: { guestOnly: true } },
    { path: "/dashboard", component: DashboardView, meta: { requiresAuth: true } },
    { path: "/questionnaire", component: QuestionnaireView, meta: { requiresAuth: true } },
    { path: "/video", component: VideoView, meta: { requiresAuth: true } },
    { path: "/collaboration", component: CollaborationView, meta: { requiresAuth: true } }
  ]
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.requiresAuth && !auth.user) {
    return "/login";
  }
  if (to.meta.guestOnly && auth.user) {
    return "/dashboard";
  }
  return true;
});
