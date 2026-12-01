import type { A2uiSessionError } from '@a2ui-demo/a2ui-vue';

// Answers already decided, so a message that mounts again (for example after scrolling) never asks twice.
const decided = new WeakSet<object>();
let failuresInARow = 0;

/** At most this many repair requests follow one another before the chat stops asking. */
export const MAX_REPAIRS_IN_A_ROW = 1;

/**
 * Decides once per finished answer whether to ask the agent to correct its surface.
 * `answer` is the answer's array of A2UI messages; a valid answer resets the count.
 */
export function shouldRequestRepair(answer: object, errorCount: number): boolean {
  if (decided.has(answer)) {
    return false;
  }
  decided.add(answer);

  if (!errorCount) {
    failuresInARow = 0;

    return false;
  }

  failuresInARow++;

  return failuresInARow <= MAX_REPAIRS_IN_A_ROW;
}

/** The prompt sent to the agent: the validation errors and what to send instead. */
export function repairPrompt(errors: readonly A2uiSessionError[]): string {
  const details = errors.map(({
    code, message, surfaceId, path
  }) => ({
    code,
    message,
    surfaceId,
    path
  }));

  return `<a2ui-errors>${ JSON.stringify(details) }</a2ui-errors>\nThe renderer rejected your last <a2ui> block with the errors above. Answer again with one short sentence and one corrected <a2ui> block: a new surfaceId, a createSurface message with the catalogId, then the components.`;
}

/** For tests only. */
export function resetRepairState() {
  failuresInARow = 0;
}
