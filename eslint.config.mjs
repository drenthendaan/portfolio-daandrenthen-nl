// ESLint (flat config) met de regels van Next.js, gelijk aan de "Strict"-keuze van `next lint`.
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "src-backup/**", "public/**", "scripts/**/.cache/**"] },
  ...compat.extends("next/core-web-vitals"),
];

export default config;
