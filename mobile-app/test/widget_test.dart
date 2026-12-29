import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:visora_app/main.dart';
import 'package:visora_app/models/complaint_model.dart';
import 'package:visora_app/models/dashboard_model.dart';
import 'package:visora_app/models/directory_model.dart';
import 'package:visora_app/models/guard_model.dart';
import 'package:visora_app/models/help_request_model.dart';
import 'package:visora_app/models/incident_model.dart';
import 'package:visora_app/models/notification_model.dart';
import 'package:visora_app/models/parking_model.dart';
import 'package:visora_app/models/report_model.dart';
import 'package:visora_app/models/search_model.dart';
import 'package:visora_app/models/sos_model.dart';
import 'package:visora_app/models/user_model.dart';
import 'package:visora_app/models/visitor_model.dart';
import 'package:visora_app/screens/home_screen.dart';
import 'package:visora_app/services/api_service.dart';
import 'package:visora_app/services/offline_sync_service.dart';
import 'package:visora_app/theme/app_theme.dart';

class FakeApiService extends ApiService {
  String? _token;
  bool throwOnGetMe;
  bool logoutCalled = false;

  FakeApiService({String? initialToken, this.throwOnGetMe = false})
      : _token = initialToken;

  @override
  Future<String?> getToken() async => _token;

  @override
  Future<void> saveToken(String token) async {
    _token = token;
  }

  @override
  Future<void> clearToken() async {
    _token = null;
  }

  @override
  Future<VisoraUser> getMe() async {
    if (throwOnGetMe) {
      await clearToken();
      throw Exception('Session expired');
    }
    return _demoGuard;
  }

  @override
  Future<VisoraUser> register({
    required String name,
    required String email,
    required String password,
    String role = 'resident',
    String unitNumber = '',
  }) async {
    _token = 'fake-jwt-token';
    return VisoraUser(
      id: 'new-1',
      name: name,
      email: email,
      role: role,
      unitNumber: unitNumber,
      block: '',
    );
  }

  @override
  Future<void> logout() async {
    logoutCalled = true;
    await clearToken();
  }

  bool failForgotPassword = false;

  @override
  Future<String> forgotPassword(String email) async {
    if (failForgotPassword) {
      throw Exception('Unable to deliver password reset email right now.');
    }
    return 'If an account with that email exists, a password reset link has been sent.';
  }

  @override
  Future<String> resetPassword({required String token, required String password}) async {
    if (token == 'invalid') {
      throw Exception('Password reset link is invalid or has expired');
    }
    return 'Password reset successfully. Please sign in with your new password.';
  }

  @override
  Future<VisoraUser> updateProfile({
    required String name,
    required String phone,
    required String unitNumber,
    required String block,
    required String emergencyContact,
    String badgeNumber = '',
    String avatarUrl = '',
  }) async {
    return VisoraUser(
      id: _demoGuard.id,
      name: name,
      email: _demoGuard.email,
      role: _demoGuard.role,
      phone: phone,
      unitNumber: unitNumber,
      block: block,
      emergencyContact: emergencyContact,
      badgeNumber: badgeNumber,
      avatarUrl: avatarUrl,
      isEmailVerified: true,
    );
  }

  bool failDashboard = false;
  bool emptyDashboard = false;
  String? resolvedAlertId;
  String? publishedAnnouncementTitle;

  @override
  Future<DashboardData> getDashboard() async {
    if (failDashboard) {
      throw Exception('Network error loading dashboard');
    }
    if (emptyDashboard) {
      return const DashboardData(stats: DashboardStats());
    }
    final visitors = await getVisitors();
    return DashboardData(
      stats: const DashboardStats(
        insideNow: 1,
        pendingApproval: 1,
        todayTotal: 3,
        checkedOut: 0,
      ),
      pendingApprovals: visitors.where((v) => v.status == 'pending').toList(),
      activeVisitors: visitors.where((v) => v.status == 'approved' || v.status == 'checked_in').toList(),
      recentActivity: visitors,
      announcements: const [
        AnnouncementItem(
          id: 'ann1',
          title: 'Water Tank Maintenance',
          body: 'Scheduled cleaning Sunday 9 AM.',
          category: 'maintenance',
          pinned: true,
          attachments: [
            AnnouncementAttachment(name: 'schedule.pdf', url: 'https://visora.app/schedule.pdf'),
          ],
        ),
        AnnouncementItem(
          id: 'ann2',
          title: 'Diwali Cultural Night',
          body: 'Join us at the Clubhouse Lawn.',
          category: 'event',
        ),
      ],
      alerts: const [
        AlertItem(
          id: 'al1',
          title: 'Unverified vehicle at Gate 2',
          description: 'White sedan parked in visitor bay.',
          severity: 'medium',
          gateLocation: 'Gate 2',
        ),
      ],
    );
  }

  @override
  Future<void> resolveAlert(String alertId) async {
    resolvedAlertId = alertId;
  }

  @override
  Future<void> createAnnouncement({
    required String title,
    required String body,
    String category = 'general',
    bool pinned = false,
  }) async {
    publishedAnnouncementTitle = title;
  }

  bool duplicateVisitorError = false;
  VisitorLogItem? lastCreatedVisitor;

  @override
  Future<VisitorLogItem> createVisitor({
    required String visitorName,
    required String visitorPhone,
    required String purpose,
    required String unitNumber,
    String hostName = '',
    DateTime? expectedAt,
    String vehicleNumber = '',
    String notes = '',
  }) async {
    if (duplicateVisitorError) {
      throw Exception('An active visitor pass (VSR402) already exists for this phone number and apartment');
    }
    lastCreatedVisitor = VisitorLogItem(
      id: 'v-new',
      visitorName: visitorName,
      visitorPhone: visitorPhone,
      purpose: purpose,
      vehicleNumber: vehicleNumber,
      unitNumber: unitNumber,
      hostName: hostName,
      passCode: 'NEW402',
      status: 'approved',
      entryType: 'pre_approved',
      notes: notes,
    );
    return lastCreatedVisitor!;
  }

