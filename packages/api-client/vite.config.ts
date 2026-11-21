import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      // Regenerates src/gen from openapi.json. Run @uzavirky/api#openapi first when the API changed.
      generate: {
        command: "orval --config orval.config.ts",
        cache: { input: ["openapi.json", "orval.config.ts"] },
      },
      // CI drift check: the committed client must match the committed openapi.json.
      "check-drift": {
        command: "git diff --exit-code -- .",
        dependsOn: ["generate"],
        cache: false,
      },
    },
  },
});
