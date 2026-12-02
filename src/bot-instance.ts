import { Telegraf } from 'telegraf';
import { config } from './config';
import { createLogger } from './logger';

/**
 * Telegraf 实例单例。
 * 单独成文件避免 bot.ts ↔ topics.ts / attachments.ts 形成循环依赖。
 */
export const bot = new Telegraf(config.telegramToken);

// Telegraf's default handler logs the complete update before rethrowing.
// Preserve its failure semantics without exposing update or error content.
bot.catch(() => {
    process.exitCode = 1;
    createLogger('telegram').error('Unhandled Telegram update error');
    throw new Error('Unhandled Telegram update error');
});
