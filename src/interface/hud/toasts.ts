import { Toast } from "@base-ui/react/toast";
import type { News } from "../../base/contracts/news.ts";
import { onToast } from "../../base/core/toast-queue.ts";

export const toasts = Toast.createToastManager<News>();
onToast((toast) => {
  toasts.add(toast);
});
