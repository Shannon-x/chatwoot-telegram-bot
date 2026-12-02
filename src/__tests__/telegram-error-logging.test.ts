import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
});

it('does not log the update or error text when a Telegram handler fails', async () => {
    vi.stubEnv('TELEGRAM_TOKEN', 'synthetic-token');
    vi.stubEnv('TELEGRAM_ADMIN_ID', '1');
    vi.stubEnv('CHATWOOT_ACCESS_TOKEN', 'synthetic-token');
    vi.stubEnv('CHATWOOT_ACCOUNT_ID', '1');
    vi.stubEnv('CHATWOOT_WEBHOOK_SECRET', 'synthetic-secret');
    vi.stubEnv('LOG_TO_FILE', 'false');
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();
    const output: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
        output.push(args.map(arg => typeof arg === 'string' ? arg : JSON.stringify(arg)).join(' '));
    });
    const priorExitCode = process.exitCode;
    try {
        const { bot } = await import('../bot-instance');
        bot.botInfo = { id: 1, is_bot: true, first_name: 'test', username: 'test_bot', can_join_groups: true,
            can_read_all_group_messages: false, supports_inline_queries: false };
        bot.on('text', () => { throw new Error('SYNTHETIC_ERROR_CONTENT'); });
        let thrown: unknown;
        try {
            await bot.handleUpdate({ update_id: 1, message: {
                message_id: 1, date: 1, chat: { id: 1, type: 'private', first_name: 'test' },
                from: { id: 2, is_bot: false, first_name: 'test' }, text: 'SYNTHETIC_MESSAGE_CONTENT',
            } });
        } catch (error) { thrown = error; }
        const rendered = output.join('\n') + String(thrown);
        expect(rendered).not.toContain('SYNTHETIC_MESSAGE_CONTENT');
        expect(rendered).not.toContain('SYNTHETIC_ERROR_CONTENT');
        expect(thrown).toBeInstanceOf(Error);
        expect(process.exitCode).toBe(1);
    } finally {
        process.exitCode = priorExitCode;
    }
});
