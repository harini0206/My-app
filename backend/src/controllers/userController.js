const User = require('../models/User');
const { sanitizeUser } = require('../utils/sanitizeUser');

const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const AVATAR_URL_REGEX = /^(https?:\/\/.+|data:image\/(png|jpeg|jpg|webp);base64,.+)$/i;

function validateProfileFields(body, targetRole) {
  const { name, phone, unitNumber, block, avatarUrl, emergencyContact, badgeNumber } = body;

  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return 'Name must be between 2 and 100 characters';
    }
  }

  if (phone !== undefined && phone !== '') {
    if (typeof phone !== 'string' || !PHONE_REGEX.test(phone.trim())) {
      return 'Please provide a valid phone number (7-20 digits)';
    }
  }

  if (emergencyContact !== undefined && emergencyContact !== '') {
    if (typeof emergencyContact !== 'string' || !PHONE_REGEX.test(emergencyContact.trim())) {
      return 'Please provide a valid emergency contact number';
    }
  }

  if (unitNumber !== undefined) {
    if (typeof unitNumber !== 'string' || unitNumber.trim().length > 30) {
      return 'Unit or gate number must be 30 characters or fewer';
    }
    if (targetRole === 'resident' && unitNumber.trim().length === 0) {
      return 'Apartment/unit number is required for residents';
    }
  }

  if (block !== undefined && (typeof block !== 'string' || block.trim().length > 40)) {
    return 'Block name must be 40 characters or fewer';
  }

  if (badgeNumber !== undefined && (typeof badgeNumber !== 'string' || badgeNumber.trim().length > 30)) {
    return 'Badge number must be 30 characters or fewer';
  }

  if (avatarUrl !== undefined && avatarUrl !== '') {
    if (typeof avatarUrl !== 'string' || !AVATAR_URL_REGEX.test(avatarUrl.trim())) {
      return 'Avatar must be a valid http(s) URL or image data URI';
    }
  }

  return null;
}

function applyProfileUpdates(user, body) {
  const editable = ['name', 'phone', 'unitNumber', 'block', 'avatarUrl', 'emergencyContact', 'badgeNumber'];
  for (const field of editable) {
    if (body[field] !== undefined) {
      user[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    }
  }
}

async function listUsers(req, res, next) {
  try {
    const { role } = req.query;
    const filter = role && role !== 'all' ? { role } : {};
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, data: users.map(sanitizeUser) });
  } catch (err) {
    next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    if (
      req.user.role !== 'admin' &&
      (req.body.role !== undefined || req.body.isActive !== undefined)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only administrators can change account role or activation status',
      });
    }

    const validationError = validateProfileFields(req.body, req.user.role);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    applyProfileUpdates(user, req.body);
    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function uploadMyAvatar(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image file (PNG, JPG, or WEBP)',
      });
    }

    const base64 = req.file.buffer.toString('base64');
    const dataUri = `data:${req.file.mimetype};base64,${base64}`;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.avatarUrl = dataUri;
    await user.save();

    res.json({
      success: true,
      message: 'Profile photo updated successfully',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const nextRole = req.body.role || user.role;
    if (!['resident', 'guard', 'admin'].includes(nextRole)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified' });
    }

    const validationError = validateProfileFields(req.body, nextRole);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    applyProfileUpdates(user, req.body);
    if (req.body.role !== undefined) user.role = nextRole;
    if (typeof req.body.isActive === 'boolean' && !user._id.equals(req.user._id)) {
      user.isActive = req.body.isActive;
    }

    await user.save();
    res.json({
      success: true,
      message: 'User profile updated',
      data: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user._id.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own account' });
    }

    user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
    await user.save();

    res.json({ success: true, data: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listResidentDirectory(req, res, next) {
  try {
    const { search = '', block = '', page = '1', limit = '20' } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);

    if (!Number.isInteger(pageNum) || pageNum < 1) {
      return res.status(400).json({ success: false, message: 'Page must be a positive integer' });
    }
    if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 50) {
      return res.status(400).json({ success: false, message: 'Limit must be an integer between 1 and 50' });
    }

    const andConditions = [
      { role: 'resident' },
      { isActive: true },
      { 'directoryPrivacy.listed': { $ne: false } },
    ];

    if (block && String(block).trim()) {
      andConditions.push({ block: new RegExp(escapeRegex(String(block).trim()), 'i') });
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({
        $or: [{ name: regex }, { unitNumber: regex }, { block: regex }],
      });
    }

    const filter = { $and: andConditions };
    const skip = (pageNum - 1) * limitNum;

    const [total, residents] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select('name unitNumber block phone email avatarUrl directoryPrivacy')
        .sort({ unitNumber: 1, name: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const entries = residents.map((r) => {
      const privacy = r.directoryPrivacy || {};
      return {
        id: r._id,
        name: r.name,
        unitNumber: r.unitNumber || '',
        block: privacy.showBlock !== false ? r.block || '' : '',
        avatarUrl: r.avatarUrl || '',
        phone: privacy.showPhone === true ? r.phone || '' : null,
        email: privacy.showEmail === true ? r.email || '' : null,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    res.json({
      success: true,
      count: entries.length,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      data: entries,
    });
  } catch (err) {
    next(err);
  }
}

async function updateDirectoryPrivacy(req, res, next) {
  try {
    const allowedKeys = ['listed', 'showPhone', 'showEmail', 'showBlock'];
    const updates = req.body || {};

    for (const key of allowedKeys) {
      if (updates[key] !== undefined && typeof updates[key] !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: `Directory privacy setting '${key}' must be a boolean`,
        });
      }
    }

    const user = await User.findById(req.user._id);
    const current = user.directoryPrivacy || {};
    for (const key of allowedKeys) {
      if (typeof updates[key] === 'boolean') {
        current[key] = updates[key];
      }
    }
    user.directoryPrivacy = current;
    await user.save();

    res.json({
      success: true,
      message: 'Directory privacy settings updated',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  updateMyProfile,
  uploadMyAvatar,
  adminUpdateUser,
  toggleUserStatus,
  listResidentDirectory,
  updateDirectoryPrivacy,
};
