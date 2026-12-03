import { defineAgent } from "eve";

export default defineAgent({
  // WARNING: keep @libsql/client external; bundled, its native binding fails to load at eve build.
  build: { externalDependencies: ["@libsql/client"] },
  model: "anthropic/claude-opus-5.5",
  reasoning: "high",
});
