import { db } from '../config/database.js';

export const adminRepository = {
  async createReport({ requestId, reporterId, reason, description }, trx = db) {
    const [row] = await trx('reports')
      .insert({
        request_id: requestId,
        reporter_id: reporterId,
        reason,
        description: description || null,
        status: 'open',
      })
      .returning('*');
    return row;
  },

  async findReportById(id, trx = db) {
    return trx('reports').where({ id }).first();
  },

  async listReports({ status, limit, offset }, trx = db) {
    const baseQuery = trx('reports as r')
      .leftJoin('users as u', 'u.id', 'r.reporter_id')
      .leftJoin('blood_requests as br', 'br.id', 'r.request_id')
      .modify((qb) => {
        if (status) qb.where('r.status', status);
      });

    const [{ count }] = await baseQuery.clone().count('r.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'r.*',
        'u.name as reporter_name',
        'u.email as reporter_email',
        'br.blood_group as request_blood_group',
        'br.status as request_status'
      )
      .orderBy('r.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async resolveReport(id, { status, resolvedBy, resolutionNote }, trx = db) {
    const [row] = await trx('reports')
      .where({ id })
      .update({
        status,
        resolved_by: resolvedBy,
        resolution_note: resolutionNote || null,
        resolved_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return row;
  },

  async createAuditLog({ actorId, action, entityType, entityId, metadata = {}, ipAddress = null }, trx = db) {
    const [row] = await trx('audit_logs')
      .insert({
        actor_id: actorId,
        action,
        entity_type: entityType,
        entity_id: entityId ? String(entityId) : null,
        metadata: JSON.stringify(metadata),
        ip_address: ipAddress,
      })
      .returning('*');
    return row;
  },

  async listAuditLogs({ actorId, entityType, limit, offset }, trx = db) {
    const baseQuery = trx('audit_logs as al')
      .leftJoin('users as u', 'u.id', 'al.actor_id')
      .modify((qb) => {
        if (actorId) qb.where('al.actor_id', actorId);
        if (entityType) qb.where('al.entity_type', entityType);
      });

    const [{ count }] = await baseQuery.clone().count('al.id as count');
    const items = await baseQuery
      .clone()
      .select('al.*', 'u.name as actor_name', 'u.email as actor_email')
      .orderBy('al.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async getStats(trx = db) {
    const [{ total_donors }] = await trx('users')
      .where({ role: 'user' })
      .whereNot({ status: 'deleted' })
      .count('id as total_donors');

    const [{ total_hospitals }] = await trx('hospitals')
      .where({ verification_status: 'approved' })
      .count('id as total_hospitals');

    const [{ total_donations }] = await trx('donations')
      .where({ status: 'confirmed' })
      .count('id as total_donations');

    const [{ active_requests }] = await trx('blood_requests')
      .where({ status: 'open' })
      .count('id as active_requests');

    const avgRow = await trx('request_responses as rr')
      .join('blood_requests as br', 'br.id', 'rr.request_id')
      .where('rr.status', 'accepted')
      .select(
        trx.raw('AVG(EXTRACT(EPOCH FROM (rr.responded_at - br.created_at))) AS avg_response_seconds')
      )
      .first();

    return {
      totalDonors: Number(total_donors),
      totalApprovedHospitals: Number(total_hospitals),
      totalConfirmedDonations: Number(total_donations),
      activeBloodRequests: Number(active_requests),
      averageResponseSeconds: avgRow?.avg_response_seconds
        ? Math.round(Number(avgRow.avg_response_seconds))
        : null,
    };
  },
};

