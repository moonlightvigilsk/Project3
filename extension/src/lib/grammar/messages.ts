/**
 * Runtime messages of the grammar features (US-17, US-18, US-19). The payloads and
 * replies are types of `@project3/core/grammar`; the message names belong to the extension.
 */

/** Content script / pages -> background: analyze `{ sentence }`. Reply: `AnalyzeGrammarReply`. */
export const ANALYZE_GRAMMAR = 'ANALYZE_GRAMMAR';

/** Options page -> background: `{ backendUrl }`, is a grammar backend there? Reply: `BackendCheckReply`. */
export const CHECK_BACKEND = 'CHECK_BACKEND';

/** Background -> content script: context menu "Analyze grammar" on `{ text }`. Reply `{ handled }`. */
export const CONTEXT_MENU_ANALYZE = 'CONTEXT_MENU_ANALYZE';

/** Content script -> background: open the options page (link in the "backend not running" card). */
export const OPEN_OPTIONS = 'OPEN_OPTIONS';

/** Content script -> background: `{ ruleId }`. Reply `{ success, reply: GrammarRuleReply }`. */
export const GRAMMAR_RULE = 'GRAMMAR_RULE';

/** Content script -> background. Payload `PracticeRequest`, reply `{ success, reply: PracticeReply }`. */
export const PRACTICE_SUBMIT = 'PRACTICE_SUBMIT';
