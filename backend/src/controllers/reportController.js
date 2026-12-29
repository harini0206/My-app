const VisitorLog = require('../models/VisitorLog');
const SecurityIncident = require('../models/SecurityIncident');
const Complaint = require('../models/Complaint');
const ParkingRecord = require('../models/ParkingRecord');

const VALID_MODULES = ['visitors', 'incidents', 'complaints', 'parking'];
const VALID_FORMATS = ['csv', 'pdf'];

function parseDateRange(startDate, endDate) {
  if (!startDate && !endDate) return { error: null, range: null };

  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) {
      return { error: 'Invalid startDate format', range: null };
    }
    range.$gte = start;
  }
  if (endDate) {
    const end = new Date(endDate);
    if (Number.isNaN(end.getTime())) {
      return { error: 'Invalid endDate format', range: null };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
      end.setUTCHours(23, 59, 59, 999);
    }
    range.$lte = end;
  }
  if (range.$gte && range.$lte && range.$gte > range.$lte) {
    return { error: 'startDate cannot be later than endDate', range: null };
  }
  return { error: null, range };
}

function buildVisitorScope(user, dateRange) {
  const scope = {};
  if (user.role === 'resident') {
    scope.$or = [{ hostResident: user._id }];
    if (user.unitNumber) scope.$or.push({ unitNumber: user.unitNumber });
  }
  if (dateRange) scope.createdAt = dateRange;
  return scope;
}

function buildComplaintScope(user, dateRange) {
  const scope = {};
  if (user.role === 'resident') {
    scope.submittedBy = user._id;
  }
  if (dateRange) scope.createdAt = dateRange;
  return scope;
}

