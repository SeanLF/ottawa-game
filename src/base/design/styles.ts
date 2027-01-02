import { read } from "./catalog.ts";
import told from "./styles.json" with { type: "json" };

export const styles = told.map(read);