  @override
  Future<VisitorHistoryPage> getVisitorHistory({
    String? search,
    String? visitorName,
    String? visitorPhone,
    String? unitNumber,
    String? status,
    String? purpose,
    String? startDate,
    String? endDate,
    String sortBy = 'createdAt',
    String sortOrder = 'desc',
    int page = 1,
    int limit = 10,
  }) async {
    if (visitorName == 'NoMatch') {
      return const VisitorHistoryPage(
        items: [],
        pagination: VisitorPagination(total: 0, page: 1, limit: 10, totalPages: 1),
        summary: VisitorHistorySummary(),
      );
    }
    final all = await getVisitors();
    return VisitorHistoryPage(
      items: all,
      pagination: VisitorPagination(
        total: 12,
        page: page,
        limit: limit,
        totalPages: 2,
        hasNextPage: page == 1,
        hasPrevPage: page > 1,
      ),
      summary: const VisitorHistorySummary(
        total: 12,
        checkedOut: 5,
        avgDurationMinutes: 45,
      ),
    );
  }

  @override
  Future<QrPassData> generateQrPass(String visitorId) async {
    return QrPassData(
      visitorId: visitorId,
      passCode: 'MNT204',
      qrToken: 'a' * 64,
      qrData: 'visora://pass?code=MNT204&token=${'a' * 64}',
      qrExpiresAt: '2026-12-29T10:00:00.000Z',
    );
  }

  @override
  Future<VisitorLogItem> verifyPassCode(String codeOrQrToken) async {
    if (codeOrQrToken == 'EXPIRED') {
      throw Exception('Visitor pass has expired');
    }
    return const VisitorLogItem(
      id: '3',
      visitorName: 'Suresh Electrician',
      visitorPhone: '+91 98333 44556',
      purpose: 'maintenance',
      vehicleNumber: '',
      unitNumber: 'B-105',
      passCode: 'MNT204',
      status: 'checked_in',
      entryType: 'pre_approved',
      notes: '',
    );
  }

  String? startedShiftId;
  String? updatedDutyStatus;

  @override
  Future<List<GuardShiftItem>> getGuardShifts() async {
    return const [
      GuardShiftItem(
        id: 'shift-1',
        gateLocation: 'Gate 2',
        shiftType: 'morning',
        status: 'scheduled',
        startTime: '2026-12-28T06:00:00Z',
        endTime: '2026-12-28T14:00:00Z',
      ),
    ];
  }

  @override
  Future<void> updateGuardShiftStatus(String shiftId, String status) async {
    startedShiftId = '$shiftId:$status';
  }

  @override
  Future<VisoraUser> updateMyDutyStatus(String dutyStatus) async {
    updatedDutyStatus = dutyStatus;
    return VisoraUser(
      id: _demoGuard.id,
      name: _demoGuard.name,
      email: _demoGuard.email,
      role: _demoGuard.role,
      unitNumber: _demoGuard.unitNumber,
      block: _demoGuard.block,
      dutyStatus: dutyStatus,
      assignedGate: _demoGuard.assignedGate,
    );
  }

  bool failSosNetwork = false;
  SosAlertItem? lastSosAlert;

  @override
  Future<SosAlertItem> triggerSos({
    required String emergencyType,
    String notes = '',
    bool permissionGranted = false,
    double? latitude,
    double? longitude,
    String addressLabel = '',
  }) async {
    if (failSosNetwork) {
      throw Exception('Network error: unable to reach emergency responders');
    }
    lastSosAlert = SosAlertItem(
      id: 'sos-1',
      reporterName: _demoGuard.name,
      reporterRole: _demoGuard.role,
      unitNumber: _demoGuard.unitNumber,
      emergencyType: emergencyType,
      notes: notes,
      status: 'active',
      locationGranted: permissionGranted,
      addressLabel: addressLabel,
      recipientCount: 3,
    );
    return lastSosAlert!;
  }

  IncidentItem? lastReportedIncident;

  @override
  Future<IncidentItem> createIncident({
    required String title,
    required String description,
    required String category,
    required String severity,
    required String location,
    String? visitorRef,
    String photoUrl = '',
  }) async {
    lastReportedIncident = IncidentItem(
      id: 'inc-1',
      title: title,
      description: description,
      category: category,
      severity: severity,
      location: location,
    );
    return lastReportedIncident!;
  }

  int fakeUnreadCount = 1;
  bool markedAllRead = false;
  NotificationPreferences? updatedPrefs;

  @override
  Future<NotificationFeed> getNotifications() async {
    return NotificationFeed(
      unreadCount: fakeUnreadCount,
      items: [
        NotificationItem(
          id: 'n1',
          type: 'visitor_arrival',
          title: 'Visitor Arrived: Rohan Kapoor',
          message: 'Rohan Kapoor checked in for unit A-402.',
          isRead: fakeUnreadCount == 0,
        ),
      ],
    );
  }

  @override
  Future<void> markAllNotificationsRead() async {
    markedAllRead = true;
    fakeUnreadCount = 0;
  }

  @override
  Future<VisoraUser> updateNotificationPreferences(NotificationPreferences prefs) async {
    updatedPrefs = prefs;
    return VisoraUser(
      id: _demoGuard.id,
      name: _demoGuard.name,
      email: _demoGuard.email,
      role: _demoGuard.role,
      unitNumber: _demoGuard.unitNumber,
      block: _demoGuard.block,
      notificationPreferences: prefs,
    );
  }

  DirectoryPrivacy? savedDirectoryPrivacy;

  @override
  Future<DirectoryPage> getResidentDirectory({
    String search = '',
    String block = '',
    int page = 1,
    int limit = 10,
  }) async {
    final all = [
      const DirectoryEntry(
        id: 'd1',
        name: 'Aarav Sharma',
        unitNumber: 'A-101',
        block: 'Block A',
        phone: '+91 98111 10001',
      ),
      const DirectoryEntry(
        id: 'd2',
        name: 'Diya Patel',
        unitNumber: 'A-202',
        block: 'Block A',
      ),
    ];
    final filtered = search.trim().isEmpty
        ? all
        : all.where((e) => e.name.toLowerCase().contains(search.toLowerCase()) || e.unitNumber.contains(search)).toList();

    return DirectoryPage(
      items: filtered,
      pagination: VisitorPagination(
        total: filtered.length,
        page: page,
        limit: limit,
        totalPages: 1,
      ),
    );
  }

