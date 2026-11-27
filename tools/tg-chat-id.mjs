// Prints the chat ids that wrote to the bot, so you can put yours into .env as TELEGRAM_CHAT_ID.
// 1) put TELEGRAM_BOT_TOKEN into .env  2) send any message to the bot  3) node tools/tg-chat-id.mjs
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
try { process.loadEnvFile(join(root, ".env")); } catch {}
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) { console.error("TELEGRAM_BOT_TOKEN is not set in .env"); process.exit(1); }
const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
const data = await r.json();
if (!data.ok) { console.error("Telegram:", data.description); process.exit(1); }
const chats = new Map(data.result.map((u) => u.message || u.channel_post || u.my_chat_member).filter(Boolean).map((m) => [m.chat.id, m.chat]));
if (!chats.size) console.log("No messages yet: send something to the bot and run this again.");
for (const [id, c] of chats) console.log(`TELEGRAM_CHAT_ID=${id}   (${c.type}: ${c.title || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.username || ""})`);
