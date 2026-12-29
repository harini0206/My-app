class ParkingSlotItem {
  final String id;
  final String slotCode;
  final String zone;
  final String slotType;
  final String status;
  final String vehicleNumber;
  final String ownerType;
  final String unitNumber;

  const ParkingSlotItem({
    required this.id,
    required this.slotCode,
    this.zone = 'Visitor Bay',
    this.slotType = 'visitor',
    this.status = 'available',
    this.vehicleNumber = '',
    this.ownerType = '',
    this.unitNumber = '',
  });

  factory ParkingSlotItem.fromJson(Map<String, dynamic> json) {
    final vehicle = (json['currentVehicle'] as Map<String, dynamic>?) ?? const {};
    return ParkingSlotItem(
      id: (json['_id'] ?? '').toString(),
      slotCode: (json['slotCode'] ?? '').toString(),
      zone: (json['zone'] ?? 'Visitor Bay').toString(),
      slotType: (json['slotType'] ?? 'visitor').toString(),
      status: (json['status'] ?? 'available').toString(),
      vehicleNumber: (vehicle['vehicleNumber'] ?? '').toString(),
      ownerType: (vehicle['ownerType'] ?? '').toString(),
      unitNumber: (vehicle['unitNumber'] ?? '').toString(),
    );
  }
}

class ParkingSummary {
  final int total;
  final int available;
  final int occupied;

  const ParkingSummary({this.total = 0, this.available = 0, this.occupied = 0});

  factory ParkingSummary.fromJson(Map<String, dynamic> json) {
    return ParkingSummary(
      total: (json['total'] as num?)?.toInt() ?? 0,
      available: (json['available'] as num?)?.toInt() ?? 0,
      occupied: (json['occupied'] as num?)?.toInt() ?? 0,
    );
  }
}

class ParkingSlotsPage {
  final List<ParkingSlotItem> slots;
  final ParkingSummary summary;

  const ParkingSlotsPage({
    this.slots = const [],
    this.summary = const ParkingSummary(),
  });
}
