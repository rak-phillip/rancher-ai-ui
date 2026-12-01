import { describe, it, expect, beforeEach } from '@jest/globals';
import { MAX_REPAIRS_IN_A_ROW, repairPrompt, resetRepairState, shouldRequestRepair } from '../repair';

describe('shouldRequestRepair', () => {
  beforeEach(() => {
    resetRepairState();
  });

  it('asks for a repair when a finished answer has errors', () => {
    expect(shouldRequestRepair([], 2)).toBe(true);
  });

  it('does not ask for a valid answer', () => {
    expect(shouldRequestRepair([], 0)).toBe(false);
  });

  it('decides only once per answer', () => {
    const answer: unknown[] = [];

    shouldRequestRepair(answer, 1);

    expect(shouldRequestRepair(answer, 1)).toBe(false);
  });

  it(`stops after ${ MAX_REPAIRS_IN_A_ROW } repair in a row`, () => {
    shouldRequestRepair([], 1);

    expect(shouldRequestRepair([], 1)).toBe(false);
  });

  it('asks again after a valid answer', () => {
    shouldRequestRepair([], 1);
    shouldRequestRepair([], 0);

    expect(shouldRequestRepair([], 1)).toBe(true);
  });
});

describe('repairPrompt', () => {
  const errors = [{
    code:      'CATALOG_NOT_FOUND',
    message:   'no catalogId',
    surfaceId: 's1',
    path:      undefined
  }];

  it('carries the errors in an <a2ui-errors> block', () => {
    const block = repairPrompt(errors).match(/<a2ui-errors>([\s\S]*?)<\/a2ui-errors>/)?.[1];

    expect(JSON.parse(block || 'null')).toStrictEqual([{
      code:      'CATALOG_NOT_FOUND',
      message:   'no catalogId',
      surfaceId: 's1'
    }]);
  });

  it('asks for a new surface with a catalogId', () => {
    expect(repairPrompt(errors)).toContain('a new surfaceId, a createSurface message with the catalogId');
  });
});
