import 'directory_model.dart';
import 'notification_model.dart';

class VisoraUser {
  final String id;
  final String name;
  final String email;
  final String role;
  final String phone;
  final String unitNumber;
  final String block;
  final String avatarUrl;
  final String emergencyContact;
  final String badgeNumber;
  final String dutyStatus;
  final String assignedGate;
  final bool isEmailVerified;
  final NotificationPreferences notificationPreferences;
  final DirectoryPrivacy directoryPrivacy;

  const VisoraUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.phone = '',
    required this.unitNumber,
    required this.block,
    this.avatarUrl = '',
    this.emergencyContact = '',
    this.badgeNumber = '',
    this.dutyStatus = 'off_duty',
    this.assignedGate = 'Main Gate',
    this.isEmailVerified = false,
    this.notificationPreferences = const NotificationPreferences(),
    this.directoryPrivacy = const DirectoryPrivacy(),
  });

  factory VisoraUser.fromJson(Map<String, dynamic> json) {
    return VisoraUser(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      role: (json['role'] ?? 'resident').toString(),
      phone: (json['phone'] ?? '').toString(),
      unitNumber: (json['unitNumber'] ?? '').toString(),
      block: (json['block'] ?? '').toString(),
      avatarUrl: (json['avatarUrl'] ?? '').toString(),
      emergencyContact: (json['emergencyContact'] ?? '').toString(),
      badgeNumber: (json['badgeNumber'] ?? '').toString(),
      dutyStatus: (json['dutyStatus'] ?? 'off_duty').toString(),
      assignedGate: (json['assignedGate'] ?? 'Main Gate').toString(),
      isEmailVerified: json['isEmailVerified'] == true,
      notificationPreferences: NotificationPreferences.fromJson(
        (json['notificationPreferences'] as Map<String, dynamic>?) ?? const {},
      ),
      directoryPrivacy: DirectoryPrivacy.fromJson(
        (json['directoryPrivacy'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}
