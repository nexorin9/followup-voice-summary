/**
 * Verification router for caliber difference review workflow.
 * Handles confirm/reject operations on caliber differences.
 */

import { Router } from 'fastify';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';

const verifyRouter = Router();

// In-memory store for verification records (for demo purposes)
// In production, use a proper database
const verificationStore = new Map();
let verificationIdCounter = 1;

/**
 * Get verification record by ID
 */
async function getVerificationRecord(id) {
    return verificationStore.get(id);
}

/**
 * Save verification record
 */
async function saveVerificationRecord(record) {
    verificationStore.set(record.id, record);
    return record;
}

/**
 * Export verification records to CSV
 */
function exportToCSV(records) {
    const headers = ['ID', 'Patient ID', 'Follow-up Date', 'Diff Type', 'Diff Description', 'Status', 'Reviewer', 'Review Date', 'Notes'];
    const rows = records.map(r => [
        r.id,
        r.patient_id,
        r.follow_up_date,
        r.diff_type,
        r.diff_description,
        r.status,
        r.reviewer || '',
        r.review_date || '',
        r.notes || ''
    ].map(v => `"${v}"`).join(','));

    return [headers.join(','), ...rows].join('\n');
}

// POST /verify - Create or update verification record
verifyRouter.post('/', async (request, reply) => {
    const { patient_id, follow_up_date, diff_id, diff_type, diff_description, action, reviewer, notes } = request.body || {};

    if (!patient_id || !diff_id || !action) {
        return reply.status(400).send({
            error: 'Missing required fields: patient_id, diff_id, action'
        });
    }

    if (!['confirm', 'reject'].includes(action)) {
        return reply.status(400).send({
            error: 'Action must be "confirm" or "reject"'
        });
    }

    const id = `${patient_id}_${diff_id}`;
    const record = {
        id,
        patient_id,
        follow_up_date: follow_up_date || new Date().toISOString().split('T')[0],
        diff_id,
        diff_type: diff_type || '',
        diff_description: diff_description || '',
        status: action === 'confirm' ? 'verified' : 'rejected',
        reviewer: reviewer || 'anonymous',
        review_date: new Date().toISOString(),
        notes: notes || '',
        updated_at: new Date().toISOString()
    };

    await saveVerificationRecord(record);

    return reply.status(201).send({
        success: true,
        record
    });
});

// GET /verify/:id - Get verification record
verifyRouter.get('/:id', async (request, reply) => {
    const { id } = request.params;
    const record = await getVerificationRecord(id);

    if (!record) {
        return reply.status(404).send({
            error: `Verification record not found: ${id}`
        });
    }

    return reply.send(record);
});

// GET /verify - List all verification records (with optional patient filter)
verifyRouter.get('/', async (request, reply) => {
    const { patient_id, status } = request.query || {};

    let records = Array.from(verificationStore.values());

    if (patient_id) {
        records = records.filter(r => r.patient_id === patient_id);
    }

    if (status) {
        records = records.filter(r => r.status === status);
    }

    // Sort by review_date descending (newest first)
    records.sort((a, b) => new Date(b.review_date) - new Date(a.review_date));

    return reply.send({
        count: records.length,
        records
    });
});

// PATCH /verify/:id - Update verification record status
verifyRouter.patch('/:id', async (request, reply) => {
    const { id } = request.params;
    const { action, reviewer, notes } = request.body || {};

    if (!action || !['confirm', 'reject'].includes(action)) {
        return reply.status(400).send({
            error: 'Action must be "confirm" or "reject"'
        });
    }

    const existing = await getVerificationRecord(id);
    if (!existing) {
        return reply.status(404).send({
            error: `Verification record not found: ${id}`
        });
    }

    const updated = {
        ...existing,
        status: action === 'confirm' ? 'verified' : 'rejected',
        reviewer: reviewer || existing.reviewer,
        notes: notes !== undefined ? notes : existing.notes,
        updated_at: new Date().toISOString()
    };

    await saveVerificationRecord(updated);

    return reply.send({
        success: true,
        record: updated
    });
});

// POST /verify/export - Export verification records to CSV
verifyRouter.post('/export', async (request, reply) => {
    const { patient_id, start_date, end_date, format } = request.body || {};

    let records = Array.from(verificationStore.values());

    // Filter by patient_id if provided
    if (patient_id) {
        records = records.filter(r => r.patient_id === patient_id);
    }

    // Filter by date range if provided
    if (start_date) {
        records = records.filter(r => new Date(r.review_date) >= new Date(start_date));
    }
    if (end_date) {
        records = records.filter(r => new Date(r.review_date) <= new Date(end_date));
    }

    if (records.length === 0) {
        return reply.status(404).send({
            error: 'No verification records found for the specified criteria'
        });
    }

    if (format === 'json') {
        return reply.send({
            count: records.length,
            records
        });
    }

    // Default to CSV
    const csv = exportToCSV(records);

    reply.header('Content-Type', 'text/csv');
    reply.header('Content-Disposition', `attachment; filename="verification_export_${Date.now()}.csv"`);

    return reply.send(csv);
});

// DELETE /verify/:id - Delete verification record
verifyRouter.delete('/:id', async (request, reply) => {
    const { id } = request.params;

    if (!verificationStore.has(id)) {
        return reply.status(404).send({
            error: `Verification record not found: ${id}`
        });
    }

    verificationStore.delete(id);

    return reply.send({
        success: true,
        message: `Verification record ${id} deleted`
    });
});

// Reset all verification records (for testing)
verifyRouter.post('/reset', async (request, reply) => {
    verificationStore.clear();
    verificationIdCounter = 1;

    return reply.send({
        success: true,
        message: 'All verification records cleared'
    });
});

export default verifyRouter;
export { getVerificationRecord, saveVerificationRecord, exportToCSV };