  @override
  Future<VisoraUser> updateDirectoryPrivacy(DirectoryPrivacy privacy) async {
    savedDirectoryPrivacy = privacy;
    return VisoraUser(
      id: 'r1',
      name: 'Priya Nair',
      email: 'resident@visora.app',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
      directoryPrivacy: privacy,
    );
  }

  final List<ComplaintItem> _complaints = [
    const ComplaintItem(
      id: 'c1',
      referenceNumber: 'CMP-100100',
      title: 'Corridor Light Flickering',
      description: '4th floor corridor light needs replacement.',
      category: 'maintenance',
      status: 'in_progress',
      adminResponse: 'Electrician scheduled for tomorrow.',
    ),
  ];

  @override
  Future<List<ComplaintItem>> getComplaints({String search = ''}) async =>
      List<ComplaintItem>.from(_complaints);

  @override
  Future<ComplaintItem> submitComplaint({
    required String type,
    required String title,
    required String description,
    required String category,
    String imageUrl = '',
  }) async {
    final item = ComplaintItem(
      id: 'c2',
      referenceNumber: 'CMP-200200',
      type: type,
      title: title,
      description: description,
      category: category,
      status: 'open',
    );
    _complaints.insert(0, item);
    return item;
  }

  final List<HelpRequestItem> _helpRequests = [
    const HelpRequestItem(
      id: 'h1',
      referenceNumber: 'HLP-111222',
      kind: 'request',
      title: 'Need Step Ladder',
      description: 'Borrowing a 6ft ladder for 30 minutes.',
      category: 'tools_lending',
      unitNumber: 'A-402',
      availability: 'Today 6 PM',
      status: 'open',
      creatorId: 'r1',
    ),
  ];

  @override
  Future<List<HelpRequestItem>> getHelpRequests() async =>
      List<HelpRequestItem>.from(_helpRequests);

  @override
  Future<HelpRequestItem> createHelpRequest({
    required String kind,
    required String title,
    required String description,
    required String category,
    required String availability,
  }) async {
    final created = HelpRequestItem(
      id: 'h2',
      referenceNumber: 'HLP-333444',
      kind: kind,
      title: title,
      description: description,
      category: category,
      unitNumber: 'A-402',
      availability: availability,
      status: 'open',
      creatorId: 'r1',
    );
    _helpRequests.insert(0, created);
    return created;
  }

  @override
  Future<HelpRequestItem> respondToHelpRequest(String id, String message) async {
    final idx = _helpRequests.indexWhere((e) => e.id == id);
    final old = _helpRequests[idx];
    final updated = HelpRequestItem(
      id: old.id,
      referenceNumber: old.referenceNumber,
      kind: old.kind,
      title: old.title,
      description: old.description,
      category: old.category,
      unitNumber: old.unitNumber,
      availability: old.availability,
      status: 'in_progress',
      creatorId: old.creatorId,
      responses: [
        HelpResponseItem(responderName: 'Diya Patel', unitNumber: 'A-202', message: message),
      ],
    );
    _helpRequests[idx] = updated;
    return updated;
  }

  @override
  Future<HelpRequestItem> updateHelpRequestStatus(String id, String status) async {
    final idx = _helpRequests.indexWhere((e) => e.id == id);
    final old = _helpRequests[idx];
    final updated = HelpRequestItem(
      id: old.id,
      referenceNumber: old.referenceNumber,
      kind: old.kind,
      title: old.title,
      description: old.description,
      category: old.category,
      unitNumber: old.unitNumber,
      availability: old.availability,
      status: status,
      creatorId: old.creatorId,
      responses: old.responses,
    );
    _helpRequests[idx] = updated;
    return updated;
  }

  final List<ParkingSlotItem> _parkingSlots = [
    const ParkingSlotItem(
      id: 'ps1',
      slotCode: 'V-01',
      zone: 'Visitor Bay',
      slotType: 'visitor',
      status: 'available',
    ),
    const ParkingSlotItem(
      id: 'ps2',
      slotCode: 'V-02',
      zone: 'Visitor Bay',
      slotType: 'visitor',
      status: 'occupied',
      vehicleNumber: 'KA01AB9999',
      ownerType: 'visitor',
    ),
  ];

  @override
  Future<ParkingSlotsPage> getParkingSlots() async {
    final free = _parkingSlots.where((s) => s.status == 'available').length;
    return ParkingSlotsPage(
      slots: List<ParkingSlotItem>.from(_parkingSlots),
      summary: ParkingSummary(
        total: _parkingSlots.length,
        available: free,
        occupied: _parkingSlots.length - free,
      ),
    );
  }

  @override
  Future<void> allocateParkingSlot({
    required String slotId,
    required String vehicleNumber,
    required String ownerType,
    String unitNumber = '',
  }) async {
    if (vehicleNumber == 'KA01AB9999') {
      throw Exception('Vehicle KA01AB9999 is already parked in an active slot');
    }
    final idx = _parkingSlots.indexWhere((s) => s.id == slotId);
    final old = _parkingSlots[idx];
    _parkingSlots[idx] = ParkingSlotItem(
      id: old.id,
      slotCode: old.slotCode,
      zone: old.zone,
      slotType: old.slotType,
      status: 'occupied',
      vehicleNumber: vehicleNumber,
      ownerType: ownerType,
      unitNumber: unitNumber,
    );
  }

  @override
  Future<void> releaseParkingSlot(String slotId) async {
    final idx = _parkingSlots.indexWhere((s) => s.id == slotId);
    final old = _parkingSlots[idx];
    _parkingSlots[idx] = ParkingSlotItem(
      id: old.id,
      slotCode: old.slotCode,
      zone: old.zone,
      slotType: old.slotType,
      status: 'available',
    );
  }

  String? lastExportedReport;

