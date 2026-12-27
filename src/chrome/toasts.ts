import { Toast } from "@base-ui/react/toast";
import type { News } from "../contracts/news.ts";
import { onToast } from "../core/toasts.ts";

export const toasts = Toast.createToastManager<News>();
onToast((toast) => {
  toasts.add(toast);
});
