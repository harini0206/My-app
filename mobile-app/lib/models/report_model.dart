class VisitorReportStats {
  final int total;
  final int checkedIn;
  final int checkedOut;
  final int pending;
  final int avgDurationMinutes;

  const VisitorReportStats({
    this.total = 0,
    this.checkedIn = 0,
    this.checkedOut = 0,
    this.pending = 0,
    this.avgDurationMinutes = 0,
  });

  factory VisitorReportStats.fromJson(Map<String, dynamic> json) {
    return VisitorReportStats(
      total: (json['total'] as num?)?.toInt() ?? 0,
      checkedIn: (json['checkedIn'] as num?)?.toInt() ?? 0,
      checkedOut: (json['checkedOut'] as num?)?.toInt() ?? 0,
      pending: (json['pending'] as num?)?.toInt() ?? 0,
      avgDurationMinutes: (json['avgDurationMinutes'] as num?)?.toInt() ?? 0,
    );
  }
}

class ModuleCountStats {
  final int total;
  final int open;
  final int resolved;

  const ModuleCountStats({this.total = 0, this.open = 0, this.resolved = 0});

  factory ModuleCountStats.fromJson(Map<String, dynamic> json) {
    return ModuleCountStats(
      total: (json['total'] as num?)?.toInt() ?? 0,
      open: (json['open'] as num?)?.toInt() ?? 0,
      resolved: (json['resolved'] as num?)?.toInt() ?? 0,
    );
  }
}

class ParkingReportStats {
  final int total;
  final int active;
  final int released;

  const ParkingReportStats({this.total = 0, this.active = 0, this.released = 0});

  factory ParkingReportStats.fromJson(Map<String, dynamic> json) {
    return ParkingReportStats(
      total: (json['total'] as num?)?.toInt() ?? 0,
      active: (json['active'] as num?)?.toInt() ?? 0,
      released: (json['released'] as num?)?.toInt() ?? 0,
    );
  }
}

class ReportSummary {
  final VisitorReportStats visitors;
  final ParkingReportStats parking;
  final ModuleCountStats? incidents;
  final ModuleCountStats? complaints;

  const ReportSummary({
    this.visitors = const VisitorReportStats(),
    this.parking = const ParkingReportStats(),
    this.incidents,
    this.complaints,
  });

  factory ReportSummary.fromJson(Map<String, dynamic> json) {
    return ReportSummary(
      visitors: VisitorReportStats.fromJson(
        (json['visitors'] as Map<String, dynamic>?) ?? const {},
      ),
      parking: ParkingReportStats.fromJson(
        (json['parking'] as Map<String, dynamic>?) ?? const {},
      ),
      incidents: json['incidents'] is Map<String, dynamic>
          ? ModuleCountStats.fromJson(json['incidents'] as Map<String, dynamic>)
          : null,
      complaints: json['complaints'] is Map<String, dynamic>
          ? ModuleCountStats.fromJson(json['complaints'] as Map<String, dynamic>)
          : null,
    );
  }
}
