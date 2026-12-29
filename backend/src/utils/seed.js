const User = require('../models/User');
const VisitorLog = require('../models/VisitorLog');
const Alert = require('../models/Alert');
const Announcement = require('../models/Announcement');
const ParkingSlot = require('../models/ParkingSlot');

/**
 * Seed initial demo data idempotently when the database has no users.
 */
async function seedDatabase() {
  const existingCount = await User.countDocuments();
  if (existingCount > 0) return;

  const [admin, guard, resident] = await User.create([
    {
      name: 'Aarav Mehta',
      email: 'admin@visora.app',
      password: 'Visora@123',
      role: 'admin',
      phone: '+91 98765 00001',
      unitNumber: 'ADMIN-OFFICE',
      block: 'HQ',
      isEmailVerified: true,
    },
    {
      name: 'Vikram Singh',
      email: 'guard@visora.app',
      password: 'Visora@123',
      role: 'guard',
      phone: '+91 98765 00002',
      unitNumber: 'GATE-1',
      block: 'Main Gate',
      isEmailVerified: true,
    },
    {
      name: 'Priya Nair',
      email: 'resident@visora.app',
      password: 'Visora@123',
      role: 'resident',
      phone: '+91 98765 00003',
      unitNumber: 'A-402',
      block: 'Block A',
      isEmailVerified: true,
    },
  ]);

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

  await VisitorLog.create([
    {
      visitorName: 'Rohan Kapoor',
      visitorPhone: '+91 98111 22334',
      purpose: 'guest',
      vehicleNumber: 'KA01MJ4821',
      unitNumber: 'A-402',
      hostResident: resident._id,
      loggedBy: resident._id,
      passCode: 'VSR402',
      entryType: 'pre_approved',
      status: 'checked_in',
      notes: 'Evening family dinner',
      checkInAt: oneHourAgo,
    },
    {
      visitorName: 'BlueDart Express',
      visitorPhone: '+91 98222 33445',
      purpose: 'delivery',
      unitNumber: 'A-402',
      hostResident: resident._id,
      loggedBy: guard._id,
      passCode: 'DLV889',
      entryType: 'walk_in',
      status: 'pending',
      notes: 'Parcel at Main Gate',
    },
    {
      visitorName: 'Suresh Electrician',
      visitorPhone: '+91 98333 44556',
      purpose: 'maintenance',
      unitNumber: 'B-105',
      loggedBy: guard._id,
      passCode: 'MNT204',
      entryType: 'walk_in',
      status: 'checked_out',
      checkInAt: twoHoursAgo,
      checkOutAt: oneHourAgo,
    },
  ]);

  await Alert.create([
    {
      title: 'Unregistered vehicle parked near Gate 2',
      description: 'White sedan without resident sticker parked in visitor bay 4 for over 3 hours.',
      severity: 'medium',
      gateLocation: 'Gate 2',
      status: 'active',
      reportedBy: guard._id,
    },
  ]);

  await Announcement.create([
    {
      title: 'Water Tank Maintenance — Sunday 9 AM to 12 PM',
      body: 'Scheduled overhead tank cleaning for Blocks A & B. Please store water in advance.',
      category: 'maintenance',
      pinned: true,
      publishedBy: admin._id,
    },
    {
      title: 'QR Gate Pass Fast-Track Enabled at Main Gate',
      body: 'Share your 6-character Visora pass code with guests for instant express check-in.',
      category: 'security',
      pinned: false,
      publishedBy: admin._id,
    },
  ]);

  await ParkingSlot.create([
    { slotCode: 'V-01', zone: 'Visitor Bay', slotType: 'visitor', status: 'available' },
    { slotCode: 'V-02', zone: 'Visitor Bay', slotType: 'visitor', status: 'available' },
    { slotCode: 'R-402', zone: 'Basement A', slotType: 'resident', status: 'available' },
    { slotCode: 'EV-01', zone: 'EV Hub', slotType: 'ev', status: 'available' },
  ]);

  console.log('[Seed] Seeded demo Visora users, visitor logs, alerts, announcements, and parking slots');
  void admin;
}

module.exports = { seedDatabase };
