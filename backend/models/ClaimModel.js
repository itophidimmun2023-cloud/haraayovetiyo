export const CLAIM_STATUSES = [
  'PENDING',
  'PROOF_REQUESTED',
  'PROOF_SUBMITTED',
  'APPROVED',
  'REJECTED',
  'REUNITED',
];

export const ClaimModel = {
  collectionName: 'claimRequests',

  isValidStatus(status) {
    return CLAIM_STATUSES.includes(status);
  },

  sanitizeClaimInput(input) {
    return {
      reportId: String(input?.reportId || '').trim(),
      evidenceText: String(input?.evidenceText || '').trim().slice(0, 1500),
      maskedSerial: String(input?.maskedSerial || '').trim().slice(0, 60),
      verificationAnswer: String(input?.verificationAnswer || '').trim().slice(0, 300),
    };
  },
};
