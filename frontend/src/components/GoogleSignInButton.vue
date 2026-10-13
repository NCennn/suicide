<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const props = defineProps<{ text: "signin_with" | "signup_with" }>();
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const router = useRouter();
const auth = useAuthStore();
const container = ref<HTMLDivElement | null>(null);

type Gsi = {
  accounts: {
    id: {
      initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
      renderButton(element: HTMLElement, options: Record<string, unknown>): void;
    };
  };
};

// Skrip Google Identity Services dimuat sekali, hanya di halaman masuk/daftar.
let gsiScript: Promise<Gsi> | null = null;
function loadGsi() {
  gsiScript ??= new Promise<Gsi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve((window as unknown as { google: Gsi }).google);
    script.onerror = () => {
      gsiScript = null;
      reject(new Error("Login Google tidak dapat dimuat."));
    };
    document.head.append(script);
  });
  return gsiScript;
}

onMounted(async () => {
  if (!clientId || !container.value) return;
  try {
    const google = await loadGsi();
    google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        try {
          await auth.loginWithGoogle(credential);
          await router.push("/dashboard");
        } catch {
          // Pesan kesalahan sudah tersedia di auth.error.
        }
      }
    });
    google.accounts.id.renderButton(container.value, { theme: "outline", size: "large", text: props.text, shape: "pill", width: 320, locale: "id" });
  } catch (caught) {
    auth.error = caught instanceof Error ? caught.message : "Login Google tidak dapat dimuat.";
  }
});
</script>

<template>
  <div v-if="clientId" class="mt-6">
    <div class="flex items-center gap-3 text-body-sm text-neutral-500" aria-hidden="true">
      <span class="h-px flex-1 bg-neutral-100" />atau<span class="h-px flex-1 bg-neutral-100" />
    </div>
    <div ref="container" class="mt-4 flex min-h-11 justify-center" />
  </div>
</template>
