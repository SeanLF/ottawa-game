import { read } from "./catalog";
import told from "./styles.json";

export const styles = told.map(read);
