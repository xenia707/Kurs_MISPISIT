import { useLayoutEffect, useRef } from "react";

/**
 * Плавно показывает панель редактирования/детали в зоне прокрутки контента,
 * когда открывается форма внизу страницы (иначе пользователь не видит, что она появилась).
 */
export function useScrollEditPanelIntoView(id: number | null) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (id == null) return;
    const el = ref.current;
    if (!el) return;
    const handle = window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(handle);
  }, [id]);
  return ref;
}
