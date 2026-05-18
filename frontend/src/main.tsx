import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { router } from "@/app/router";
import { AppProviders, queryClient } from "@/app/providers";
import { useAuthStore } from "@/features/auth/model/auth-store";
import { configureApiAuth, configureApiSessionInvalidHandler } from "@/shared/api/client";
import "./index.css";

configureApiAuth(() => useAuthStore.getState().token);
configureApiSessionInvalidHandler(() => {
  useAuthStore.getState().clear();
  queryClient.clear();
  toast.message("Сессия недействительна или истекла", {
    description: "Войдите снова.",
    duration: 5000,
  });
  void router.navigate({ to: "/login", replace: true });
});

const el = document.getElementById("root");
if (!el) throw new Error("#root not found");

createRoot(el).render(<AppProviders />);
