import { AppSettingsModel } from '../models/AppSettingsModel.js';
import { ReportModel } from '../models/ReportModel.js';
import { generateSmartReportFromText, runAIMatchingForReport } from '../services/aiService.js';
import { sanitizeString } from '../utils/sanitize.js';

export async function handleAIMatch(req, res, next) {
  try {
    const { report, candidates } = req.body || {};
    if (!ReportModel.validateSourcePayload(report)) {
      res.status(400).json({ error: 'Invalid source report payload' });
      return;
    }

    const [firestoreReports, config] = await Promise.all([
      Array.isArray(candidates) && candidates.length > 0
        ? Promise.resolve(candidates)
        : ReportModel.findApproved(120),
      AppSettingsModel.getMatchingConfig(),
    ]);

    const matches = await runAIMatchingForReport(
      report,
      firestoreReports,
      config.weights,
      config.thresholds
    );
    res.json({ matches, weights: config.weights, thresholds: config.thresholds });
  } catch (err) {
    next(err);
  }
}

export async function handleSmartReport(req, res, next) {
  try {
    const text = sanitizeString(req.body?.text, 2000);
    const language = sanitizeString(req.body?.language, 10) || 'en';
    if (!text || text.length < 5) {
      res.status(400).json({ error: 'Please provide at least a short sentence describing the item.' });
      return;
    }
    const extracted = await generateSmartReportFromText(text, language);
    res.json({ extracted });
  } catch (err) {
    next(err);
  }
}
