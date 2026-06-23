/**
 * ensure-db.mjs — executado antes de "next start" em produção (via start:prod).
 *
 * Verifica se o banco já contém dados. Se estiver vazio (primeira inicialização
 * no Railway ou após reinício do container), executa o seed automaticamente.
 *
 * Uso no Railway → Start Command: npm run start:prod
 */
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { execSync } from "node:child_process";

// ── Mesma lógica de resolução de caminho do client.ts e seed.mjs ──────────
const _rawDbFile = process.env.DATABASE_FILE;
const DB_PATH = _rawDbFile
  ? _rawDbFile.startsWith("/")
    ? _rawDbFile
    : join(process.cwd(), _rawDbFile.replace(/^\.\//, ""))
  : join(process.cwd(), "data", "comanda.db");

console.log("[ensure-db] ────────────────────────────────────────────");
console.log("[ensure-db] DATABASE_FILE env :", process.env.DATABASE_FILE ?? "(não definido — padrão)");
console.log("[ensure-db] DB_PATH           :", DB_PATH);
console.log("[ensure-db] Arquivo existe?   :", existsSync(DB_PATH) ? "SIM" : "NÃO");

if (!existsSync(DB_PATH)) {
  // Garante que o diretório existe
  const dir = dirname(DB_PATH);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    console.log("[ensure-db] Diretório criado :", dir);
  }
}

try {
  const db = new DatabaseSync(DB_PATH);
  const row = db.prepare("SELECT COUNT(*) AS n FROM restaurants").get();
  const count = row?.n ?? 0;
  console.log("[ensure-db] Restaurantes no banco:", count);

  if (count === 0) {
    console.log("[ensure-db] Banco vazio — executando seed...");
    execSync("node --experimental-sqlite scripts/seed.mjs", {
      stdio: "inherit",
      env: process.env,
    });
    console.log("[ensure-db] Seed concluído com sucesso.");
  } else {
    console.log("[ensure-db] Banco já populado — seed não necessário.");
  }
} catch (err) {
  // Banco ainda não tem a tabela restaurants (schema ainda não foi aplicado).
  // Isso é normal na primeira execução — o schema é aplicado pelo getDb() do
  // client.ts ao receber a primeira requisição. Apenas fazemos o seed.
  console.log("[ensure-db] Tabela restaurants não encontrada — executando seed inicial...");
  execSync("node --experimental-sqlite scripts/seed.mjs", {
    stdio: "inherit",
    env: process.env,
  });
}

console.log("[ensure-db] ✓ Banco pronto. Iniciando servidor Next.js...");
console.log("[ensure-db] ────────────────────────────────────────────");
