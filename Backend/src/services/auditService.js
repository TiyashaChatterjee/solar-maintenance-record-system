const AuditLog = require('../models/AuditLog');

async function logActivity({ actorId, action, entityType, entityId, summary, metadata = {} }, session = null) {
  const doc = {
    actorId,
    action,
    entityType,
    entityId,
    summary,
    metadata,
  };
  if (session) {
    await AuditLog.create([doc], { session });
  } else {
    await AuditLog.create(doc);
  }
}

async function listAuditLogs({ entityType, actorId, page = 1, limit = 20 }) {
  const query = {};
  if (entityType) query.entityType = entityType;
  if (actorId) query.actorId = actorId;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    AuditLog.find(query)
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    AuditLog.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
}

module.exports = {
  logActivity,
  listAuditLogs,
};
