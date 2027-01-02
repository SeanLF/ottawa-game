import told from "./building-styles.json" with { type: "json" };
import { read } from "./catalog.ts";

export const styles = told.map(read);
