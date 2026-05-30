// vitest.config.ts
import { defineConfig } from "file:///D:/Salom2205/Projects/ML%20Projects/ustoz-yordamchisi/node_modules/.pnpm/vitest@2.1.9_@types+node@22.19.19_lightningcss@1.32.0_terser@5.47.1/node_modules/vitest/dist/config.js";
import swc from "file:///D:/Salom2205/Projects/ML%20Projects/ustoz-yordamchisi/node_modules/.pnpm/unplugin-swc@1.5.9_@swc+core@1.15.33_rollup@4.60.4/node_modules/unplugin-swc/dist/index.js";
var vitest_config_default = defineConfig({
  plugins: [
    swc.vite({
      module: { type: "es6" },
      jsc: {
        target: "es2022",
        parser: { syntax: "typescript", decorators: true },
        transform: {
          legacyDecorator: true,
          decoratorMetadata: true
        }
      }
    })
  ],
  test: {
    include: ["test/**/*.spec.ts", "test/**/*.e2e-spec.ts"],
    environment: "node",
    globals: false,
    testTimeout: 3e4,
    hookTimeout: 3e4,
    env: { NODE_ENV: "test" },
    // Test suites share one Postgres + one Redis; running them in parallel
    // races on auth tables and throttler keys. Force serial execution.
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    fileParallelism: false
  }
});
export {
  vitest_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZXN0LmNvbmZpZy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkQ6XFxcXFNhbG9tMjIwNVxcXFxQcm9qZWN0c1xcXFxNTCBQcm9qZWN0c1xcXFx1c3Rvei15b3JkYW1jaGlzaVxcXFxiYWNrZW5kXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJEOlxcXFxTYWxvbTIyMDVcXFxcUHJvamVjdHNcXFxcTUwgUHJvamVjdHNcXFxcdXN0b3oteW9yZGFtY2hpc2lcXFxcYmFja2VuZFxcXFx2aXRlc3QuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9EOi9TYWxvbTIyMDUvUHJvamVjdHMvTUwlMjBQcm9qZWN0cy91c3Rvei15b3JkYW1jaGlzaS9iYWNrZW5kL3ZpdGVzdC5jb25maWcudHNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tICd2aXRlc3QvY29uZmlnJ1xyXG5pbXBvcnQgc3djIGZyb20gJ3VucGx1Z2luLXN3YydcclxuXHJcbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XHJcbiAgcGx1Z2luczogW1xyXG4gICAgc3djLnZpdGUoe1xyXG4gICAgICBtb2R1bGU6IHsgdHlwZTogJ2VzNicgfSxcclxuICAgICAganNjOiB7XHJcbiAgICAgICAgdGFyZ2V0OiAnZXMyMDIyJyxcclxuICAgICAgICBwYXJzZXI6IHsgc3ludGF4OiAndHlwZXNjcmlwdCcsIGRlY29yYXRvcnM6IHRydWUgfSxcclxuICAgICAgICB0cmFuc2Zvcm06IHtcclxuICAgICAgICAgIGxlZ2FjeURlY29yYXRvcjogdHJ1ZSxcclxuICAgICAgICAgIGRlY29yYXRvck1ldGFkYXRhOiB0cnVlLFxyXG4gICAgICAgIH0sXHJcbiAgICAgIH0sXHJcbiAgICB9KSxcclxuICBdLFxyXG4gIHRlc3Q6IHtcclxuICAgIGluY2x1ZGU6IFsndGVzdC8qKi8qLnNwZWMudHMnLCAndGVzdC8qKi8qLmUyZS1zcGVjLnRzJ10sXHJcbiAgICBlbnZpcm9ubWVudDogJ25vZGUnLFxyXG4gICAgZ2xvYmFsczogZmFsc2UsXHJcbiAgICB0ZXN0VGltZW91dDogMzBfMDAwLFxyXG4gICAgaG9va1RpbWVvdXQ6IDMwXzAwMCxcclxuICAgIGVudjogeyBOT0RFX0VOVjogJ3Rlc3QnIH0sXHJcbiAgICAvLyBUZXN0IHN1aXRlcyBzaGFyZSBvbmUgUG9zdGdyZXMgKyBvbmUgUmVkaXM7IHJ1bm5pbmcgdGhlbSBpbiBwYXJhbGxlbFxyXG4gICAgLy8gcmFjZXMgb24gYXV0aCB0YWJsZXMgYW5kIHRocm90dGxlciBrZXlzLiBGb3JjZSBzZXJpYWwgZXhlY3V0aW9uLlxyXG4gICAgcG9vbDogJ2ZvcmtzJyxcclxuICAgIHBvb2xPcHRpb25zOiB7IGZvcmtzOiB7IHNpbmdsZUZvcms6IHRydWUgfSB9LFxyXG4gICAgZmlsZVBhcmFsbGVsaXNtOiBmYWxzZSxcclxuICB9LFxyXG59KVxyXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQXFYLFNBQVMsb0JBQW9CO0FBQ2xaLE9BQU8sU0FBUztBQUVoQixJQUFPLHdCQUFRLGFBQWE7QUFBQSxFQUMxQixTQUFTO0FBQUEsSUFDUCxJQUFJLEtBQUs7QUFBQSxNQUNQLFFBQVEsRUFBRSxNQUFNLE1BQU07QUFBQSxNQUN0QixLQUFLO0FBQUEsUUFDSCxRQUFRO0FBQUEsUUFDUixRQUFRLEVBQUUsUUFBUSxjQUFjLFlBQVksS0FBSztBQUFBLFFBQ2pELFdBQVc7QUFBQSxVQUNULGlCQUFpQjtBQUFBLFVBQ2pCLG1CQUFtQjtBQUFBLFFBQ3JCO0FBQUEsTUFDRjtBQUFBLElBQ0YsQ0FBQztBQUFBLEVBQ0g7QUFBQSxFQUNBLE1BQU07QUFBQSxJQUNKLFNBQVMsQ0FBQyxxQkFBcUIsdUJBQXVCO0FBQUEsSUFDdEQsYUFBYTtBQUFBLElBQ2IsU0FBUztBQUFBLElBQ1QsYUFBYTtBQUFBLElBQ2IsYUFBYTtBQUFBLElBQ2IsS0FBSyxFQUFFLFVBQVUsT0FBTztBQUFBO0FBQUE7QUFBQSxJQUd4QixNQUFNO0FBQUEsSUFDTixhQUFhLEVBQUUsT0FBTyxFQUFFLFlBQVksS0FBSyxFQUFFO0FBQUEsSUFDM0MsaUJBQWlCO0FBQUEsRUFDbkI7QUFDRixDQUFDOyIsCiAgIm5hbWVzIjogW10KfQo=
