import { defineConfig } from "orval";

// openapi.json is exported by apps/api (vp run @uzavirky/api#openapi); never edit it or src/gen by hand.
export default defineConfig({
  api: {
    input: { target: "./openapi.json" },
    output: {
      mode: "tags-split",
      target: "src/gen/api.ts",
      schemas: "src/gen/model",
      client: "react-query",
      httpClient: "fetch",
      clean: true,
    },
  },
});