  @override
  Future<ReportSummary> getReportSummary({String? startDate, String? endDate}) async {
    return const ReportSummary(
      visitors: VisitorReportStats(
        total: 12,
        checkedIn: 3,
        checkedOut: 8,
        pending: 1,
        avgDurationMinutes: 42,
      ),
      parking: ParkingReportStats(total: 6, active: 2, released: 4),
      incidents: ModuleCountStats(total: 2, open: 1, resolved: 1),
      complaints: ModuleCountStats(total: 4, open: 1, resolved: 3),
    );
  }

  @override
  Future<String> exportReport({
    required String module,
    required String format,
    String? startDate,
    String? endDate,
  }) async {
    lastExportedReport = '$module:$format';
    return 'Exported $module ($format) — 256 bytes';
  }

  @override
  Future<GlobalSearchPage> globalSearch({
    required String query,
    String module = 'all',
    String sortBy = 'relevance',
    int page = 1,
    int limit = 10,
  }) async {
    if (query.trim().isEmpty) {
      return const GlobalSearchPage(
        items: [],
        pagination: VisitorPagination(total: 0, page: 1, limit: 10, totalPages: 1),
        suggestions: ['guest', 'A-402', 'maintenance'],
      );
    }
    if (query.trim() == 'NoMatch999') {
      return const GlobalSearchPage(
        items: [],
        pagination: VisitorPagination(total: 0, page: 1, limit: 10, totalPages: 1),
      );
    }
    return const GlobalSearchPage(
      items: [
        SearchResultItem(
          id: 's1',
          module: 'visitors',
          title: 'Rohan Kapoor',
          subtitle: 'Unit A-402 • guest • Pass VSR402',
          status: 'checked_in',
        ),
        SearchResultItem(
          id: 's2',
          module: 'announcements',
          title: 'Water Tank Maintenance',
          subtitle: 'Announcement • maintenance',
          status: 'active',
        ),
      ],
      pagination: VisitorPagination(total: 2, page: 1, limit: 10, totalPages: 1),
    );
  }

  bool failSyncOnNetwork = false;
  final List<SyncQueueItem> _syncQueue = [
    const SyncQueueItem(
      id: 'q1',
      operationType: 'create_visitor',
      payload: {'visitorName': 'Offline Guest'},
      idempotencyKey: 'offline-key-1',
      createdAt: '2026-12-29T04:00:00Z',
    ),
    const SyncQueueItem(
      id: 'q2',
      operationType: 'update_visitor_status',
      payload: {'id': 'v1', 'status': 'denied'},
      idempotencyKey: 'offline-key-2',
      status: 'conflict',
      lastError: 'Sync conflict: visitor already approved on server',
      attempts: 1,
      createdAt: '2026-12-29T04:01:00Z',
    ),
  ];

  @override
  Future<List<SyncQueueItem>> getSyncQueue() async => List<SyncQueueItem>.from(_syncQueue);

  @override
  Future<void> dismissSyncItem(String id) async {
    _syncQueue.removeWhere((e) => e.id == id);
  }

  @override
  Future<SyncRunSummary> syncPendingQueue() async {
    if (failSyncOnNetwork) {
      final idx = _syncQueue.indexWhere((e) => e.id == 'q1');
      if (idx != -1) {
        _syncQueue[idx] = _syncQueue[idx].copyWith(
          attempts: _syncQueue[idx].attempts + 1,
          status: 'failed',
          lastError: 'Network unreachable',
        );
      }
      return const SyncRunSummary(syncedCount: 0, conflictCount: 1, failedCount: 1);
    }
    _syncQueue.removeWhere((e) => e.id == 'q1');
    return const SyncRunSummary(syncedCount: 1, conflictCount: 1, failedCount: 0);
  }

  @override
  Future<List<VisitorLogItem>> getVisitors() async {
    return const [
      VisitorLogItem(
        id: '1',
        visitorName: 'Rohan Kapoor',
        visitorPhone: '+91 98111 22334',
        purpose: 'guest',
        vehicleNumber: 'KA01MJ4821',
        unitNumber: 'A-402',
        hostName: 'Priya Nair',
        passCode: 'VSR402',
        status: 'checked_in',
        entryType: 'pre_approved',
        notes: 'Family dinner guest',
        durationMinutes: 45,
      ),
      VisitorLogItem(
        id: '2',
        visitorName: 'BlueDart Express',
        visitorPhone: '+91 98222 33445',
        purpose: 'delivery',
        vehicleNumber: '',
        unitNumber: 'A-402',
        passCode: 'DLV889',
        status: 'pending',
        entryType: 'walk_in',
        notes: 'Parcel at Main Gate',
      ),
      VisitorLogItem(
        id: '3',
        visitorName: 'Suresh Electrician',
        visitorPhone: '+91 98333 44556',
        purpose: 'maintenance',
        vehicleNumber: '',
        unitNumber: 'B-105',
        passCode: 'MNT204',
        status: 'approved',
        entryType: 'pre_approved',
        notes: '',
      ),
    ];
  }
}

