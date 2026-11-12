/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular dependencies make modules hard to reason about.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      severity: "warn",
      comment: "Orphan modules are usually dead code.",
      from: {
        orphan: true,
        pathNot: [
          "(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$",
          "\\.d\\.ts$",
          "(^|/)tsconfig\\.json$",
          "(^|/)(vitest|playwright|drizzle|next)\\.config\\.(js|cjs|mjs|ts)$",
          "(^|/)scripts/",
          "(^|/)src/app/.*(page|layout|route|error|not-found|loading|template)\\.(ts|tsx)$",
          "(^|/)src/test/",
          "(^|/)e2e/",
        ],
      },
      to: {},
    },
    {
      name: "no-feature-to-app",
      severity: "error",
      comment: "Feature modules must not depend on the app router layer.",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
    {
      name: "no-ui-to-features",
      severity: "error",
      comment: "Reusable UI primitives must not depend on product features.",
      from: { path: "^src/components/" },
      to: { path: "^src/features/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"],
    },
    reporterOptions: {
      dot: { collapsePattern: "node_modules/[^/]+" },
    },
  },
};
