import { ReportModel } from '../models/ReportModel.js';

export async function getApprovedReports(req, res, next) {
  try {
    const limitCount = Math.min(150, Math.max(1, Number(req.query.limit || 80)));
    const reports = await ReportModel.findApproved(limitCount);
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}

export async function getReportById(req, res, next) {
  try {
    const report = await ReportModel.findById(req.params.id);
    if (!report || report.moderationStatus !== 'APPROVED') {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    res.json({ report });
  } catch (err) {
    next(err);
  }
}
