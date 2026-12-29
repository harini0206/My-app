const VisitorLog = require('../models/VisitorLog');
const User = require('../models/User');
const Announcement = require('../models/Announcement');
const Complaint = require('../models/Complaint');
const SecurityIncident = require('../models/SecurityIncident');

const VALID_MODULES = ['all', 'visitors', 'residents', 'announcements', 'complaints', 'incidents'];
const VALID_SORT_BY = ['relevance', 'newest', 'oldest', 'title'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAuthorizedModules(role) {
  if (role === 'admin') {
    return ['visitors', 'residents', 'announcements', 'complaints', 'incidents'];
  }
  if (role === 'guard') {
    return ['visitors', 'announcements', 'incidents'];
  }
  // resident
  return ['visitors', 'residents', 'announcements', 'complaints'];
}

async function globalSearch(req, res, next) {
  try {
    const {
      q = '',
      module = 'all',
      sortBy = 'newest',
      page = '1',
      limit = '20',
    } = req.query;

    const queryText = typeof q === 'string' ? q.trim() : '';
    const pageNum = Number(page);
    const limitNum = Number(limit);

    if (!VALID_MODULES.includes(module)) {
      return res.status(400).json({
        success: false,
        message: `Invalid module filter. Allowed: ${VALID_MODULES.join(', ')}`,
      });
    }
    if (!VALID_SORT_BY.includes(sortBy)) {
      return res.status(400).json({
        success: false,
        message: `Invalid sortBy option. Allowed: ${VALID_SORT_BY.join(', ')}`,
      });
    }
    if (!Number.isInteger(pageNum) || pageNum < 1) {
      return res.status(400).json({ success: false, message: 'Page must be a positive integer' });
    }
    if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 50) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be an integer between 1 and 50',
      });
    }

    const allowedModules = getAuthorizedModules(req.user.role);
    if (module !== 'all' && !allowedModules.includes(module)) {
      return res.status(403).json({
        success: false,
        message: `Your role (${req.user.role}) is not authorized to search '${module}'`,
      });
    }

    if (!queryText) {
      return res.json({
        success: true,
        query: '',
        count: 0,
        pagination: {
          total: 0,
          page: pageNum,
          limit: limitNum,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
        suggestions: [
          'guest',
          'A-402',
          'maintenance',
          ...(req.user.role !== 'guard' ? ['CMP-'] : []),
        ],
        data: [],
      });
    }

    const regex = new RegExp(escapeRegex(queryText), 'i');
    const targets = module === 'all' ? allowedModules : [module];
    const perSourceLimit = pageNum * limitNum;

    const tasks = [];

    if (targets.includes('visitors')) {
      const scope = [];
      if (req.user.role === 'resident') {
        const resOr = [{ hostResident: req.user._id }];
        if (req.user.unitNumber) resOr.push({ unitNumber: req.user.unitNumber });
        scope.push({ $or: resOr });
      }
      scope.push({
        $or: [
          { visitorName: regex },
          { unitNumber: regex },
          { passCode: regex },
          { vehicleNumber: regex },
          { purpose: regex },
        ],
      });
      tasks.push(
        VisitorLog.find({ $and: scope })
          .select('visitorName unitNumber purpose passCode status createdAt')
          .sort({ createdAt: -1 })
          .limit(perSourceLimit)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              id: String(d._id),
              module: 'visitors',
              title: d.visitorName,
              subtitle: `Unit ${d.unitNumber} • ${d.purpose} • Pass ${d.passCode}`,
              status: d.status,
              createdAt: d.createdAt,
            }))
          )
      );
    }

    if (targets.includes('residents')) {
      tasks.push(
        User.find({
          role: 'resident',
          isActive: true,
          'directoryPrivacy.listed': { $ne: false },
          $or: [{ name: regex }, { unitNumber: regex }, { block: regex }],
        })
          .select('name unitNumber block directoryPrivacy createdAt')
          .sort({ unitNumber: 1 })
          .limit(perSourceLimit)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              id: String(d._id),
              module: 'residents',
              title: d.name,
              subtitle:
                d.directoryPrivacy?.showBlock !== false && d.block
                  ? `Unit ${d.unitNumber} • ${d.block}`
                  : `Unit ${d.unitNumber}`,
              status: 'active',
              createdAt: d.createdAt,
            }))
          )
      );
    }

    if (targets.includes('announcements')) {
      const annAnd = [{ $or: [{ title: regex }, { body: regex }, { category: regex }] }];
      if (req.user.role !== 'admin') {
        annAnd.push({ status: 'active' });
      }
      tasks.push(
        Announcement.find({ $and: annAnd })
          .select('title category status publishedAt createdAt')
          .sort({ publishedAt: -1 })
          .limit(perSourceLimit)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              id: String(d._id),
              module: 'announcements',
              title: d.title,
              subtitle: `Announcement • ${d.category}`,
              status: d.status,
              createdAt: d.publishedAt || d.createdAt,
            }))
          )
      );
    }

    if (targets.includes('complaints')) {
      const cmpAnd = [
        {
          $or: [
            { referenceNumber: regex },
            { title: regex },
            { description: regex },
            { category: regex },
          ],
        },
      ];
      if (req.user.role !== 'admin') {
        cmpAnd.push({ submittedBy: req.user._id });
      }
      tasks.push(
        Complaint.find({ $and: cmpAnd })
          .select('referenceNumber title category status createdAt')
          .sort({ createdAt: -1 })
          .limit(perSourceLimit)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              id: String(d._id),
              module: 'complaints',
              title: `${d.referenceNumber} • ${d.title}`,
              subtitle: `Complaint • ${d.category}`,
              status: d.status,
              createdAt: d.createdAt,
            }))
          )
      );
    }

    if (targets.includes('incidents')) {
      tasks.push(
        SecurityIncident.find({
          $or: [
            { title: regex },
            { description: regex },
            { category: regex },
            { location: regex },
          ],
        })
          .select('title category severity location status createdAt')
          .sort({ createdAt: -1 })
          .limit(perSourceLimit)
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              id: String(d._id),
              module: 'incidents',
              title: d.title,
              subtitle: `Incident • ${d.severity.toUpperCase()} • ${d.location}`,
              status: d.status,
              createdAt: d.createdAt,
            }))
          )
      );
    }

    const resultGroups = await Promise.all(tasks);
    const combined = resultGroups.flat();

    if (sortBy === 'oldest') {
      combined.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sortBy === 'title') {
      combined.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'relevance') {
      const lowerQ = queryText.toLowerCase();
      combined.sort((a, b) => {
        const aExact = a.title.toLowerCase().startsWith(lowerQ) ? 0 : 1;
        const bExact = b.title.toLowerCase().startsWith(lowerQ) ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    } else {
      combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const total = combined.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const startIdx = (pageNum - 1) * limitNum;
    const paginated = combined.slice(startIdx, startIdx + limitNum);

    res.json({
      success: true,
      query: queryText,
      count: paginated.length,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      data: paginated,
    });
  } catch (err) {
    next(err);
  }
}

async function getSearchSuggestions(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const allowed = getAuthorizedModules(req.user.role);

    if (!q) {
      return res.json({
        success: true,
        data: [
          'guest',
          'delivery',
          'maintenance',
          ...(allowed.includes('residents') ? ['Block A'] : []),
          ...(allowed.includes('incidents') ? ['Main Gate'] : []),
        ],
      });
    }

    const regex = new RegExp(`^${escapeRegex(q)}`, 'i');
    const tasks = [
      Announcement.find({
        title: regex,
        ...(req.user.role !== 'admin' ? { status: 'active' } : {}),
      })
        .select('title')
        .limit(3)
        .lean()
        .then((docs) => docs.map((d) => d.title)),
    ];

    if (allowed.includes('visitors')) {
      const vFilter = { visitorName: regex };
      if (req.user.role === 'resident') {
        vFilter.$or = [{ hostResident: req.user._id }];
        if (req.user.unitNumber) vFilter.$or.push({ unitNumber: req.user.unitNumber });
      }
      tasks.push(
        VisitorLog.find(vFilter)
          .select('visitorName')
          .limit(3)
          .lean()
          .then((docs) => docs.map((d) => d.visitorName))
      );
    }

    if (allowed.includes('residents')) {
      tasks.push(
        User.find({
          role: 'resident',
          isActive: true,
          'directoryPrivacy.listed': { $ne: false },
          name: regex,
        })
          .select('name')
          .limit(3)
          .lean()
          .then((docs) => docs.map((d) => d.name))
      );
    }

    const groups = await Promise.all(tasks);
    const unique = [...new Set(groups.flat())].slice(0, 8);
    res.json({ success: true, data: unique });
  } catch (err) {
    next(err);
  }
}

module.exports = { globalSearch, getSearchSuggestions };
