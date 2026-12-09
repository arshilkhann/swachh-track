import { ComplaintStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { reportService } from '../services/report.service';

export const reportController = {
  async summary(req: Request, res: Response): Promise<void> {
    const data = await reportService.getSummary(req.auth!, {
      fromDate: req.query.fromDate as string | undefined,
      toDate: req.query.toDate as string | undefined,
      ward: req.query.ward as string | undefined,
      categoryKey: req.query.categoryKey as string | undefined,
      status: req.query.status as ComplaintStatus | undefined,
    });
    res.status(200).json({ success: true, data });
  },

  async exportCsv(req: Request, res: Response): Promise<void> {
    const csv = await reportService.exportCsv(
      req.auth!,
      {
        fromDate: req.query.fromDate as string | undefined,
        toDate: req.query.toDate as string | undefined,
        ward: req.query.ward as string | undefined,
        categoryKey: req.query.categoryKey as string | undefined,
        status: req.query.status as ComplaintStatus | undefined,
      },
      req.requestId
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="swachh-track-report.csv"');
    res.status(200).send(csv);
  },
};
