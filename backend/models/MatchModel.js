export const MATCH_LEVELS = {
  STRONG: 'STRONG',
  POSSIBLE: 'POSSIBLE',
  LOW: 'LOW',
};

export const MATCH_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'FLAGGED_INCORRECT'];

export const MatchModel = {
  collectionName: 'aiMatches',

  computeLevel(score, thresholds) {
    if (score >= (thresholds?.strong ?? 72)) return MATCH_LEVELS.STRONG;
    if (score >= (thresholds?.possible ?? 48)) return MATCH_LEVELS.POSSIBLE;
    return MATCH_LEVELS.LOW;
  },
};
