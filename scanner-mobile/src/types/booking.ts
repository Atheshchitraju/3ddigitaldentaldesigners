export interface BookingPatient {
  id: string;
  name: string;
  clinicPatientId: string;
  scanType:
    | "CROWN & BRIDGE"
    | "IMPLANT"
    | "ALIGNER SCAN"
    | "DENTURE"
    | "NOT SURE / OTHER";
}

export interface ScannerBookingData {
  // Location
  latitude: number;
  longitude: number;
  clinicAddress: string;
  city: string;
  scannerId: string;
  scannerDistance: number;

  // Clinic visit details
  clinicName: string;
  entrance: string;
  landmark: string;
  doctorName: string;
  phone: string;
  state: string;
  pincode: string;

  // Patients
  patients: BookingPatient[];

  // Visit
  bookingDate: string;
  bookingTime: string;
  durationHours: number;

  // Pricing
  price: number;
}

export interface Booking {
  _id: string;
  bookingId?: string;
  clinicId?: string;
  clinicName: string;
  clinicAddress: string;
  doctorName?: string;
  city?: string;
  phone: string;
  scannerId?: string;
  scannerLocation?: string;
  operatorName?: string;
  operatorPhone?: string;
  bookingDate: string;
  bookingTime: string;
  priority?: "Normal" | "Emergency";
  status?: "Pending" | "Assigned" | "On The Way" | "Reached" | "Completed" | "Cancelled";
  eta?: number;
  distance?: number;
  isRegistered?: boolean;
  clinicLatitude?: number;
  clinicLongitude?: number;
  createdAt?: string;
  updatedAt?: string;
}