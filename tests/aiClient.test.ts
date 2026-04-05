import { afterEach, describe, expect, it, vi } from 'vitest';
import OpenAI from 'openai';
import { createOpenAIAskModel } from '../src/ai/client';

vi.mock('openai', () => {
  const OpenAIConstructor = vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn()
      }
    }
  }));

  return {
    default: OpenAIConstructor
  };
});

describe('createOpenAIAskModel timeout', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('passes configured timeout to OpenAI client', () => {
    createOpenAIAskModel({
      baseURL: 'http://localhost:8317/v1',
      apiKey: 'api-key',
      model: 'gpt-5.4',
      timeoutMs: 45_000
    });

    expect(vi.mocked(OpenAI)).toHaveBeenCalledWith(
      expect.objectContaining({
        timeout: 45_000
      })
    );
  });

  it('uses default timeout of 120000ms when timeoutMs is omitted', () => {
    createOpenAIAskModel({
      baseURL: 'http://localhost:8317/v1',
      apiKey: 'api-key',
      model: 'gpt-5.4'
    });

    expect(vi.mocked(OpenAI)).toHaveBeenCalledWith(
      expect.objectContaining({
        timeout: 120_000
      })
    );
  });
});
