function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    unitNumber: user.unitNumber || '',
    block: user.block || '',
    avatarUrl: user.avatarUrl || '',
    emergencyContact: user.emergencyContact || '',
    badgeNumber: user.badgeNumber || '',
    dutyStatus: user.dutyStatus || 'off_duty',
    assignedGate: user.assignedGate || 'Main Gate',
    guardPermissions: user.guardPermissions || {
      canVerifyPasses: true,
      canCheckInOut: true,
      canCreateAlerts: true,
      canLogWalkIns: true,
    },
    notificationPreferences: user.notificationPreferences || {
      inApp: true,
      email: true,
      push: false,
      visitorUpdates: true,
      emergencyAlerts: true,
      securityIncidents: true,
    },
    directoryPrivacy: user.directoryPrivacy || {
      listed: true,
      showPhone: false,
      showEmail: false,
      showBlock: true,
    },
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

module.exports = { sanitizeUser };