const _demoGuard = VisoraUser(
  id: 'u1',
  name: 'Vikram Singh',
  email: 'guard@visora.app',
  role: 'guard',
  unitNumber: 'GATE-1',
  block: 'Main Gate',
);

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('LoginScreen validates inputs and toggles light/dark theme', (tester) async {
    await tester.pumpWidget(VisoraApp(apiService: FakeApiService()));
    await tester.pumpAndSettle();

    expect(find.text('Visora'), findsOneWidget);
    expect(find.text('Sign In'), findsNWidgets(2)); // SegmentedButton + FilledButton

    await tester.enterText(find.byType(TextFormField).first, 'invalid-email');
    await tester.enterText(find.byType(TextFormField).last, '123');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid email address'), findsOneWidget);
    expect(find.text('Password must be at least 6 characters'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.dark_mode_rounded));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.light_mode_rounded), findsOneWidget);
  });

  testWidgets('Registration validates strong password rules, registers, and logs out',
      (tester) async {
    final api = FakeApiService();
    await tester.pumpWidget(VisoraApp(apiService: api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Create Account'));
    await tester.pumpAndSettle();

    expect(find.text('Register Account'), findsOneWidget);

    // Trigger empty & weak password validation
    await tester.enterText(find.widgetWithText(TextFormField, 'Full Name'), 'Ananya Rao');
    await tester.enterText(find.widgetWithText(TextFormField, 'Email Address'), 'ananya@visora.app');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'weak');
    await tester.enterText(find.widgetWithText(TextFormField, 'Confirm Password'), 'mismatch');
    await tester.ensureVisible(find.widgetWithText(FilledButton, 'Register Account'));
    await tester.tap(find.widgetWithText(FilledButton, 'Register Account'));
    await tester.pumpAndSettle();

    expect(find.text('Password must be at least 8 characters'), findsOneWidget);
    expect(find.text('Passwords do not match'), findsOneWidget);

    // Enter strong matching password and register
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'Visora@Strong1');
    await tester.enterText(find.widgetWithText(TextFormField, 'Confirm Password'), 'Visora@Strong1');
    await tester.ensureVisible(find.widgetWithText(FilledButton, 'Register Account'));
    await tester.tap(find.widgetWithText(FilledButton, 'Register Account'));
    await tester.pumpAndSettle();

    expect(find.text('My Home'), findsWidgets);

    // Navigate to Account tab and sign out
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign Out'));
    await tester.pumpAndSettle();

    expect(api.logoutCalled, isTrue);
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('Expired session clears token and returns to LoginScreen', (tester) async {
    final api = FakeApiService(initialToken: 'expired-token', throwOnGetMe: true);
    await tester.pumpWidget(VisoraApp(apiService: api));
    await tester.pumpAndSettle();

    expect(await api.getToken(), isNull);
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('HomeScreen renders without overflow on Phone (375x812)', (tester) async {
    tester.view.physicalSize = const Size(375, 812);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: FakeApiService(),
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.byType(NavigationRail), findsNothing);
    await tester.drag(find.byType(ListView), const Offset(0, -550));
    await tester.pumpAndSettle();
    expect(find.text('BlueDart Express'), findsOneWidget);
  });

  testWidgets('HomeScreen renders NavigationRail on Tablet (768x1024) and Desktop (1280x800)',
      (tester) async {
    for (final size in const [Size(768, 1024), Size(1280, 800)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        MaterialApp(
          theme: VisoraTheme.dark(),
          home: HomeScreen(
            user: _demoGuard,
            apiService: FakeApiService(),
            onLogout: () {},
            themeMode: ThemeMode.dark,
            onToggleTheme: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(NavigationRail), findsOneWidget);
      expect(find.byType(NavigationBar), findsNothing);
      expect(find.text('Inside Now'), findsOneWidget);
    }
    tester.view.reset();
  });

  testWidgets('ForgotPasswordDialog shows delivery error and completes password reset',
      (tester) async {
    final api = FakeApiService()..failForgotPassword = true;
    await tester.pumpWidget(VisoraApp(apiService: api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Forgot Password?'));
    await tester.pumpAndSettle();

    expect(find.text('Forgot Password'), findsOneWidget);
    await tester.tap(find.text('Send Reset Link'));
    await tester.pumpAndSettle();

    expect(find.text('Unable to deliver password reset email right now.'), findsOneWidget);

    api.failForgotPassword = false;
    await tester.tap(find.text('Send Reset Link'));
    await tester.pumpAndSettle();

    expect(find.text('Enter Reset Token'), findsOneWidget);
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Reset Token from Email'),
      'valid-token-123',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'New Strong Password'),
      'Visora@NewPass2',
    );
    await tester.tap(find.text('Reset Password'));
    await tester.pumpAndSettle();

    expect(
      find.text('Password reset successfully. Please sign in with your new password.'),
      findsOneWidget,
    );
  });

  testWidgets('EditProfileDialog validates inputs and updates user state across app',
      (tester) async {
    VisoraUser currentUser = _demoGuard;
    final api = FakeApiService();

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: StatefulBuilder(
          builder: (context, setState) => HomeScreen(
            user: currentUser,
            apiService: api,
            onLogout: () {},
            themeMode: ThemeMode.light,
            onToggleTheme: () {},
            onUserUpdated: (updated) => setState(() => currentUser = updated),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Edit Profile'));
    await tester.pumpAndSettle();

    // Invalid short name and invalid phone
    await tester.enterText(find.widgetWithText(TextFormField, 'Full Name'), 'A');
    await tester.enterText(find.widgetWithText(TextFormField, 'Phone Number'), 'bad');
    await tester.tap(find.text('Save Changes'));
    await tester.pumpAndSettle();

    expect(find.text('Name must be at least 2 characters'), findsOneWidget);
    expect(find.text('Enter a valid phone number (7-20 digits)'), findsOneWidget);

    // Valid update
    await tester.enterText(find.widgetWithText(TextFormField, 'Full Name'), 'Vikram S. Rao');
    await tester.enterText(find.widgetWithText(TextFormField, 'Phone Number'), '+91 98765 00002');
    await tester.enterText(find.widgetWithText(TextFormField, 'Guard Badge Number'), 'GRD-900');
    await tester.tap(find.text('Save Changes'));
    await tester.pumpAndSettle();

    expect(find.text('Vikram S. Rao'), findsOneWidget);
    expect(find.text('Badge: GRD-900'), findsOneWidget);
  });

  testWidgets('Resident, Guard, and Admin personalized dashboards & error/empty states work',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    // 1. Resident dashboard
    const resident = VisoraUser(
      id: 'r1',
      name: 'Priya Nair',
      email: 'resident@visora.app',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
    );
    final api = FakeApiService()..failDashboard = true;

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: resident,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Error state + Retry
    expect(find.text('Network error loading dashboard'), findsOneWidget);
    api.failDashboard = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    expect(find.text('My Home'), findsWidgets);
    expect(find.text('Pre-Approve'), findsOneWidget);
    expect(find.text('Water Tank Maintenance'), findsOneWidget);

    // 2. Admin dashboard + Publish announcement + Resolve alert
    const admin = VisoraUser(
      id: 'a1',
      name: 'Aarav Mehta',
      email: 'admin@visora.app',
      role: 'admin',
      unitNumber: 'HQ',
      block: 'Admin',
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: admin,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Command'), findsWidgets);
    await tester.tap(find.text('Resolve').first);
    await tester.pumpAndSettle();
    expect(api.resolvedAlertId, 'al1');

    await tester.tap(find.text('Publish'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Title'), 'AGM Notice');
    await tester.enterText(find.widgetWithText(TextFormField, 'Message'), 'Saturday 5 PM');
    await tester.tap(find.widgetWithText(FilledButton, 'Publish'));
    await tester.pumpAndSettle();
    expect(api.publishedAnnouncementTitle, 'AGM Notice');
  });

  testWidgets('CreateVisitorDialog validates empty/invalid inputs, shows duplicate error, and submits valid pass',
      (tester) async {
    tester.view.physicalSize = const Size(900, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService()..duplicateVisitorError = true;
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Log Walk-In'));
    await tester.pumpAndSettle();

    // Invalid empty/short inputs & invalid vehicle
    await tester.enterText(find.widgetWithText(TextFormField, 'Vehicle Number (Optional)'), '!');
    await tester.tap(find.text('Create Pass'));
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid visitor name'), findsOneWidget);
    expect(find.text('Enter a valid phone number'), findsOneWidget);
    expect(find.text('Enter a valid vehicle number (3-20 chars)'), findsOneWidget);

    // Fill valid inputs -> triggers duplicate 409 banner
    await tester.enterText(find.widgetWithText(TextFormField, 'Visitor Name'), 'Arjun Mehta');
    await tester.enterText(find.widgetWithText(TextFormField, 'Phone Number'), '+91 98444 55667');
    await tester.enterText(find.widgetWithText(TextFormField, 'Apartment / Unit'), 'A-402');
    await tester.enterText(find.widgetWithText(TextFormField, 'Host Name'), 'Priya Nair');
    await tester.enterText(find.widgetWithText(TextFormField, 'Vehicle Number (Optional)'), 'KA01AB1234');
    await tester.tap(find.text('Create Pass'));
    await tester.pumpAndSettle();

    expect(
      find.text('An active visitor pass (VSR402) already exists for this phone number and apartment'),
      findsOneWidget,
    );

    // Clear duplicate flag -> valid submission succeeds
    api.duplicateVisitorError = false;
    await tester.tap(find.text('Create Pass'));
    await tester.pumpAndSettle();

    expect(api.lastCreatedVisitor?.visitorName, 'Arjun Mehta');
    expect(api.lastCreatedVisitor?.hostName, 'Priya Nair');
    expect(find.text('Pass NEW402 created for Arjun Mehta'), findsOneWidget);
  });

  testWidgets('VisitorHistoryView displays durations, pagination, and empty filter state',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open History tab
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.history_outlined),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Visitor History'), findsOneWidget);
    expect(find.text('Duration: 45m'), findsOneWidget);

    await tester.drag(find.byType(ListView), const Offset(0, -600));
    await tester.pumpAndSettle();
    expect(find.text('Page 1 of 2 (12 total)'), findsOneWidget);

    // Go to Page 2
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();
    expect(find.text('Page 2 of 2 (12 total)'), findsOneWidget);

    // Scroll back up to filter with no results -> Empty state
    await tester.drag(find.byType(ListView), const Offset(0, 600));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, 'Visitor Name'), 'NoMatch');
    await tester.tap(find.text('Apply Filters'));
    await tester.pumpAndSettle();

    expect(find.text('No visitor history found'), findsOneWidget);
  });

  testWidgets('QrPassDialog renders QR pass and VerifyPassDialog handles valid/expired passes',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Scroll to approved visitor card and open QR pass
    await tester.drag(find.byType(ListView), const Offset(0, -750));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Show QR').first);
    await tester.pumpAndSettle();
    expect(find.text('Gate QR Pass • Suresh Electrician'), findsOneWidget);
    expect(find.text('Pass Code: MNT204'), findsOneWidget);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();

    // Open Verify Gate Pass dialog as guard
    await tester.tap(find.byIcon(Icons.qr_code_scanner_rounded));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextFormField, 'Pass Code or QR Payload'), 'EXPIRED');
    await tester.tap(find.text('Verify & Check In'));
    await tester.pumpAndSettle();
    expect(find.text('Visitor pass has expired'), findsOneWidget);

    await tester.enterText(
      find.widgetWithText(TextFormField, 'Pass Code or QR Payload'),
      'visora://pass?code=MNT204&token=${'a' * 64}',
    );
    await tester.tap(find.text('Verify & Check In'));
    await tester.pumpAndSettle();
    expect(find.text('Checked in Suresh Electrician (B-105)'), findsOneWidget);
  });

  testWidgets('Guard HomeScreen displays assigned shifts and duty status controls',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    VisoraUser guard = _demoGuard;
    final api = FakeApiService();

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: StatefulBuilder(
          builder: (context, setState) => HomeScreen(
            user: guard,
            apiService: api,
            onLogout: () {},
            themeMode: ThemeMode.light,
            onToggleTheme: () {},
            onUserUpdated: (u) => setState(() => guard = u),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Guard Duty • Main Gate'), findsOneWidget);
    expect(find.text('Gate 2 (morning)'), findsOneWidget);

    await tester.tap(find.text('On Duty'));
    await tester.pumpAndSettle();
    expect(api.updatedDutyStatus, 'on_duty');

    await tester.tap(find.text('Start Shift'));
    await tester.pumpAndSettle();
    expect(api.startedShiftId, 'shift-1:active');
  });

  testWidgets('SosDialog enforces confirmation, handles network failure, and delivers SOS alert',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService()..failSosNetwork = true;
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.sos_rounded));
    await tester.pumpAndSettle();

    expect(find.text('Emergency SOS'), findsOneWidget);

    // Clicking Send SOS without confirmation shows error
    await tester.tap(find.text('Send SOS'));
    await tester.pumpAndSettle();
    expect(find.text('Please confirm this is a real emergency before sending.'), findsOneWidget);

    // Confirm and test network failure banner
    await tester.tap(find.byType(CheckboxListTile));
    await tester.tap(find.text('Send SOS'));
    await tester.pumpAndSettle();
    expect(find.text('Network error: unable to reach emergency responders'), findsOneWidget);

    // Retry when network recovers
    api.failSosNetwork = false;
    await tester.tap(find.text('Send SOS'));
    await tester.pumpAndSettle();

    expect(api.lastSosAlert?.recipientCount, 3);
    expect(find.text('SOS (SECURITY) sent to 3 responder(s)'), findsOneWidget);
  });

  testWidgets('ReportIncidentDialog validates fields and submits security incident',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.report_problem_outlined));
    await tester.pumpAndSettle();

    expect(find.text('Report Security Incident'), findsOneWidget);

    await tester.tap(find.text('Submit Report'));
    await tester.pumpAndSettle();
    expect(find.text('Title must be at least 3 characters'), findsOneWidget);
    expect(find.text('Description must be at least 5 characters'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextFormField, 'Incident Title'), 'Gate Tailgating');
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Description'),
      'Unverified scooter entered behind resident vehicle.',
    );
    await tester.tap(find.text('Submit Report'));
    await tester.pumpAndSettle();

    expect(api.lastReportedIncident?.title, 'Gate Tailgating');
    expect(find.text('Incident "Gate Tailgating" reported'), findsOneWidget);
  });

  testWidgets('NotificationsDialog displays unread count, marks all read, and updates preferences',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pumpAndSettle();

    expect(find.text('Notifications (1)'), findsOneWidget);
    expect(find.text('Visitor Arrived: Rohan Kapoor'), findsOneWidget);

    await tester.tap(find.text('Mark All Read'));
    await tester.pumpAndSettle();
    expect(api.markedAllRead, isTrue);
    expect(find.text('Notifications (0)'), findsOneWidget);

    // Switch to preferences
    await tester.tap(find.byIcon(Icons.tune_rounded));
    await tester.pumpAndSettle();
    expect(find.text('Notification Preferences'), findsOneWidget);

    await tester.tap(find.text('Push Notifications'));
    await tester.pumpAndSettle();
    expect(api.updatedPrefs?.push, isTrue);
  });

  testWidgets('ResidentDirectoryView searches residents, protects private fields, and updates privacy',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    VisoraUser resident = const VisoraUser(
      id: 'r1',
      name: 'Priya Nair',
      email: 'resident@visora.app',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
    );
    final api = FakeApiService();

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: StatefulBuilder(
          builder: (context, setState) => HomeScreen(
            user: resident,
            apiService: api,
            onLogout: () {},
            themeMode: ThemeMode.light,
            onToggleTheme: () {},
            onUserUpdated: (u) => setState(() => resident = u),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Directory tab
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.contacts_outlined),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Neighbourhood Directory'), findsOneWidget);
    expect(find.text('Aarav Sharma'), findsOneWidget);
    expect(find.text('Phone: +91 98111 10001'), findsOneWidget);
    expect(find.text('Diya Patel'), findsOneWidget);
    expect(find.text('Contact details private'), findsOneWidget);

    // Search for Diya
    await tester.enterText(
      find.widgetWithText(TextField, 'Search resident name, apartment, or block...'),
      'Diya',
    );
    await tester.tap(find.text('Search'));
    await tester.pumpAndSettle();

    expect(find.text('Diya Patel'), findsOneWidget);
    expect(find.text('Aarav Sharma'), findsNothing);

    // Open Privacy settings and toggle Share Phone
    await tester.tap(find.text('Privacy'));
    await tester.pumpAndSettle();
    expect(find.text('Directory Privacy Settings'), findsOneWidget);

    await tester.tap(find.text('Share Phone Number'));
    await tester.tap(find.text('Save Privacy'));
    await tester.pumpAndSettle();

    expect(api.savedDirectoryPrivacy?.showPhone, isTrue);
  });

  testWidgets('Announcements section supports search, category filters, and attachments',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    const resident = VisoraUser(
      id: 'r1',
      name: 'Priya Nair',
      email: 'resident@visora.app',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: resident,
          apiService: FakeApiService(),
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Water Tank Maintenance'), findsOneWidget);
    expect(find.text('Attachments: schedule.pdf'), findsOneWidget);
    expect(find.text('Diwali Cultural Night'), findsOneWidget);

    await tester.enterText(
      find.widgetWithText(TextField, 'Search announcements...'),
      'Diwali',
    );
    await tester.pumpAndSettle();

    expect(find.text('Diwali Cultural Night'), findsOneWidget);
    expect(find.text('Water Tank Maintenance'), findsNothing);
  });

  testWidgets('ComplaintsDialog displays reference numbers, validates, and submits complaint',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Account tab -> Complaints & Feedback
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Complaints & Feedback'));
    await tester.pumpAndSettle();

    expect(find.text('CMP-100100 • Corridor Light Flickering'), findsOneWidget);
    expect(find.text('Admin: Electrician scheduled for tomorrow.'), findsOneWidget);

    // Switch to New form
    await tester.tap(find.text('New'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Submit'));
    await tester.pumpAndSettle();
    expect(find.text('Title must be at least 3 characters'), findsOneWidget);
    expect(find.text('Description must be at least 5 characters'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextFormField, 'Title'), 'Elevator Noise');
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Description'),
      'Lift B makes loud rattling sound.',
    );
    await tester.tap(find.text('Submit'));
    await tester.pumpAndSettle();

    expect(find.text('CMP-200200 • Elevator Noise'), findsOneWidget);
  });

  testWidgets('HelpRequestsDialog supports posting, responding, and completing requests',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    const resident = VisoraUser(
      id: 'r1',
      name: 'Priya Nair',
      email: 'resident@visora.app',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
    );
    final api = FakeApiService();

    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: resident,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Account tab -> Community Help
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Community Help'));
    await tester.pumpAndSettle();

    expect(find.text('HLP-111222 • Need Step Ladder'), findsOneWidget);

    // Respond to request
    await tester.tap(find.text('Respond'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, 'Your message'), 'I can lend mine!');
    await tester.tap(find.text('Send'));
    await tester.pumpAndSettle();

    expect(find.text('Latest response (Diya Patel): I can lend mine!'), findsOneWidget);

    // Mark completed as owner
    await tester.tap(find.text('Mark Completed'));
    await tester.pumpAndSettle();
    expect(find.textContaining('COMPLETED'), findsOneWidget);

    // Post a new help offer
    await tester.tap(find.text('New Post'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Title'), 'Grocery Run Offer');
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Description'),
      'Heading to supermarket, happy to pick up items.',
    );
    await tester.tap(find.text('Post'));
    await tester.pumpAndSettle();

    expect(find.text('HLP-333444 • Grocery Run Offer'), findsOneWidget);
  });

  testWidgets('ParkingDialog displays slot availability, blocks duplicate vehicle, allocates, and releases',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Account tab -> Parking
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Parking'));
    await tester.pumpAndSettle();

    expect(find.text('Parking Slots (1 / 2 free)'), findsOneWidget);
    expect(find.text('V-01 • Visitor Bay'), findsOneWidget);
    expect(find.text('Occupied by KA01AB9999'), findsOneWidget);

    // Attempt duplicate vehicle allocation on V-01
    await tester.tap(find.text('Park'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Vehicle Number (e.g. KA01AB1234)'),
      'KA01AB9999',
    );
    await tester.tap(find.text('Allocate'));
    await tester.pumpAndSettle();
    expect(find.text('Vehicle KA01AB9999 is already parked in an active slot'), findsOneWidget);

    // Allocate a valid vehicle
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Vehicle Number (e.g. KA01AB1234)'),
      'KA01CD5678',
    );
    await tester.tap(find.text('Allocate'));
    await tester.pumpAndSettle();
    expect(find.text('Parking Slots (0 / 2 free)'), findsOneWidget);

    // Release V-02
    await tester.tap(find.text('Release').last);
    await tester.pumpAndSettle();
    expect(find.text('Parking Slots (1 / 2 free)'), findsOneWidget);
  });

  testWidgets('ReportsDialog displays statistics, filters by date, and exports CSV/PDF',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Account tab -> Reports
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Reports'));
    await tester.pumpAndSettle();

    expect(find.text('Reports & Analytics'), findsOneWidget);
    expect(find.text('Visitor Activity & Approvals'), findsOneWidget);
    expect(find.text('Total: 12 • In: 3 • Out: 8 • Avg Stay: 42m'), findsOneWidget);
    expect(find.text('Security Incidents'), findsOneWidget);

    // Export CSV and PDF
    await tester.tap(find.text('Export CSV').first);
    await tester.pumpAndSettle();
    expect(api.lastExportedReport, 'visitors:csv');
    expect(find.text('Exported visitors (csv) — 256 bytes'), findsOneWidget);

    await tester.tap(find.text('Export PDF').first);
    await tester.pumpAndSettle();
    expect(api.lastExportedReport, 'visitors:pdf');
  });

  testWidgets('GlobalSearchDialog shows suggestions, searches across modules, and handles empty results',
      (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService();
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.manage_search_rounded));
    await tester.pumpAndSettle();

    expect(find.text('Global Search'), findsOneWidget);
    expect(find.text('guest'), findsOneWidget);

    // Tap suggestion chip -> runs search
    await tester.tap(find.text('guest'));
    await tester.pumpAndSettle();
    expect(find.text('Rohan Kapoor'), findsOneWidget);
    expect(find.text('Water Tank Maintenance'), findsOneWidget);

    // Search with no results
    await tester.enterText(
      find.widgetWithText(TextField, 'Search visitors, notices, complaints...'),
      'NoMatch999',
    );
    await tester.tap(find.text('Go'));
    await tester.pumpAndSettle();
    expect(find.text('No matching records'), findsOneWidget);
  });

  testWidgets('OfflineStorageService persists queue without duplicates and SyncQueueDialog handles retry & conflicts',
      (tester) async {
    // 1. Verify OfflineStorageService persistence & deduplication
    final storage = OfflineStorageService();
    await storage.cacheDashboardJson({
      'stats': {'insideNow': 2, 'pendingApproval': 1, 'todayTotal': 5, 'checkedOut': 2},
    });
    final cached = await storage.getCachedDashboardJson();
    expect(cached?['stats']['insideNow'], 2);

    await storage.enqueue(
      operationType: 'create_visitor',
      payload: {'visitorName': 'Guest One'},
      customKey: 'dedup-key-1',
    );
    await storage.enqueue(
      operationType: 'create_visitor',
      payload: {'visitorName': 'Guest One'},
      customKey: 'dedup-key-1',
    );
    final persisted = await storage.getQueue();
    expect(persisted.length, 1);

    // 2. Verify SyncQueueDialog UI for failed sync, reconnection retry, and conflict dismissal
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final api = FakeApiService()..failSyncOnNetwork = true;
    await tester.pumpWidget(
      MaterialApp(
        theme: VisoraTheme.light(),
        home: HomeScreen(
          user: _demoGuard,
          apiService: api,
          onLogout: () {},
          themeMode: ThemeMode.light,
          onToggleTheme: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Account tab -> Offline Sync
    await tester.tap(
      find.descendant(
        of: find.byType(NavigationRail),
        matching: find.byIcon(Icons.person_outline_rounded),
      ),
    );
    await tester.pumpAndSettle();

    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Offline Sync'));
    await tester.pumpAndSettle();

    expect(find.text('Offline Sync Queue (2)'), findsOneWidget);

    // Sync while offline -> 1 failed, 1 conflict preserved (no data loss)
    await tester.tap(find.text('Sync Now'));
    await tester.pumpAndSettle();
    expect(find.text('Synced: 0 • Conflicts: 1 • Failed: 1'), findsOneWidget);

    // Reconnect and retry -> pending/failed item syncs cleanly
    api.failSyncOnNetwork = false;
    await tester.tap(find.text('Sync Now'));
    await tester.pumpAndSettle();
    expect(find.text('Synced: 1 • Conflicts: 1 • Failed: 0'), findsOneWidget);
    expect(find.text('Offline Sync Queue (1)'), findsOneWidget);
  });
}
