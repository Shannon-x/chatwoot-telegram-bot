import { afterEach, describe, expect, it, vi } from 'vitest';
import { extractAxiosError } from '../logger';

const marker = 'SYNTHETIC_PRIVATE_VALUE';

describe('extractAxiosError', () => {
    it('keeps actionable HTTP information without copying request or response content', () => {
        const result = extractAxiosError({
            message: `request failed ${marker}`,
            code: 'ECONNRESET',
            config: { method: 'post', url: `/path/${marker}`, baseURL: `https://${marker}.invalid` },
            response: { status: 503, statusText: marker, data: { nested: marker } },
        });

        expect(result).toEqual({ httpStatus: 503, requestMethod: 'POST', errorCode: 'ECONNRESET' });
        expect(JSON.stringify(result)).not.toContain(marker);
    });

    it('does not serialize a circular response body while reporting an error', () => {
        const data: { self?: unknown } = {};
        data.self = data;
        expect(extractAxiosError({ response: { status: 500, data } })).toEqual({ httpStatus: 500 });
    });

    it('does not expose arbitrary strings, invalid metadata, or fallback objects', () => {
        expect(JSON.stringify(extractAxiosError({
            response: { status: 999, statusText: marker, data: marker },
            config: { method: marker, url: marker },
            code: marker,
            message: marker,
        }))).not.toContain(marker);
        expect(JSON.stringify(extractAxiosError(new Error(marker)))).not.toContain(marker);
        expect(JSON.stringify(extractAxiosError(marker))).not.toContain(marker);
        expect(extractAxiosError(null)).toBeDefined();
    });
});

describe('logging Axios failures', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it.each(['production', 'development'])('does not emit response data in %s mode', async mode => {
        vi.stubEnv('NODE_ENV', mode);
        vi.resetModules();
        const { createLogger, extractAxiosError: extract } = await import('../logger');
        let output = '';
        if (mode === 'production') {
            vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
                output += String(chunk);
                return true;
            });
        } else {
            vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
                output += args.join(' ');
            });
        }
        createLogger('test').error('request failed', extract({
            config: { method: 'get', url: `https://example.invalid/${marker}` },
            response: { status: 403, data: marker },
        }));
        expect(output).toContain('403');
        expect(output).not.toContain(marker);
    });
});