function buildParkingScope(user, dateRange) {
  const scope = {};
  if (user.role === 'resident') {
    scope.$or = [{ allocatedBy: user._id }];
    if (user.unitNumber) scope.$or.push({ unitNumber: user.unitNumber });
  }
  if (dateRange) scope.createdAt = dateRange;
  return scope;
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

function escapePdfText(str) {
  return String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfBuffer({ title, subtitle, headers, rows }) {
  const lines = [
    title,
    subtitle,
    '------------------------------------------------------------------------',
    headers.join(' | '),
    '------------------------------------------------------------------------',
    ...(rows.length === 0
      ? ['No records found for the selected period.']
      : rows.slice(0, 45).map((r) => r.map((c) => (c ?? '').toString()).join(' | '))),
  ];

  const textOps = ['BT', '/F1 10 Tf', '40 780 Td', '14 TL'];
  for (let i = 0; i < lines.length; i += 1) {
    const escaped = escapePdfText(lines[i].slice(0, 105));
    if (i === 0) {
      textOps.push(`(${escaped}) Tj`);
    } else {
      textOps.push(`T* (${escaped}) Tj`);
    }
  }
  textOps.push('ET');
  const streamContent = textOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Promise.resolve(Buffer.from(pdf, 'utf8'));
}

async function getReportSummary(req, res, next) {
  try {
    const { startDate, endDate } = req.query;
    const { error, range } = parseDateRange(startDate, endDate);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const visitorScope = buildVisitorScope(req.user, range);
    const visitorAggPromise = VisitorLog.aggregate([
      { $match: visitorScope },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          checkedIn: { $sum: { $cond: [{ $eq: ['$status', 'checked_in'] }, 1, 0] } },
          checkedOut: { $sum: { $cond: [{ $eq: ['$status', 'checked_out'] }, 1, 0] } },
          denied: { $sum: { $cond: [{ $eq: ['$status', 'denied'] }, 1, 0] } },
          avgDurationMs: {
            $avg: {
              $cond: [
                { $and: [{ $ne: ['$checkInAt', null] }, { $ne: ['$checkOutAt', null] }] },
                { $subtract: ['$checkOutAt', '$checkInAt'] },
                null,
              ],
            },
          },
        },
      },
    ]);

    const parkingScope = buildParkingScope(req.user, range);
    const parkingAggPromise = ParkingRecord.aggregate([
      { $match: parkingScope },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
          released: { $sum: { $cond: [{ $eq: ['$status', 'released'] }, 1, 0] } },
          visitorVehicles: { $sum: { $cond: [{ $eq: ['$ownerType', 'visitor'] }, 1, 0] } },
          residentVehicles: { $sum: { $cond: [{ $eq: ['$ownerType', 'resident'] }, 1, 0] } },
        },
      },
    ]);

    const canViewIncidents = ['guard', 'admin'].includes(req.user.role);
    const incidentScope = range ? { createdAt: range } : {};
    const incidentAggPromise = canViewIncidents
      ? SecurityIncident.aggregate([
          { $match: incidentScope },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
              investigating: { $sum: { $cond: [{ $eq: ['$status', 'investigating'] }, 1, 0] } },
              resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
              critical: { $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] } },
              high: { $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] } },
            },
          },
        ])
      : Promise.resolve(null);

    const canViewComplaints = ['resident', 'admin'].includes(req.user.role);
    const complaintScope = buildComplaintScope(req.user, range);
    const complaintAggPromise = canViewComplaints
      ? Complaint.aggregate([
          { $match: complaintScope },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
              inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
              resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
              closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
            },
          },
        ])
      : Promise.resolve(null);

    const [visitorAgg, parkingAgg, incidentAgg, complaintAgg] = await Promise.all([
      visitorAggPromise,
      parkingAggPromise,
      incidentAggPromise,
      complaintAggPromise,
    ]);

    const v = visitorAgg[0] || {};
    const p = parkingAgg[0] || {};
    const inc = incidentAgg ? incidentAgg[0] || {} : null;
    const cmp = complaintAgg ? complaintAgg[0] || {} : null;

    res.json({
      success: true,
      data: {
        role: req.user.role,
        visitors: {
          total: v.total || 0,
          pending: v.pending || 0,
          approved: v.approved || 0,
          checkedIn: v.checkedIn || 0,
          checkedOut: v.checkedOut || 0,
          denied: v.denied || 0,
          avgDurationMinutes:
            typeof v.avgDurationMs === 'number' ? Math.round(v.avgDurationMs / 60000) : 0,
        },
        parking: {
          total: p.total || 0,
          active: p.active || 0,
          released: p.released || 0,
          visitorVehicles: p.visitorVehicles || 0,
          residentVehicles: p.residentVehicles || 0,
        },
        incidents: inc
          ? {
              total: inc.total || 0,
              open: inc.open || 0,
              investigating: inc.investigating || 0,
              resolved: inc.resolved || 0,
              critical: inc.critical || 0,
              high: inc.high || 0,
            }
          : null,
        complaints: cmp
          ? {
              total: cmp.total || 0,
              open: cmp.open || 0,
              inProgress: cmp.inProgress || 0,
              resolved: cmp.resolved || 0,
              closed: cmp.closed || 0,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportReport(req, res, next) {
  try {
    const { module = 'visitors', format = 'csv', startDate, endDate } = req.query;

    if (!VALID_MODULES.includes(module)) {
      return res.status(400).json({
        success: false,
        message: `Invalid module. Allowed: ${VALID_MODULES.join(', ')}`,
      });
    }
    if (!VALID_FORMATS.includes(format)) {
      return res.status(400).json({
        success: false,
        message: `Invalid format. Allowed: ${VALID_FORMATS.join(', ')}`,
      });
    }

    if (module === 'incidents' && !['guard', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only guards and administrators can export security incident reports',
      });
    }
    if (module === 'complaints' && !['resident', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only residents and administrators can export complaint reports',
      });
    }

    const { error, range } = parseDateRange(startDate, endDate);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    let title = 'Visora Report';
    let headers = [];
    let rows = [];

    if (module === 'visitors') {
      title = 'Visora Visitor Activity & Approvals Report';
      headers = ['Visitor Name', 'Apartment', 'Purpose', 'Pass Code', 'Status', 'Date'];
      const docs = await VisitorLog.find(buildVisitorScope(req.user, range))
        .select('visitorName unitNumber purpose passCode status createdAt')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      rows = docs.map((d) => [
        d.visitorName,
        d.unitNumber,
        d.purpose,
        d.passCode,
        d.status,
        new Date(d.createdAt).toISOString().slice(0, 10),
      ]);
    } else if (module === 'incidents') {
      title = 'Visora Security Incidents Report';
      headers = ['Title', 'Category', 'Severity', 'Location', 'Status', 'Date'];
      const docs = await SecurityIncident.find(range ? { createdAt: range } : {})
        .select('title category severity location status createdAt')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      rows = docs.map((d) => [
        d.title,
        d.category,
        d.severity,
        d.location,
        d.status,
        new Date(d.createdAt).toISOString().slice(0, 10),
      ]);
    } else if (module === 'complaints') {
      title = 'Visora Complaints & Feedback Report';
      headers = ['Reference', 'Type', 'Title', 'Category', 'Unit', 'Status', 'Date'];
      const docs = await Complaint.find(buildComplaintScope(req.user, range))
        .select('referenceNumber type title category unitNumber status createdAt')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      rows = docs.map((d) => [
        d.referenceNumber,
        d.type,
        d.title,
        d.category,
        d.unitNumber,
        d.status,
        new Date(d.createdAt).toISOString().slice(0, 10),
      ]);
    } else if (module === 'parking') {
      title = 'Visora Parking Activity Report';
      headers = ['Slot Code', 'Vehicle Number', 'Owner Type', 'Unit', 'Status', 'Date'];
      const docs = await ParkingRecord.find(buildParkingScope(req.user, range))
        .select('slotCode vehicleNumber ownerType unitNumber status createdAt')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      rows = docs.map((d) => [
        d.slotCode,
        d.vehicleNumber,
        d.ownerType,
        d.unitNumber,
        d.status,
        new Date(d.createdAt).toISOString().slice(0, 10),
      ]);
    }

    if (format === 'csv') {
      const csv = toCsv(headers, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="visora-${module}-report.csv"`);
      return res.send(csv);
    }

    const subtitle = `Generated for ${req.user.name} (${req.user.role}) • Records: ${rows.length}`;
    const pdfBuffer = await buildPdfBuffer({ title, subtitle, headers, rows });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="visora-${module}-report.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

module.exports = { getReportSummary, exportReport };
