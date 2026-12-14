import { getFirebaseConfig } from '../config/firebase.js';
import { decodeFirestoreValue } from './firestoreHelpers.js';

export const DEFAULT_MATCHING_CONFIG = {
  weights: { image: 30, description: 25, attributes: 15, location: 15, date: 10, metadata: 5 },
  thresholds: { strong: 72, possible: 48 },
};

export const AppSettingsModel = {
  collectionName: 'appSettings',

  async getMatchingConfig() {
    try {
      const { projectId, firestoreDatabaseId } = getFirebaseConfig();
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${firestoreDatabaseId}/documents/${this.collectionName}/matching_config`;
      const resp = await fetch(url);
      if (!resp.ok) return DEFAULT_MATCHING_CONFIG;
      const doc = await resp.json();
      if (!doc.fields) return DEFAULT_MATCHING_CONFIG;

      const w = doc.fields.weights ? decodeFirestoreValue(doc.fields.weights) : null;
      const t = doc.fields.thresholds ? decodeFirestoreValue(doc.fields.thresholds) : null;

      return {
        weights: w
          ? {
              image: Number(w.image ?? 30),
              description: Number(w.description ?? 25),
              attributes: Number(w.attributes ?? 15),
              location: Number(w.location ?? 15),
              date: Number(w.date ?? 10),
              metadata: Number(w.metadata ?? 5),
            }
          : DEFAULT_MATCHING_CONFIG.weights,
        thresholds: t
          ? {
              strong: Number(t.strong ?? 72),
              possible: Number(t.possible ?? 48),
            }
          : DEFAULT_MATCHING_CONFIG.thresholds,
      };
    } catch {
      return DEFAULT_MATCHING_CONFIG;
    }
  },
};
