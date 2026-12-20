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
    case 'anthropic':
      return new LangChainExtractor(
        new ChatAnthropic({ model: 'claude-haiku-5-5', apiKey: requireEnv(env, 'ANTHROPIC_API_KEY', provider), maxRetries: 0 }),
      );
    case 'gemini':
      return new LangChainExtractor(
        new ChatGoogleGenerativeAI({ model: 'gemini-2.5-flash', apiKey: requireEnv(env, 'GOOGLE_API_KEY', provider), maxRetries: 0 }),
      );
    default:
      throw new Error(`Unknown LLM_PROVIDER "${provider}". Use mock, anthropic or gemini.`);
  }
}
