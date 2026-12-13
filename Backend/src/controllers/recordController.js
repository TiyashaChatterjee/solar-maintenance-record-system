const asyncHandler = require('../utils/asyncHandler');
const recordService = require('../services/recordService');
const { toCsv } = require('../utils/csvExporter');

const listRecords = asyncHandler(async (req, res) => {
  const result = await recordService.listRecords(req.user, req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

const createRecord = asyncHandler(async (req, res) => {
  const record = await recordService.createRecord(req.body, req.user);
  res.status(201).json({ success: true, data: record });
});

const getRecord = asyncHandler(async (req, res) => {
  const record = await recordService.getRecordById(req.params.id);
  res.json({ success: true, data: record });
});

const verifyRecord = asyncHandler(async (req, res) => {
  const record = await recordService.verifyRecord(req.params.id, req.body, req.user);
  res.json({ success: true, data: record });
});

const exportRecordsCsv = asyncHandler(async (req, res) => {
  const records = await recordService.listAllForExport(req.user, req.query);
  const headers = [
    { key: 'performedAt', label: 'Performed At' },
    { key: 'taskCode', label: 'Task Code' },
    { key: 'targetScope', label: 'Target Scope' },
    { key: 'siteName', label: 'Site' },
    { key: 'panelCode', label: 'Panel Code' },
    { key: 'serialNumber', label: 'Serial Number' },
    { key: 'performedBy', label: 'Performed By' },
    { key: 'submittedBy', label: 'Submitted By' },
    { key: 'verificationStatus', label: 'Verification Status' },
    { key: 'verifiedBy', label: 'Verified By' },
    { key: 'maintenanceType', label: 'Maintenance Type' },
    { key: 'conditionFound', label: 'Condition Found' },
    { key: 'resultingPanelStatus', label: 'Resulting Panel Status' },
    { key: 'voltageBefore', label: 'Voltage Before (V)' },
    { key: 'voltageAfter', label: 'Voltage After (V)' },
    { key: 'currentBefore', label: 'Current Before (A)' },
    { key: 'currentAfter', label: 'Current After (A)' },
    { key: 'powerBefore', label: 'Power Before (W)' },
    { key: 'powerAfter', label: 'Power After (W)' },
    { key: 'durationMinutes', label: 'Duration (min)' },
    { key: 'notes', label: 'Notes' },
  ];

  const rows = records.map((r) => ({
    performedAt: new Date(r.performedAt).toISOString(),
    taskCode: r.taskId?.taskCode || 'Ad-hoc',
    targetScope: r.targetScope,
    siteName: r.siteId?.name || '',
    panelCode: r.panelId?.panelCode || '',
    serialNumber: r.panelId?.serialNumber || '',
    performedBy: r.performedBy?.name || '',
    submittedBy: r.submittedBy?.name || '',
    verificationStatus: r.verificationStatus,
    verifiedBy: r.verifiedBy?.name || '',
    maintenanceType: r.maintenanceType,
    conditionFound: r.conditionFound,
    resultingPanelStatus: r.resultingPanelStatus || '',
    voltageBefore: r.readings?.voltageBefore ?? '',
    voltageAfter: r.readings?.voltageAfter ?? '',
    currentBefore: r.readings?.currentBefore ?? '',
    currentAfter: r.readings?.currentAfter ?? '',
    powerBefore: r.readings?.powerBefore ?? '',
    powerAfter: r.readings?.powerAfter ?? '',
    durationMinutes: r.durationMinutes,
    notes: r.notes,
  }));

  const csv = toCsv(headers, rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="solar-maintenance-records.csv"');
  res.send(csv);
});

module.exports = {
  listRecords,
  createRecord,
  getRecord,
  verifyRecord,
  exportRecordsCsv,
};
