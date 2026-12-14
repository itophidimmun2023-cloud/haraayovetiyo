import { getFirebaseConfig } from '../config/firebase.js';
import { decodeFirestoreDocument } from './firestoreHelpers.js';

export const REPORT_TYPES = ['LOST', 'FOUND', 'MISSING_PERSON', 'FOUND_PERSON'];
export const REPORT_STATUSES = ['ACTIVE', 'MATCHED', 'RETURNED', 'EXPIRED', 'CLOSED'];
export const MODERATION_STATUSES = ['APPROVED', 'PENDING', 'REJECTED', 'SUSPENDED'];

export const ReportModel = {
  collectionName: 'reports',

  async findApproved(limitCount = 100) {
    try {
      const { projectId, firestoreDatabaseId } = getFirebaseConfig();
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${firestoreDatabaseId}/documents:runQuery`;
      const body = {
        structuredQuery: {
          from: [{ collectionId: this.collectionName }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'moderationStatus' },
              op: 'EQUAL',
              value: { stringValue: 'APPROVED' },
            },
          },
          limit: limitCount,
        },
      };
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!resp.ok) return [];
      const rows = await resp.json();
      const reports = [];
      for (const row of rows) {
        if (row.document) {
          const parsed = decodeFirestoreDocument(row.document);
          if (parsed) reports.push(parsed);
        }
      }
      return reports;
    } catch {
      return [];
    }
  },

  async findById(reportId) {
    try {
      if (!reportId || typeof reportId !== 'string') return null;
      const { projectId, firestoreDatabaseId } = getFirebaseConfig();
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${firestoreDatabaseId}/documents/${this.collectionName}/${encodeURIComponent(
        reportId
      )}`;
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const doc = await resp.json();
      return decodeFirestoreDocument(doc);
    } catch {
      return null;
    }
  },

  validateSourcePayload(report) {
    if (!report || typeof report !== 'object') return false;
    return Boolean(report.id && report.title && REPORT_TYPES.includes(report.type));
  },
};
