import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import worker from '../src/index';

describe('Assistant provider recovery', () => {
    const env = { DATABASE_URL: 'postgresql://fake:fake@example.test/fake', GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'test-model' };
    const request = () => worker.fetch(new Request('https://lac.example/api/public-chat', {
        method: 'POST', body: JSON.stringify({ question: 'What are your hours?' }),
    }), env);
    const success = (body: string) => Response.json({ candidates: [{ content: { parts: JSON.parse(body).tools
        ? [{ functionCall: { name: 'school_information' } }]
        : [{ text: 'We open at 9 AM on weekdays.' }] } }] });

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });
    async function finish() {
        const pending = request();
        await vi.runAllTimersAsync();
        return pending;
    }

    it('retries operation selection with the same payload and time budget', async () => {
        const provider: RequestInit[] = [];
        const fetch = vi.fn(async (url: string, init: RequestInit) => {
            if (!String(url).includes('generativelanguage')) return Response.json({ fields: [], rows: [] });
            provider.push(init);
            if (provider.length < 3) return Response.json({ error: { status: 'UNAVAILABLE' } }, { status: provider.length === 1 ? 503 : 502 });
            return success(init.body as string);
        });
        vi.stubGlobal('fetch', fetch);
        const response = await finish();
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ message: 'We open at 9 AM on weekdays.' });
        expect(provider).toHaveLength(4);
        expect(provider.slice(0, 3).every(init => init.body === provider[0].body && init.signal === provider[0].signal)).toBe(true);
    });

    it('retries answer generation without repeating database lookups or operation selection', async () => {
        let answers = 0;
        let selections = 0;
        let queries = 0;
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
            if (!String(url).includes('generativelanguage')) {
                queries++;
                return Response.json({ fields: [], rows: [] });
            }
            if (JSON.parse(init.body as string).tools) selections++;
            else if (++answers === 1) return Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 });
            return success(init.body as string);
        }));
        const response = await finish();
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ message: 'We open at 9 AM on weekdays.' });
        expect({ selections, answers, queries }).toEqual({ selections: 1, answers: 2, queries: 2 });
    });

    it('stops after three failures and explains the temporary outage', async () => {
        const fetch = vi.fn(async () => Response.json({ error: { status: 'UNAVAILABLE', message: 'High demand' } }, { status: 503 }));
        vi.stubGlobal('fetch', fetch);
        const response = await finish();
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: 'The assistant provider is temporarily unavailable. Please try again in a moment. Your booking screens still work.' });
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(console.error).toHaveBeenLastCalledWith('GEMINI API ERROR:', expect.objectContaining({ model: 'test-model', attempt: 3, status: 503 }));
    });

    it.each([
        [400, 'API_KEY_INVALID', 'The assistant API key is invalid. Update GEMINI_API_KEY on the Worker.'],
        [404, 'NOT_FOUND', 'The assistant model is unavailable. Check GEMINI_MODEL on the Worker.'],
        [429, 'RESOURCE_EXHAUSTED', 'The assistant provider limit was reached. Try again later.'],
    ])('does not retry configuration or quota errors (%s)', async (status, detail, message) => {
        const fetch = vi.fn(async () => Response.json({ error: { status: detail } }, { status }));
        vi.stubGlobal('fetch', fetch);
        const response = await finish();
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: message });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('returns a useful error if the provider times out', async () => {
        const fetch = vi.fn(async () => { throw new DOMException('Timed out', 'TimeoutError'); });
        vi.stubGlobal('fetch', fetch);
        const response = await finish();
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ error: 'The assistant provider could not be reached in time. Please retry.' });
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
