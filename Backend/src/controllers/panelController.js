const asyncHandler = require('../utils/asyncHandler');
const panelService = require('../services/panelService');

const listPanels = asyncHandler(async (req, res) => {
  const result = await panelService.listPanels(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

const createPanel = asyncHandler(async (req, res) => {
  const panel = await panelService.createPanel(req.body, req.user._id);
  res.status(201).json({ success: true, data: panel });
});

const getPanel = asyncHandler(async (req, res) => {
  const panel = await panelService.getPanelById(req.params.id);
  res.json({ success: true, data: panel });
});

const updatePanel = asyncHandler(async (req, res) => {
  const panel = await panelService.updatePanel(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: panel });
});

const archivePanel = asyncHandler(async (req, res) => {
  const panel = await panelService.archivePanel(req.params.id, req.user._id);
  res.json({ success: true, message: 'Solar panel archived.', data: panel });
});

module.exports = {
  listPanels,
  createPanel,
  getPanel,
  updatePanel,
  archivePanel,
};
