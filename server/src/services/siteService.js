const Site = require('../models/Site');
const SolarPanel = require('../models/SolarPanel');
const ApiError = require('../utils/ApiError');
const { logActivity } = require('./auditService');

async function listSites({ includeArchived = false } = {}) {
  const query = includeArchived ? {} : { isArchived: false };
  const sites = await Site.find(query).sort({ name: 1 }).lean();

  const panelStats = await SolarPanel.aggregate([
    { $match: { isArchived: false } },
    {
      $group: {
        _id: '$siteId',
        panelCount: { $sum: 1 },
        totalWattage: { $sum: '$ratedWattage' },
        faultyCount: {
          $sum: { $cond: [{ $eq: ['$status', 'faulty'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map(panelStats.map((s) => [s._id.toString(), s]));

  return sites.map((site) => {
    const stat = statsMap.get(site._id.toString()) || {
      panelCount: 0,
      totalWattage: 0,
      faultyCount: 0,
    };
    return {
      ...site,
      panelCount: stat.panelCount,
      totalCapacityKw: Number((stat.totalWattage / 1000).toFixed(2)),
      faultyCount: stat.faultyCount,
    };
  });
}

async function createSite(payload, actorId) {
  const site = await Site.create({
    ...payload,
    createdBy: actorId,
  });

  await logActivity({
    actorId,
    action: 'SITE_CREATED',
    entityType: 'Site',
    entityId: site._id,
    summary: `Created solar site "${site.name}" at ${site.location}`,
  });

  return site;
}

async function updateSite(id, payload, actorId) {
  const site = await Site.findById(id);
  if (!site) throw new ApiError(404, 'Site not found.');

  if (payload.isArchived === true) {
    const activePanels = await SolarPanel.countDocuments({ siteId: id, isArchived: false });
    if (activePanels > 0) {
      throw new ApiError(400, `Cannot archive site with ${activePanels} active solar panel(s).`);
    }
  }

  Object.assign(site, payload);
  await site.save();

  await logActivity({
    actorId,
    action: 'SITE_UPDATED',
    entityType: 'Site',
    entityId: site._id,
    summary: `Updated solar site "${site.name}"`,
  });

  return site;
}

module.exports = {
  listSites,
  createSite,
  updateSite,
};
