export type ChatRole = 'system' | 'user' | 'assistant';

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type AskModelInput = {
  messages: ChatMessage[];
};

export type AskModel = (input: AskModelInput) => Promise<string>;
