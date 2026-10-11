<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { api } from "../api";
import type { Article } from "../types";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const articles = ref<Article[]>([]);

onMounted(async () => {
  try {
    articles.value = (await api.articles()).articles.slice(0, 3);
  } catch {
    articles.value = [];
  }
});
</script>

<template>
  <div class="landing-page">
    <section class="landing-hero">
      <div class="landing-shell hero-grid">
        <div class="hero-copy">
          <p class="landing-kicker">Ruang bertumbuh untuk mahasiswa</p>
          <h1><span>CEMILAN</span><br />KALBU</h1>
          <p class="hero-tagline">Kembangkan awareness, luruskan batin, dan ubah diri.</p>
          <RouterLink class="landing-button" :to="auth.user ? '/questionnaire' : '/register'">Silakan daftar dan cek kesehatan Anda <i class="ri-arrow-right-up-line" aria-hidden="true"></i></RouterLink>
        </div>
        <div class="hero-art" aria-label="Ilustrasi mahasiswa saling mendukung">
          <img src="/kalbu-hero.png" alt="Dua mahasiswa memegang simbol hati sebagai dukungan satu sama lain" />
        </div>
      </div>
    </section>

    <section id="about" class="landing-section intro-section">
      <div class="landing-shell section-heading centered">
        <p class="landing-kicker">Mulai dari memahami diri</p>
        <h2>Apa Itu Cemilan Kalbu?</h2>
        <p>Cemilan Kalbu menyediakan ruang skrining awal, edukasi, dan tindak lanjut yang disusun dengan batasan yang jelas: hasilnya membantu memahami kondisi, bukan menetapkan diagnosis.</p>
      </div>
      <div class="landing-shell intro-video" role="region" aria-label="Video pengenalan Cemilan Kalbu">
        <div class="video-placeholder"><i class="ri-play-large-fill" aria-hidden="true"></i><span>Video pengenalan akan tersedia di sini.</span></div>
      </div>
    </section>

    <section class="landing-section services-section">
      <div class="landing-shell">
        <div class="section-heading">
          <p class="landing-kicker">Pendampingan yang lebih terarah</p>
          <h2>Cara Kami Bisa Membantu</h2>
          <p>Pendekatan lengkap untuk menjaga kesehatan mental kamu.</p>
        </div>
        <div class="feature-grid">
          <article class="feature-card"><i class="ri-clipboard-line" aria-hidden="true"></i><h3>DASS-21 Assessment</h3><p>Instrumen skrining untuk membantu kamu mengenali pengalaman depresi, kecemasan, dan stres saat ini.</p></article>
          <article class="feature-card"><i class="ri-line-chart-line" aria-hidden="true"></i><h3>Track Progress</h3><p>Lihat perjalananmu melalui riwayat dan ringkasan yang mudah dipahami, saat fitur laporan telah tersedia.</p></article>
          <article class="feature-card"><i class="ri-lightbulb-flash-line" aria-hidden="true"></i><h3>Personalized Insights</h3><p>Dapatkan wawasan tindak lanjut yang disesuaikan kebijakan institusi dan kebutuhan pendampingan.</p></article>
        </div>
      </div>
    </section>

    <section class="landing-section education-section">
      <div class="landing-shell">
        <div class="section-heading section-heading-row"><div><p class="landing-kicker">Baca dan pahami</p><h2>Edukasi Mental</h2></div><RouterLink to="/edukasi" class="text-link">Lihat semua artikel <i class="ri-arrow-right-line" aria-hidden="true"></i></RouterLink></div>
        <div v-if="articles.length" class="article-preview-grid">
          <RouterLink v-for="article in articles" :key="article.id" :to="`/edukasi/${article.slug}`" class="article-preview"><p>{{ article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Edukasi mental' }}</p><h3>{{ article.title }}</h3><span>{{ article.excerpt }}</span></RouterLink>
        </div>
        <p v-else class="empty-education">Artikel edukasi akan segera hadir.</p>
      </div>
    </section>

    <section class="closing-cta"><div class="landing-shell"><p class="landing-kicker">Satu langkah yang berarti</p><h2>Ayo Lakukan Langkah Pertama!</h2><p>Perjalanan kesehatan mentalmu dimulai di sini.</p><RouterLink class="landing-button light" :to="auth.user ? '/questionnaire' : '/register'">Lakukan survey sekarang <i class="ri-arrow-right-up-line" aria-hidden="true"></i></RouterLink></div></section>

    <footer class="site-footer"><RouterLink to="/">About Us</RouterLink><RouterLink to="/edukasi">Edukasi Mental</RouterLink><p>Copyright &copy; 2026 <span>Cemilan Kalbu</span> - Peduli Kesehatan Mental Anda</p></footer>
  </div>
</template>
