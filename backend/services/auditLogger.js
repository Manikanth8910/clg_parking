const db = require('../database');

function logAudit({ userId, action, resourceType, resourceId, ipAddress, userAgent, details }) {
  const sql = `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent, details)
               VALUES (?, ?, ?, ?, ?, ?, ?)`;
  const payload = details ? JSON.stringify(details) : null;
  db.run(sql, [userId || null, action, resourceType || null, resourceId || null, ipAddress || null, userAgent || null, payload], (err) => {
    if (err) console.error('[audit] Failed to write log:', err.message);
  });
}

function auditMiddleware(action, resourceType) {
  return (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode < 400) {
        logAudit({
          userId: req.user?.id,
          action,
          resourceType,
          resourceId: req.params?.id || body?.id,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          details: { method: req.method, path: req.originalUrl },
        });
      }
      return originalJson(body);
    };
    next();
  };
}

module.exports = { logAudit, auditMiddleware };
