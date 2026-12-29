import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/complaint_model.dart';
import '../models/dashboard_model.dart';
import '../models/directory_model.dart';
import '../models/guard_model.dart';
import '../models/help_request_model.dart';
import '../models/incident_model.dart';
import '../models/notification_model.dart';
import '../models/parking_model.dart';
import '../models/report_model.dart';
import '../models/search_model.dart';
import '../models/sos_model.dart';
import '../models/user_model.dart';
import '../models/visitor_model.dart';
import 'offline_sync_service.dart';

class ApiService {
  static const _tokenKey = 'visora_jwt_token';
  final FlutterSecureStorage _secureStorage;
  final OfflineStorageService offlineStorage;

  ApiService({
    FlutterSecureStorage? secureStorage,
    OfflineStorageService? offlineStorage,
  })  : _secureStorage = secureStorage ?? const FlutterSecureStorage(),
        offlineStorage = offlineStorage ?? OfflineStorageService();

  Future<String?> getToken() async {
    return _secureStorage.read(key: _tokenKey);
  }

  Future<void> saveToken(String token) async {
    await _secureStorage.write(key: _tokenKey, value: token);
  }

  Future<void> clearToken() async {
    await _secureStorage.delete(key: _tokenKey);
  }

  Future<Map<String, String>> _headers() async {
    final token = await getToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Future<VisoraUser> login(String email, String password) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );

    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Login failed');
    }

    await saveToken(body['token'] as String);
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<VisoraUser> register({
    required String name,
    required String email,
    required String password,
    String role = 'resident',
    String unitNumber = '',
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'name': name,
        'email': email,
        'password': password,
        'role': role,
        'unitNumber': unitNumber,
      }),
    );

    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Registration failed');
    }

    await saveToken(body['token'] as String);
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<String> forgotPassword(String email) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/forgot-password'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Unable to request password reset');
    }
    return (body['message'] ?? 'Reset link sent').toString();
  }

  Future<String> resetPassword({required String token, required String password}) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/reset-password'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'token': token, 'password': password}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Password reset failed');
    }
    return (body['message'] ?? 'Password reset successfully').toString();
  }

  Future<String> verifyEmail(String token) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/verify-email'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'token': token}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Email verification failed');
    }
    return (body['message'] ?? 'Email verified successfully').toString();
  }

  Future<String> resendVerification(String email) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/auth/resend-verification'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Unable to resend verification email');
    }
    return (body['message'] ?? 'Verification link sent').toString();
  }

  Future<void> logout() async {
    try {
      final token = await getToken();
      if (token != null) {
        await http.post(
          Uri.parse('${ApiConfig.baseUrl}/auth/logout'),
          headers: await _headers(),
        );
      }
    } catch (_) {
      // Always clear local token even if server is unreachable
    } finally {
      await clearToken();
    }
  }

  Future<VisoraUser> getMe() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/auth/me'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode == 401) {
      await clearToken();
      throw Exception(body['message'] ?? 'Session expired. Please sign in again.');
    }
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Session expired');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<VisoraUser> updateProfile({
    required String name,
    required String phone,
    required String unitNumber,
    required String block,
    required String emergencyContact,
    String badgeNumber = '',
    String avatarUrl = '',
  }) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/users/profile'),
      headers: await _headers(),
      body: jsonEncode({
        'name': name,
        'phone': phone,
        'unitNumber': unitNumber,
        'block': block,
        'emergencyContact': emergencyContact,
        'badgeNumber': badgeNumber,
        'avatarUrl': avatarUrl,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Profile update failed');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<VisoraUser> uploadAvatar(List<int> bytes, String filename) async {
    final request = http.MultipartRequest(
      'POST',
      Uri.parse('${ApiConfig.baseUrl}/users/profile/avatar'),
    );
    final token = await getToken();
    if (token != null) {
      request.headers['Authorization'] = 'Bearer $token';
    }
    request.files.add(
      http.MultipartFile.fromBytes('avatar', bytes, filename: filename),
    );
    final streamed = await request.send();
    final response = await http.Response.fromStream(streamed);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Photo upload failed');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<DashboardData> getDashboard() async {
    try {
      final response = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/dashboard'),
        headers: await _headers(),
      );
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 401) {
        await clearToken();
        throw Exception('Session expired. Please sign in again.');
      }
      if (response.statusCode != 200 || body['success'] != true) {
        throw Exception(body['message'] ?? 'Failed to load dashboard');
      }
      final dataMap = body['data'] as Map<String, dynamic>;
      await offlineStorage.cacheDashboardJson(dataMap);
      return DashboardData.fromJson(dataMap);
    } on http.ClientException {
      final cached = await offlineStorage.getCachedDashboardJson();
      if (cached != null) return DashboardData.fromJson(cached);
      throw Exception('Offline: no cached dashboard available');
    } catch (e) {
      if (e.toString().contains('SocketException') || e.toString().contains('Failed host lookup')) {
        final cached = await offlineStorage.getCachedDashboardJson();
        if (cached != null) return DashboardData.fromJson(cached);
      }
      rethrow;
    }
  }

  Future<List<AnnouncementItem>> getAnnouncements({
    String search = '',
    String category = 'all',
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/announcements').replace(
      queryParameters: {
        if (search.trim().isNotEmpty) 'search': search.trim(),
        if (category != 'all') 'category': category,
      },
    );
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load announcements');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => AnnouncementItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> createAnnouncement({
    required String title,
    required String body,
    String category = 'general',
    bool pinned = false,
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/announcements'),
      headers: await _headers(),
      body: jsonEncode({
        'title': title,
        'body': body,
        'category': category,
        'pinned': pinned,
      }),
    );
    final resBody = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || resBody['success'] != true) {
      throw Exception(resBody['message'] ?? 'Failed to publish announcement');
    }
  }

  Future<void> resolveAlert(String alertId) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/alerts/$alertId/resolve'),
      headers: await _headers(),
    );
    final resBody = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || resBody['success'] != true) {
      throw Exception(resBody['message'] ?? 'Failed to resolve alert');
    }
  }

  Future<List<VisitorLogItem>> getVisitors() async {
    final page = await getVisitorHistory(limit: 50);
    return page.items;
  }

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
    final queryParams = <String, String>{
      'page': '$page',
      'limit': '$limit',
      'sortBy': sortBy,
      'sortOrder': sortOrder,
      if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
      if (visitorName != null && visitorName.trim().isNotEmpty) 'visitorName': visitorName.trim(),
      if (visitorPhone != null && visitorPhone.trim().isNotEmpty) 'visitorPhone': visitorPhone.trim(),
      if (unitNumber != null && unitNumber.trim().isNotEmpty) 'unitNumber': unitNumber.trim(),
      if (status != null && status != 'all') 'status': status,
      if (purpose != null && purpose != 'all') 'purpose': purpose,
      if (startDate != null && startDate.isNotEmpty) 'startDate': startDate,
      if (endDate != null && endDate.isNotEmpty) 'endDate': endDate,
    };

    final uri = Uri.parse('${ApiConfig.baseUrl}/visitors')
        .replace(queryParameters: queryParams);
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode == 401) {
      await clearToken();
      throw Exception('Session expired. Please sign in again.');
    }
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load visitor history');
    }

    final list = (body['data'] as List<dynamic>? ?? const [])
        .map((e) => VisitorLogItem.fromJson(e as Map<String, dynamic>))
        .toList();
    return VisitorHistoryPage(
      items: list,
      pagination: VisitorPagination.fromJson(
        (body['pagination'] as Map<String, dynamic>?) ?? const {},
      ),
      summary: VisitorHistorySummary.fromJson(
        (body['summary'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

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
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/visitors'),
      headers: await _headers(),
      body: jsonEncode({
        'visitorName': visitorName,
        'visitorPhone': visitorPhone,
        'purpose': purpose,
        'unitNumber': unitNumber,
        'hostName': hostName,
        if (expectedAt != null) 'expectedAt': expectedAt.toUtc().toIso8601String(),
        'vehicleNumber': vehicleNumber,
        'notes': notes,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to create visitor pass');
    }
    return VisitorLogItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<QrPassData> generateQrPass(String visitorId) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/visitors/$visitorId/qr'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Unable to generate QR pass');
    }
    return QrPassData.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<VisitorLogItem> verifyPassCode(String codeOrQrToken) async {
    final trimmed = codeOrQrToken.trim();
    final isQr = trimmed.startsWith('visora://') || trimmed.length >= 32;
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/visitors/verify-pass'),
      headers: await _headers(),
      body: jsonEncode({
        if (isQr) 'qrToken': trimmed else 'passCode': trimmed,
        'autoCheckIn': true,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Invalid or expired visitor pass');
    }
    return VisitorLogItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<void> updateVisitorStatus(String id, String status) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/visitors/$id/status'),
      headers: await _headers(),
      body: jsonEncode({'status': status}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Status update failed');
    }
  }

  Future<List<GuardShiftItem>> getGuardShifts() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/guards/shifts'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load shifts');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => GuardShiftItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> updateGuardShiftStatus(String shiftId, String status) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/guards/shifts/$shiftId/status'),
      headers: await _headers(),
      body: jsonEncode({'status': status}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update shift status');
    }
  }

  Future<VisoraUser> updateMyDutyStatus(String dutyStatus) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/guards/duty'),
      headers: await _headers(),
      body: jsonEncode({'dutyStatus': dutyStatus}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update duty status');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<List<GuardActivityItem>> getGuardActivities() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/guards/activities'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load guard activities');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => GuardActivityItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<SosAlertItem> triggerSos({
    required String emergencyType,
    String notes = '',
    bool permissionGranted = false,
    double? latitude,
    double? longitude,
    String addressLabel = '',
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/sos'),
      headers: await _headers(),
      body: jsonEncode({
        'emergencyType': emergencyType,
        'notes': notes,
        'location': {
          'permissionGranted': permissionGranted,
          if (permissionGranted && latitude != null) 'latitude': latitude,
          if (permissionGranted && longitude != null) 'longitude': longitude,
          'addressLabel': addressLabel,
        },
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to send emergency SOS');
    }
    return SosAlertItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<List<SosAlertItem>> getSosHistory() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/sos'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load SOS history');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => SosAlertItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> updateSosStatus(String id, String status) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/sos/$id/status'),
      headers: await _headers(),
      body: jsonEncode({'status': status}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update SOS status');
    }
  }

  Future<List<IncidentItem>> getIncidents() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/incidents'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load incidents');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => IncidentItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<IncidentItem> createIncident({
    required String title,
    required String description,
    required String category,
    required String severity,
    required String location,
    String? visitorRef,
    String photoUrl = '',
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/incidents'),
      headers: await _headers(),
      body: jsonEncode({
        'title': title,
        'description': description,
        'category': category,
        'severity': severity,
        'location': location,
        if (visitorRef != null && visitorRef.isNotEmpty) 'visitorRef': visitorRef,
        if (photoUrl.isNotEmpty) 'photoUrl': photoUrl,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to report incident');
    }
    return IncidentItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<NotificationFeed> getNotifications() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/notifications'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load notifications');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return NotificationFeed(
      items: list
          .map((e) => NotificationItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      unreadCount: (body['unreadCount'] as num?)?.toInt() ?? 0,
    );
  }

  Future<void> markNotificationRead(String id) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/notifications/$id/read'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to mark notification read');
    }
  }

  Future<void> markAllNotificationsRead() async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/notifications/read-all'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to mark all notifications read');
    }
  }

  Future<VisoraUser> updateNotificationPreferences(NotificationPreferences prefs) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/notifications/preferences'),
      headers: await _headers(),
      body: jsonEncode({
        'inApp': prefs.inApp,
        'email': prefs.email,
        'push': prefs.push,
        'visitorUpdates': prefs.visitorUpdates,
        'emergencyAlerts': prefs.emergencyAlerts,
        'securityIncidents': prefs.securityIncidents,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update preferences');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<DirectoryPage> getResidentDirectory({
    String search = '',
    String block = '',
    int page = 1,
    int limit = 10,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/users/directory').replace(
      queryParameters: {
        'page': '$page',
        'limit': '$limit',
        if (search.trim().isNotEmpty) 'search': search.trim(),
        if (block.trim().isNotEmpty) 'block': block.trim(),
      },
    );
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load resident directory');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return DirectoryPage(
      items: list
          .map((e) => DirectoryEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      pagination: VisitorPagination.fromJson(
        (body['pagination'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<VisoraUser> updateDirectoryPrivacy(DirectoryPrivacy privacy) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/users/directory/privacy'),
      headers: await _headers(),
      body: jsonEncode({
        'listed': privacy.listed,
        'showPhone': privacy.showPhone,
        'showEmail': privacy.showEmail,
        'showBlock': privacy.showBlock,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update directory privacy');
    }
    return VisoraUser.fromJson(body['user'] as Map<String, dynamic>);
  }

  Future<List<ComplaintItem>> getComplaints({String search = ''}) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/complaints').replace(
      queryParameters: {
        if (search.trim().isNotEmpty) 'search': search.trim(),
      },
    );
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load complaints');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => ComplaintItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<ComplaintItem> submitComplaint({
    required String type,
    required String title,
    required String description,
    required String category,
    String imageUrl = '',
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/complaints'),
      headers: await _headers(),
      body: jsonEncode({
        'type': type,
        'title': title,
        'description': description,
        'category': category,
        if (imageUrl.isNotEmpty) 'imageUrl': imageUrl,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to submit complaint');
    }
    return ComplaintItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<List<HelpRequestItem>> getHelpRequests() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/help-requests'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load help requests');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => HelpRequestItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<HelpRequestItem> createHelpRequest({
    required String kind,
    required String title,
    required String description,
    required String category,
    required String availability,
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/help-requests'),
      headers: await _headers(),
      body: jsonEncode({
        'kind': kind,
        'title': title,
        'description': description,
        'category': category,
        'availability': availability,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to create help request');
    }
    return HelpRequestItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<HelpRequestItem> respondToHelpRequest(String id, String message) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/help-requests/$id/respond'),
      headers: await _headers(),
      body: jsonEncode({'message': message}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to send response');
    }
    return HelpRequestItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<HelpRequestItem> updateHelpRequestStatus(String id, String status) async {
    final response = await http.patch(
      Uri.parse('${ApiConfig.baseUrl}/help-requests/$id/status'),
      headers: await _headers(),
      body: jsonEncode({'status': status}),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to update status');
    }
    return HelpRequestItem.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<ParkingSlotsPage> getParkingSlots() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/parking/slots'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load parking slots');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    return ParkingSlotsPage(
      slots: list
          .map((e) => ParkingSlotItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      summary: ParkingSummary.fromJson(
        (body['summary'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> allocateParkingSlot({
    required String slotId,
    required String vehicleNumber,
    required String ownerType,
    String unitNumber = '',
  }) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/parking/allocate'),
      headers: await _headers(),
      body: jsonEncode({
        'slotId': slotId,
        'vehicleNumber': vehicleNumber,
        'ownerType': ownerType,
        'unitNumber': unitNumber,
      }),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to allocate parking slot');
    }
  }

  Future<void> releaseParkingSlot(String slotId) async {
    final response = await http.post(
      Uri.parse('${ApiConfig.baseUrl}/parking/release/$slotId'),
      headers: await _headers(),
    );
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to release parking slot');
    }
  }

  Future<ReportSummary> getReportSummary({String? startDate, String? endDate}) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/reports/summary').replace(
      queryParameters: {
        if (startDate != null && startDate.isNotEmpty) 'startDate': startDate,
        if (endDate != null && endDate.isNotEmpty) 'endDate': endDate,
      },
    );
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Failed to load report summary');
    }
    return ReportSummary.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<String> exportReport({
    required String module,
    required String format,
    String? startDate,
    String? endDate,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/reports/export').replace(
      queryParameters: {
        'module': module,
        'format': format,
        if (startDate != null && startDate.isNotEmpty) 'startDate': startDate,
        if (endDate != null && endDate.isNotEmpty) 'endDate': endDate,
      },
    );
    final response = await http.get(uri, headers: await _headers());
    if (response.statusCode != 200) {
      final body = jsonDecode(response.body) as Map<String, dynamic>;
      throw Exception(body['message'] ?? 'Export failed');
    }
    return 'Exported $module ($format) — ${response.bodyBytes.length} bytes';
  }

  Future<GlobalSearchPage> globalSearch({
    required String query,
    String module = 'all',
    String sortBy = 'relevance',
    int page = 1,
    int limit = 10,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/search').replace(
      queryParameters: {
        'q': query.trim(),
        'module': module,
        'sortBy': sortBy,
        'page': '$page',
        'limit': '$limit',
      },
    );
    final response = await http.get(uri, headers: await _headers());
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200 || body['success'] != true) {
      throw Exception(body['message'] ?? 'Search failed');
    }
    final list = body['data'] as List<dynamic>? ?? const [];
    final suggestions = (body['suggestions'] as List<dynamic>? ?? const [])
        .map((e) => e.toString())
        .toList();
    return GlobalSearchPage(
      items: list
          .map((e) => SearchResultItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      pagination: VisitorPagination.fromJson(
        (body['pagination'] as Map<String, dynamic>?) ?? const {},
      ),
      suggestions: suggestions,
    );
  }

  Future<List<SyncQueueItem>> getSyncQueue() => offlineStorage.getQueue();

  Future<void> dismissSyncItem(String id) => offlineStorage.removeItem(id);

  Future<SyncRunSummary> syncPendingQueue() async {
    final queue = await offlineStorage.getQueue();
    int synced = 0;
    int conflicts = 0;
    int failed = 0;

    for (final item in queue) {
      if (item.status == 'conflict') {
        conflicts += 1;
        continue;
      }

      try {
        final headers = {
          ...(await _headers()),
          'X-Idempotency-Key': item.idempotencyKey,
        };

        late http.Response response;
        if (item.operationType == 'create_visitor') {
          response = await http.post(
            Uri.parse('${ApiConfig.baseUrl}/visitors'),
            headers: headers,
            body: jsonEncode(item.payload),
          );
        } else if (item.operationType == 'update_visitor_status') {
          final id = item.payload['id'];
          response = await http.patch(
            Uri.parse('${ApiConfig.baseUrl}/visitors/$id/status'),
            headers: headers,
            body: jsonEncode({
              'status': item.payload['status'],
              if (item.payload['expectedUpdatedAt'] != null)
                'expectedUpdatedAt': item.payload['expectedUpdatedAt'],
            }),
          );
        } else if (item.operationType == 'submit_complaint') {
          response = await http.post(
            Uri.parse('${ApiConfig.baseUrl}/complaints'),
            headers: headers,
            body: jsonEncode(item.payload),
          );
        } else {
          await offlineStorage.removeItem(item.id);
          continue;
        }

        if (response.statusCode >= 200 && response.statusCode < 300) {
          await offlineStorage.removeItem(item.id);
          synced += 1;
        } else if (response.statusCode == 409) {
          final body = jsonDecode(response.body) as Map<String, dynamic>;
          await offlineStorage.updateItem(
            item.copyWith(
              attempts: item.attempts + 1,
              status: 'conflict',
              lastError: (body['message'] ?? 'Sync conflict detected').toString(),
            ),
          );
          conflicts += 1;
        } else {
          final body = jsonDecode(response.body) as Map<String, dynamic>;
          await offlineStorage.updateItem(
            item.copyWith(
              attempts: item.attempts + 1,
              status: 'failed',
              lastError: (body['message'] ?? 'Server rejected operation').toString(),
            ),
          );
          failed += 1;
        }
      } catch (e) {
        await offlineStorage.updateItem(
          item.copyWith(
            attempts: item.attempts + 1,
            status: 'failed',
            lastError: e.toString().replaceFirst('Exception: ', ''),
          ),
        );
        failed += 1;
      }
    }

    return SyncRunSummary(
      syncedCount: synced,
      conflictCount: conflicts,
      failedCount: failed,
    );
  }
}
