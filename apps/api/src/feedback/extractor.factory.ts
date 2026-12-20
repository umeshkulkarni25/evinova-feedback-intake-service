import { ChatAnthropic } from '@langchain/anthropic';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { FeedbackExtractor, MockExtractor } from './extractor';
import { LangChainExtractor } from './langchain.extractor';

function requireEnv(env: NodeJS.ProcessEnv, name: string, provider: string): string {
  const value = env[name];
  if (!value) throw new Error(`LLM_PROVIDER=${provider} needs ${name} to be set.`);
  return value;
}

// Chooses the extractor from LLM_PROVIDER. Throws at startup on a bad setup.
export function createExtractor(env: NodeJS.ProcessEnv = process.env): FeedbackExtractor {
  const provider = env.LLM_PROVIDER || 'mock';
  switch (provider) {
    case 'mock':
      return new MockExtractor();
    case 'anthropic': {
      const model = env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
      const apiKey = requireEnv(env, 'ANTHROPIC_API_KEY', provider);
      return new LangChainExtractor(new ChatAnthropic({ model, apiKey, maxRetries: 0 }), provider, model);
    }
    case 'gemini': {
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const apiKey = requireEnv(env, 'GOOGLE_API_KEY', provider);
      return new LangChainExtractor(new ChatGoogleGenerativeAI({ model, apiKey, maxRetries: 0 }), provider, model);
    }
    default:
      throw new Error(`Unknown LLM_PROVIDER "${provider}". Use mock, anthropic or gemini.`);
  }
}
