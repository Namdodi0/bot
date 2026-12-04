import { wellFormed } from '../../text/format.js';
import { renderSearchContext, needsTimeContext, timeContextText } from './entries.js';
import { createPromptRegistry } from './registry.js';
import { TOOL_GUIDANCE, TRAILING_REMINDER, registerCoreSections } from './sections.js';

export { createPromptRegistry } from './registry.js';
export { TRAILING_REMINDER } from './sections.js';

/**
 * Build the prompt registry for one turn: shared sections + platform sections + tool
 * guidance + runtime context.
 * @param {{platform?: import('../../../platforms/contract.js').Platform, botName?: string, chatType?: string, searchEnabled?: boolean, imageEnabled?: boolean, visionInput?: boolean, tone?: string, homework?: boolean, tools?: any[]}} [options]
 */
export function createPrompt(options = {}) {
  const registry = createPromptRegistry();
  const platform = options.platform;
  registerCoreSections(registry, {
    ...options,
    toolGuidance: { ...TOOL_GUIDANCE, ...(platform?.prompt?.toolGuidance ?? {}) },
  });
  platform?.prompt?.register?.(registry, options);

  // Tool guidance follows the schemas actually sent; flags are a fallback for older callers.
  /** @type {string[]} */
  const toolNames = options.tools
    ? options.tools.map((tool) => tool?.function?.name).filter(Boolean)
    : [
        ...(options.searchEnabled ? ['web_search'] : []),
        ...(options.imageEnabled ? ['send_image'] : []),
      ];
  registry.tools(() => ({ schemas: options.tools ?? [], names: toolNames }));

  registry.context({
    name: 'runtime:time',
    order: 0,
    text: (ctx) => (needsTimeContext(ctx.text) ? timeContextText(ctx.now) : ''),
  });

  return registry;
}

export const buildSearchContext = renderSearchContext;

export const SUMMARY_SYSTEM_PROMPT =
  'You summarise conversations. Write one short paragraph in English (max 600 characters) keeping: personal details the user stated, the topic under discussion, decisions and important answers. Return only the summary, no preamble.';

/** @param {Array<{role: string, text: string, name?: string}>} messages */
export function buildSummaryInput(messages) {
  const transcript = messages
    .map((message) => `${message.role === 'assistant' ? 'Bot' : message.name || 'User'}: ${message.text}`)
    .join('\n');
  // The whole selected range will be replaced, so batching must never discard its prefix.
  return wellFormed(transcript);
}
