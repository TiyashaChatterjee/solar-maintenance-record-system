const asyncHandler = require('../utils/asyncHandler');
const siteService = require('../services/siteService');

const listSites = asyncHandler(async (req, res) => {
  const sites = await siteService.listSites({
    includeArchived: req.query.includeArchived === 'true',
  });
  res.json({ success: true, data: sites });
});

const createSite = asyncHandler(async (req, res) => {
  const site = await siteService.createSite(req.body, req.user._id);
  res.status(201).json({ success: true, data: site });
});

const updateSite = asyncHandler(async (req, res) => {
  const site = await siteService.updateSite(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: site });
});

module.exports = {
  listSites,
  createSite,
  updateSite,
};
