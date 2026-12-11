import { afterEach, describe, expect, test, vi } from 'vitest';
import { createClientId } from '../src/utils/randomId';

const originalCrypto = globalThis.crypto;

afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
        writable: true,
    });
});

describe('createClientId', () => {
    test('uses randomUUID when available', () => {
        const randomUUID = vi.fn(() => 'test-id-123');
        Object.defineProperty(globalThis, 'crypto', {
            value: { randomUUID },
            configurable: true,
            writable: true,
        });
        expect(createClientId()).toBe('test-id-123');
        expect(randomUUID).toHaveBeenCalledTimes(1);
    });
    test('uses getRandomValues when randomUUID is not there', () => {
        const getRandomValues = vi.fn((bytes) => {
            bytes.set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
            return bytes;
        });

        Object.defineProperty(globalThis, 'crypto', {
            value: { getRandomValues },
            configurable: true,
            writable: true,
        });

        expect(createClientId()).toBe('00010203-0405-4607-8809-0a0b0c0d0e0f');
        expect(getRandomValues).toHaveBeenCalledTimes(1);
    });

    test('falls back to Date.now and Math.random', () => {
        Object.defineProperty(globalThis, 'crypto', {
            value: undefined,
            configurable: true,
            writable: true,
        });
        vi.spyOn(Date, 'now').mockReturnValue(12345);
        vi.spyOn(Math, 'random').mockReturnValue(0.5);

        expect(createClientId()).toBe('id-12345-8');
    });
});