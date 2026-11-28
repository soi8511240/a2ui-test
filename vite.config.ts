/// <reference types="vitest" />
import { defineConfig } from "vite";
import path from "path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import svgr from "vite-plugin-svgr";
import fs from "fs";
import type { Plugin } from "vite";

// A2UI 채팅 테스트용: 페이지에서 보낸 요청·action을 .a2ui-inbox/inbox.jsonl에 한 줄씩 저장.
// 같은 내용을 대화 기록(src/a2ui/chat/outbox.jsonl)에도 남겨 대화 순서를 파일 하나로 유지.
// Claude가 inbox를 감시하다가 outbox에 답변·A2UI 메시지를 이어 씀 (개발 서버 전용)
function a2uiInboxPlugin(): Plugin {
  const inboxDir = path.resolve(__dirname, ".a2ui-inbox");
  const inboxFile = path.join(inboxDir, "inbox.jsonl");
  const outboxFile = path.resolve(__dirname, "src/a2ui/chat/outbox.jsonl");
  return {
    name: "a2ui-inbox",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__a2ui/inbox", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            const data = JSON.parse(body);
            fs.mkdirSync(inboxDir, { recursive: true });
            fs.appendFileSync(
              inboxFile,
              JSON.stringify({ time: new Date().toISOString(), ...data }) + "\n",
            );
            const record =
              data.type === "chat"
                ? { role: "user", text: String(data.text ?? "") }
                : { role: "system", text: `버튼 클릭: ${data.message?.action?.name ?? ""}` };
            fs.appendFileSync(outboxFile, JSON.stringify(record) + "\n");
            res.statusCode = 204;
          } catch {
            res.statusCode = 400;
          }
          res.end();
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(() => {
  // When re-enabling the proxy below, also restore (and import `loadEnv`, take `{ mode }`):
  // const env = loadEnv(mode, process.cwd(), "");
  // const backendUrl = env.VITE_BACKEND_URL || "http://localhost:8080";

  return {
    // GitHub Pages 배포(https://soi8511240.github.io/a2ui-test/)일 때만 하위 경로 사용
    base: process.env.GITHUB_PAGES ? "/a2ui-test/" : "/",
    plugins: [react(), svgr(), tailwindcss(), a2uiInboxPlugin()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    // server: {
    //   proxy: {
    //     // Proxy /api requests to backend server when not using mock
    //     "/api": {
    //       target: backendUrl,
    //       changeOrigin: true,
    //       secure: false,
    //     },
    //   },
    // },
    test: {
      environment: "jsdom",
      setupFiles: "./vitest.setup.ts",
    },
  };
});
