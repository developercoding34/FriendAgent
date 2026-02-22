/**
 * CLI Entry Point — interactive REPL for the Friend Agent.
 *
 * Flow:
 *  1. Display welcome banner
 *  2. Ask user for their name
 *  3. Initialize FriendAgent
 *  4. Enter chat loop until exit command or CTRL+C
 *  5. Graceful shutdown
 */

import readline from "readline";
import { loadConfig } from "./config.js";
import { AgentDbClient } from "./clients/agentdb-client.js";
import { ClaudeClient } from "./clients/claude-client.js";
import { FriendAgent } from "./agent/index.js";
import { ValidationError, ConfigError } from "./utils/errors.js";
import { info, error as logError } from "./utils/logger.js";
import { validateUserName } from "./utils/validators.js";

// ─── Constants ─────────────────────────────────────────────────────────────────

const EXIT_COMMANDS = new Set(["çık", "cik", "exit", "quit", "bye", "q"]);
const BANNER = `
╔══════════════════════════════════════════╗
║        🤖 Arkadaş Agent'a Hoş Geldiniz! ║
║   Sohbet etmek için mesajınızı yazın.   ║
║   Çıkmak için: çık / exit / quit        ║
╚══════════════════════════════════════════╝
`;

// ─── Readline helpers ──────────────────────────────────────────────────────────

function createInterface(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

function ask(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer));
  });
}

// ─── Loading indicator ─────────────────────────────────────────────────────────

function startLoading(): NodeJS.Timeout {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;
  process.stdout.write("  ");
  return setInterval(() => {
    process.stdout.write(`\r  ${frames[i++ % frames.length]} `);
  }, 80);
}

function stopLoading(timer: NodeJS.Timeout): void {
  clearInterval(timer);
  process.stdout.write("\r  \r"); // Clear the spinner line
}

// ─── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  // ── 1. Load configuration ──
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(`\n❌ Yapılandırma hatası: ${err.message}`);
      console.error("   .env dosyanızı kontrol edin.");
    } else {
      console.error(`\n❌ Başlangıç hatası: ${err instanceof Error ? err.message : String(err)}`);
    }
    process.exit(1);
  }

  // ── 2. Create clients ──
  const agentDbClient = new AgentDbClient(config);
  const claudeClient = new ClaudeClient({
    apiKey: config.anthropicApiKey,
  });

  const agent = new FriendAgent(claudeClient, agentDbClient, config);

  // ── 3. Display banner ──
  console.log(BANNER);

  // ── 4. Setup readline ──
  const rl = createInterface();

  // ── 5. Graceful shutdown handler ──
  let isShuttingDown = false;

  async function shutdown(userName: string | null): Promise<void> {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\n👋 Güle güle${userName ? ` ${userName}` : ""}! Görüşmek üzere!`);
    rl.close();

    try {
      await agent.shutdown();
    } catch (err) {
      logError(
        "Shutdown error",
        err instanceof Error ? err : new Error(String(err))
      );
    }

    process.exit(0);
  }

  // CTRL+C handler
  rl.on("SIGINT", () => {
    void shutdown(agent.userName);
  });

  process.on("SIGTERM", () => {
    void shutdown(agent.userName);
  });

  // ── 6. Ask for user name ──
  const rawName = await ask(rl, "👤 Adınız nedir? > ");
  let userName: string;
  try {
    userName = validateUserName(rawName);
  } catch {
    // Invalid name (injection attempt / control chars) → fall back to guest
    userName = "Misafir";
  }

  // ── 7. Initialize agent ──
  const loadTimer = startLoading();
  try {
    await agent.initialize(userName);
    stopLoading(loadTimer);
    console.log(`✅ Merhaba ${userName}! Sohbete başlayalım.\n`);
  } catch (err) {
    stopLoading(loadTimer);
    console.error(`\n❌ Agent başlatılamadı: ${err instanceof Error ? err.message : String(err)}`);
    console.error("   Lütfen bağlantınızı ve API anahtarlarınızı kontrol edin.");
    rl.close();
    process.exit(1);
  }

  info("Chat loop starting", { userName });

  // ── 8. Main chat loop ──
  while (true) {
    const userInput = await ask(rl, `${userName} > `);
    const trimmed = userInput.trim();

    // Empty input — skip silently
    if (trimmed.length === 0) continue;

    // Exit command check
    if (EXIT_COMMANDS.has(trimmed.toLowerCase())) {
      await shutdown(userName);
      return;
    }

    // Send message and display response
    const spinner = startLoading();
    try {
      const reply = await agent.chat(trimmed);
      stopLoading(spinner);
      console.log(`🤖 ${reply}\n`);
    } catch (err) {
      stopLoading(spinner);

      if (err instanceof ValidationError) {
        console.log(`⚠️  ${err.message}\n`);
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        console.log(`⚠️  Bir hata oluştu: ${msg}. Lütfen tekrar deneyin.\n`);
        logError("Chat error", err instanceof Error ? err : new Error(String(err)));
      }
    }
  }
}

// ─── Entry ─────────────────────────────────────────────────────────────────────

main().catch((err) => {
  console.error("\n💥 Beklenmeyen hata:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
