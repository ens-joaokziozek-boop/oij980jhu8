import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  // Necessário porque o módulo "node:sqlite" é nativo do runtime Node
  // e não deve passar pelo bundler do servidor.
  serverExternalPackages: ["node:sqlite"],
  // Garante que o schema SQL seja incluído no bundle de produção.
  // O client.ts lê este arquivo com readFileSync para executar as migrações.
  outputFileTracingIncludes: {
    "/**": ["./src/lib/db/schema.sql"],
  },
};

export default nextConfig;
