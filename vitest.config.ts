import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Unit tests exercise server handlers without the Start RPC source transform.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", maxWorkers: 2 },
});