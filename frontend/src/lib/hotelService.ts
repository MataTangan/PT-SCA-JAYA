"use client";

import { useEffect, useState } from "react";
import {
  SEEDED_PASSWORD,
  clearAuthSession,
  fetchSupabaseProfileSession,
  findSeededAccountByEmail,
  getAuthSession,
  isAdminRole,
  isCustomerRole,
  isSuperAdminRole,
  isValidRoleSlug,
  setAuthSession,
  type AuthSession,
  type RoleSlug,
} from "./rbac";
import { getSupabaseClient } from "./supabaseClient";

export type ReservationStatus = "pending" | "confirmed" | "checked_in" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "paid";
export type PaymentMethod = "cash" | "bank_transfer" | "credit_card" | "debit_card" | "ewallet";
export type OccupancyStatus = "available" | "reserved" | "occupied";
export type HousekeepingStatus = "clean" | "dirty" | "cleaning";
export type HousekeepingTaskType =
  | "checkout_clean"
  | "stayover_clean"
  | "deep_clean"
  | "inspection";

export interface FacilityItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: "hotel" | "room";
  icon: string;
  isActive: boolean;
  image?: string;
}

export interface RoomTypeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  capacity: number;
  sizeSqm: number;
  bedType: string;
  ratePerNight: number;
  currency: string;
  facilities: string[];
  image: string;
  tag: string;
  isActive: boolean;
}

export interface RoomUnitItem {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  roomTypeCode: string;
  roomTypeName: string;
  floor: number;
  notes: string | null;
  occupancyStatus: OccupancyStatus;
  housekeepingStatus: HousekeepingStatus;
  isActive: boolean;
}

export interface RoomAllocationItem {
  allocationId: string;
  roomId: string;
  roomNumber: string;
  floor: number;
  occupancyStatus: OccupancyStatus;
  housekeepingStatus: HousekeepingStatus;
}

export type AdditionalServiceCategory =
  | "dining"
  | "wellness"
  | "event"
  | "transport"
  | "comfort";
export type ServicePricingUnit = "per_stay" | "per_night" | "per_guest" | "per_event";

export interface AdditionalServiceItem {
  id: string;
  code: string;
  name: string;
  category: AdditionalServiceCategory;
  description: string;
  price: number;
  pricingUnit: ServicePricingUnit;
  currency: string;
  image?: string;
  isActive: boolean;
}

export interface ReservationServiceItem {
  id: string;
  reservationId: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: AdditionalServiceCategory;
  pricingUnit: ServicePricingUnit;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface SelectedServiceInput {
  serviceId: string;
  quantity: number;
}

export interface PaymentRecordItem {
  id: string;
  reservationId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod | null;
  paidAt: string | null;
  notes: string | null;
  proofPath?: string | null;
}

export interface ReservationItem {
  id: string;
  reservationCode: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomTypeId: string;
  roomTypeName: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  roomCount: number;
  adults: number;
  children: number;
  specialRequests: string | null;
  status: ReservationStatus;
  ratePerNight: number;
  servicesTotal: number;
  totalAmount: number;
  currency: string;
  createdAt: string;
  allocatedRooms: RoomAllocationItem[];
  additionalServices: ReservationServiceItem[];
  payment: PaymentRecordItem | null;
}

export interface HousekeepingTaskItem {
  id: string;
  roomId: string;
  roomNumber: string;
  roomTypeName: string;
  floor: number;
  occupancyStatus: OccupancyStatus;
  housekeepingStatus: HousekeepingStatus;
  reservationId: string | null;
  taskType: HousekeepingTaskType;
  status: HousekeepingStatus;
  assignedTo: string | null;
  assigneeName: string | null;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface UserAccountItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: RoleSlug;
  isActive: boolean;
}

export interface RoomTypeAvailabilityItem extends RoomTypeItem {
  availableRooms: number;
}

export interface OccupancyDayRow {
  date: string;
  occupied: number;
  reserved: number;
  available: number;
  occupancyPct: number;
}

export interface OccupancyReportData {
  from: string;
  to: string;
  days: number;
  totalRooms: number;
  occupiedRoomNights: number;
  availableRoomNights: number;
  occupancyRate: number;
  dailyRows: OccupancyDayRow[];
}

export interface RevenueReportData {
  from: string;
  to: string;
  reservationsCreated: number;
  grossReservationValue: number;
  paidAmount: number;
  unpaidAmount: number;
  transactions: ReservationItem[];
}

interface DemoUserRecord extends UserAccountItem {
  passwordHash?: string;
  password?: string;
}

interface DemoAllocationRecord {
  id: string;
  reservationId: string;
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  releasedAt: string | null;
  releaseReason: string | null;
}

interface DemoStoreState {
  roomTypes: RoomTypeItem[];
  facilities: FacilityItem[];
  additionalServices: AdditionalServiceItem[];
  rooms: RoomUnitItem[];
  users: DemoUserRecord[];
  reservations: Omit<
    ReservationItem,
    "guestName" | "guestEmail" | "guestPhone" | "roomTypeName" | "allocatedRooms" | "additionalServices" | "payment"
  >[];
  allocations: DemoAllocationRecord[];
  reservationServices: ReservationServiceItem[];
  payments: PaymentRecordItem[];
  tasks: Array<{
    id: string;
    roomId: string;
    reservationId: string | null;
    taskType: HousekeepingTaskType;
    status: HousekeepingStatus;
    assignedTo: string | null;
    notes: string | null;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
  }>;
  sequence: number;
}

const DEMO_STORE_KEY = "sca_jaya_hotel_demo_db_v1";
const DEMO_STORE_EVENT = "sca-hotel-db-change";

const ROOM_IMAGES: Record<string, string> = {
  standard: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1000&q=90",
  deluxe: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1000&q=90",
  suite: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1000&q=90",
};

const ROOM_TAGS: Record<string, string> = {
  standard: "ESSENTIAL COMFORT",
  deluxe: "MOST LOVED",
  suite: "EXCLUSIVE STAY",
};

const FACILITY_IMAGES: Record<string, string> = {
  restaurant: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900&q=85",
  swimming_pool: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=900&q=85",
  fitness_center: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&q=85",
  meeting_room: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&q=85",
};

const PAYMENT_PROOF_BUCKET = "payment-proofs";
const ROOM_IMAGES_BUCKET = "room-images";

export const PAYMENT_PROOF_MAX_BYTES = 2 * 1024 * 1024;
export const PAYMENT_PROOF_ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "application/pdf",
] as const;

export const ROOM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ROOM_IMAGE_ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

function sanitizeStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "upload";
}

export function validatePaymentProofFile(file: File): void {
  if (
    !(PAYMENT_PROOF_ALLOWED_TYPES as readonly string[]).includes(file.type)
  ) {
    throw new Error("Receipt file must be a PNG, JPG, or PDF document.");
  }
  if (file.size <= 0) {
    throw new Error("Selected receipt file is empty.");
  }
  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    throw new Error("Receipt file size must not exceed 2 MB.");
  }
}

export function validateRoomImageFile(file: File): void {
  if (!(ROOM_IMAGE_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Room image must be a PNG, JPG, or WEBP file.");
  }
  if (file.size <= 0) {
    throw new Error("Selected room image file is empty.");
  }
  if (file.size > ROOM_IMAGE_MAX_BYTES) {
    throw new Error("Room image size must not exceed 5 MB.");
  }
}

export async function uploadPaymentProof(reservationId: string, file: File): Promise<string> {
  validatePaymentProofFile(file);
  const objectPath = `${reservationId}/${Date.now()}-${sanitizeStorageFileName(file.name)}`;

  const client = getSupabaseClient();
  if (!client) {
    return objectPath;
  }

  const { error } = await client.storage.from(PAYMENT_PROOF_BUCKET).upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    throw new Error(resolveFriendlyError(error, "Unable to upload payment receipt."));
  }
  return objectPath;
}

export async function getPaymentProofSignedUrl(proofPath: string): Promise<string | null> {
  if (!proofPath || /^data:/i.test(proofPath)) {
    return null;
  }
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }
  const { data, error } = await client.storage
    .from(PAYMENT_PROOF_BUCKET)
    .createSignedUrl(proofPath, 300);
  if (error || !data?.signedUrl) {
    throw new Error(resolveFriendlyError(error, "Unable to load payment receipt."));
  }
  return data.signedUrl;
}

export async function uploadRoomTypeImage(roomTypeCode: string, file: File): Promise<string> {
  validateRoomImageFile(file);
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Room photo uploads require Supabase Storage configuration. Leave blank to use the default catalog image in demo mode.",
    );
  }
  const safeCode = sanitizeStorageFileName(roomTypeCode || "room");
  const objectPath = `${safeCode}/${Date.now()}-${sanitizeStorageFileName(file.name)}`;
  const { error } = await client.storage.from(ROOM_IMAGES_BUCKET).upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    throw new Error(resolveFriendlyError(error, "Unable to upload room image."));
  }
  const { data } = client.storage.from(ROOM_IMAGES_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function addDaysIso(baseDate: string, deltaDays: number): string {
  const date = new Date(`${baseDate}T00:00:00`);
  date.setDate(date.getDate() + deltaDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function diffNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00`).getTime();
  const end = new Date(`${checkOut}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatServicePricingUnit(unit: ServicePricingUnit): string {
  switch (unit) {
    case "per_night":
      return "/ night";
    case "per_guest":
      return "/ guest";
    case "per_event":
      return "/ event";
    default:
      return "/ stay";
  }
}

export function formatServiceCategoryLabel(category: AdditionalServiceCategory): string {
  switch (category) {
    case "dining":
      return "Dining";
    case "wellness":
      return "Spa & Wellness";
    case "event":
      return "Hall & Events";
    case "transport":
      return "Transport";
    case "comfort":
      return "Room Comfort";
  }
}

export function formatShortDate(date: string): string {
  if (!date) return "-";
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getRoomImageByCode(code: string): string {
  const normalized = code.trim().toLowerCase();
  if (normalized.includes("suite")) return ROOM_IMAGES.suite;
  if (normalized.includes("deluxe")) return ROOM_IMAGES.deluxe;
  return ROOM_IMAGES.standard;
}

function getRoomTagByCode(code: string): string {
  const normalized = code.trim().toLowerCase();
  if (normalized.includes("suite")) return ROOM_TAGS.suite;
  if (normalized.includes("deluxe")) return ROOM_TAGS.deluxe;
  return ROOM_TAGS.standard;
}

function createInitialDemoState(): DemoStoreState {
  const baseToday = todayIso();
  const nowIso = new Date().toISOString();

  const facilities: FacilityItem[] = [
    {
      id: "fac-restaurant",
      code: "restaurant",
      name: "Restaurant",
      description: "Enjoy a delightful dining experience with breakfast, lunch, and dinner.",
      category: "hotel",
      icon: "utensils",
      isActive: true,
      image: FACILITY_IMAGES.restaurant,
    },
    {
      id: "fac-pool",
      code: "swimming_pool",
      name: "Swimming Pool",
      description: "Unwind and refresh yourself in our outdoor swimming pool.",
      category: "hotel",
      icon: "waves",
      isActive: true,
      image: FACILITY_IMAGES.swimming_pool,
    },
    {
      id: "fac-fitness",
      code: "fitness_center",
      name: "Fitness Center",
      description: "Stay active with modern exercise equipment during your stay.",
      category: "hotel",
      icon: "dumbbell",
      isActive: true,
      image: FACILITY_IMAGES.fitness_center,
    },
    {
      id: "fac-meeting",
      code: "meeting_room",
      name: "Meeting Room",
      description: "Comfortable professional space for meetings and business events.",
      category: "hotel",
      icon: "presentation",
      isActive: true,
      image: FACILITY_IMAGES.meeting_room,
    },
    {
      id: "fac-parking",
      code: "parking_area",
      name: "Parking Area",
      description: "Dedicated parking space for hotel guests.",
      category: "hotel",
      icon: "car",
      isActive: true,
    },
    {
      id: "fac-frontdesk",
      code: "front_desk_24h",
      name: "24-Hour Front Desk",
      description: "Reception and concierge assistance around the clock.",
      category: "hotel",
      icon: "concierge-bell",
      isActive: true,
    },
  ];

  const roomTypes: RoomTypeItem[] = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      code: "standard",
      name: "Standard Room",
      description: "A simple, comfortable room for solo travellers and couples.",
      capacity: 2,
      sizeSqm: 24,
      bedType: "Twin",
      ratePerNight: 450000,
      currency: "IDR",
      facilities: ["Air Conditioning", "Television", "Wi-Fi", "Private Bathroom", "Work Desk", "Twin Beds"],
      image: ROOM_IMAGES.standard,
      tag: ROOM_TAGS.standard,
      isActive: true,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      code: "deluxe",
      name: "Deluxe Room",
      description: "A larger room with a seating area and a king-size bed.",
      capacity: 3,
      sizeSqm: 34,
      bedType: "King",
      ratePerNight: 750000,
      currency: "IDR",
      facilities: [
        "Air Conditioning",
        "Television",
        "Wi-Fi",
        "Private Bathroom",
        "Work Desk",
        "Seating Area",
        "King Bed",
      ],
      image: ROOM_IMAGES.deluxe,
      tag: ROOM_TAGS.deluxe,
      isActive: true,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      code: "suite",
      name: "Suite Room",
      description: "A premium suite with a separate living room.",
      capacity: 4,
      sizeSqm: 56,
      bedType: "King",
      ratePerNight: 1500000,
      currency: "IDR",
      facilities: [
        "Air Conditioning",
        "Television",
        "Wi-Fi",
        "Private Bathroom",
        "Work Desk",
        "Seating Area",
        "Separate Living Room",
        "King Bed",
      ],
      image: ROOM_IMAGES.suite,
      tag: ROOM_TAGS.suite,
      isActive: true,
    },
  ];

  const rooms: RoomUnitItem[] = [
    {
      id: "20000000-0000-4000-8000-000000000101",
      roomNumber: "101",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      roomTypeCode: "standard",
      roomTypeName: "Standard Room",
      floor: 1,
      notes: null,
      occupancyStatus: "available",
      housekeepingStatus: "clean",
      isActive: true,
    },
    {
      id: "20000000-0000-4000-8000-000000000102",
      roomNumber: "102",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      roomTypeCode: "standard",
      roomTypeName: "Standard Room",
      floor: 1,
      notes: "Deep clean scheduled",
      occupancyStatus: "available",
      housekeepingStatus: "dirty",
      isActive: true,
    },
    {
      id: "20000000-0000-4000-8000-000000000103",
      roomNumber: "103",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      roomTypeCode: "standard",
      roomTypeName: "Standard Room",
      floor: 1,
      notes: null,
      occupancyStatus: "available",
      housekeepingStatus: "clean",
      isActive: true,
    },
    {
      id: "20000000-0000-4000-8000-000000000201",
      roomNumber: "201",
      roomTypeId: "10000000-0000-4000-8000-000000000002",
      roomTypeCode: "deluxe",
      roomTypeName: "Deluxe Room",
      floor: 2,
      notes: null,
      occupancyStatus: "reserved",
      housekeepingStatus: "clean",
      isActive: true,
    },
    {
      id: "20000000-0000-4000-8000-000000000202",
      roomNumber: "202",
      roomTypeId: "10000000-0000-4000-8000-000000000002",
      roomTypeCode: "deluxe",
      roomTypeName: "Deluxe Room",
      floor: 2,
      notes: null,
      occupancyStatus: "occupied",
      housekeepingStatus: "clean",
      isActive: true,
    },
    {
      id: "20000000-0000-4000-8000-000000000301",
      roomNumber: "301",
      roomTypeId: "10000000-0000-4000-8000-000000000003",
      roomTypeCode: "suite",
      roomTypeName: "Suite Room",
      floor: 3,
      notes: null,
      occupancyStatus: "available",
      housekeepingStatus: "cleaning",
      isActive: true,
    },
  ];

  const users: DemoUserRecord[] = [
    {
      id: "22222222-2222-4222-8222-222222222204",
      fullName: "Hendra Wijaya",
      email: "superadmin@hotel-sca.test",
      phone: "081200000013",
      role: "superadmin",
      isActive: true,
    },
    {
      id: "22222222-2222-4222-8222-222222222203",
      fullName: "Dewi Anggraini",
      email: "admin@hotel-sca.test",
      phone: "081200000012",
      role: "admin",
      isActive: true,
    },
    {
      id: "22222222-2222-4222-8222-222222222201",
      fullName: "Raka Saputra",
      email: "receptionist@hotel-sca.test",
      phone: "081200000010",
      role: "receptionist",
      isActive: true,
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      fullName: "Sari Wulandari",
      email: "housekeeping@hotel-sca.test",
      phone: "081200000011",
      role: "housekeeping",
      isActive: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      fullName: "Nadia Kusuma",
      email: "user@hotel-sca.test",
      phone: "081200000004",
      role: "user",
      isActive: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111101",
      fullName: "Ayu Lestari",
      email: "guest1@hotel-sca.test",
      phone: "081200000001",
      role: "guest",
      isActive: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      fullName: "Bima Pratama",
      email: "guest2@hotel-sca.test",
      phone: "081200000002",
      role: "guest",
      isActive: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      fullName: "Citra Maharani",
      email: "guest3@hotel-sca.test",
      phone: "081200000003",
      role: "guest",
      isActive: true,
    },
  ];

  const reservations: DemoStoreState["reservations"] = [
    {
      id: "40000000-0000-4000-8000-000000000001",
      reservationCode: "SEED-001",
      guestId: "11111111-1111-4111-8111-111111111101",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      checkInDate: addDaysIso(baseToday, 7),
      checkOutDate: addDaysIso(baseToday, 9),
      nights: 2,
      roomCount: 1,
      adults: 2,
      children: 0,
      specialRequests: "Quiet room preferred",
      status: "pending",
      ratePerNight: 450000,
      servicesTotal: 0,
      totalAmount: 900000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -1) + "T09:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      reservationCode: "SEED-002",
      guestId: "11111111-1111-4111-8111-111111111102",
      roomTypeId: "10000000-0000-4000-8000-000000000002",
      checkInDate: baseToday,
      checkOutDate: addDaysIso(baseToday, 2),
      nights: 2,
      roomCount: 1,
      adults: 2,
      children: 0,
      specialRequests: "Early check-in if ready",
      status: "confirmed",
      ratePerNight: 750000,
      servicesTotal: 0,
      totalAmount: 1500000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -2) + "T10:30:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000003",
      reservationCode: "SEED-003",
      guestId: "11111111-1111-4111-8111-111111111103",
      roomTypeId: "10000000-0000-4000-8000-000000000002",
      checkInDate: addDaysIso(baseToday, -1),
      checkOutDate: addDaysIso(baseToday, 2),
      nights: 3,
      roomCount: 1,
      adults: 1,
      children: 1,
      specialRequests: null,
      status: "checked_in",
      ratePerNight: 750000,
      servicesTotal: 0,
      totalAmount: 2250000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -3) + "T14:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000004",
      reservationCode: "SEED-004",
      guestId: "11111111-1111-4111-8111-111111111101",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      checkInDate: addDaysIso(baseToday, -5),
      checkOutDate: addDaysIso(baseToday, -2),
      nights: 3,
      roomCount: 1,
      adults: 1,
      children: 0,
      specialRequests: null,
      status: "completed",
      ratePerNight: 450000,
      servicesTotal: 0,
      totalAmount: 1350000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -6) + "T11:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000005",
      reservationCode: "SEED-005",
      guestId: "11111111-1111-4111-8111-111111111102",
      roomTypeId: "10000000-0000-4000-8000-000000000003",
      checkInDate: addDaysIso(baseToday, -4),
      checkOutDate: addDaysIso(baseToday, -2),
      nights: 2,
      roomCount: 1,
      adults: 2,
      children: 0,
      specialRequests: "Guest changed travel plans",
      status: "cancelled",
      ratePerNight: 1500000,
      servicesTotal: 0,
      totalAmount: 3000000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -5) + "T08:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000006",
      reservationCode: "SEED-006",
      guestId: "11111111-1111-4111-8111-111111111104",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      checkInDate: addDaysIso(baseToday, 20),
      checkOutDate: addDaysIso(baseToday, 22),
      nights: 2,
      roomCount: 1,
      adults: 1,
      children: 0,
      specialRequests: "Non-smoking floor",
      status: "pending",
      ratePerNight: 450000,
      servicesTotal: 0,
      totalAmount: 900000,
      currency: "IDR",
      createdAt: baseToday + "T07:30:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000007",
      reservationCode: "SEED-007",
      guestId: "11111111-1111-4111-8111-111111111101",
      roomTypeId: "10000000-0000-4000-8000-000000000001",
      checkInDate: addDaysIso(baseToday, -25),
      checkOutDate: addDaysIso(baseToday, -23),
      nights: 2,
      roomCount: 1,
      adults: 2,
      children: 0,
      specialRequests: null,
      status: "completed",
      ratePerNight: 450000,
      servicesTotal: 500000,
      totalAmount: 1400000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -26) + "T10:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000008",
      reservationCode: "SEED-008",
      guestId: "11111111-1111-4111-8111-111111111102",
      roomTypeId: "10000000-0000-4000-8000-000000000002",
      checkInDate: addDaysIso(baseToday, -20),
      checkOutDate: addDaysIso(baseToday, -18),
      nights: 2,
      roomCount: 1,
      adults: 2,
      children: 0,
      specialRequests: null,
      status: "completed",
      ratePerNight: 750000,
      servicesTotal: 600000,
      totalAmount: 2100000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -21) + "T11:30:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000009",
      reservationCode: "SEED-009",
      guestId: "11111111-1111-4111-8111-111111111104",
      roomTypeId: "10000000-0000-4000-8000-000000000003",
      checkInDate: addDaysIso(baseToday, -15),
      checkOutDate: addDaysIso(baseToday, -13),
      nights: 2,
      roomCount: 1,
      adults: 3,
      children: 1,
      specialRequests: null,
      status: "completed",
      ratePerNight: 1500000,
      servicesTotal: 2500000,
      totalAmount: 5500000,
      currency: "IDR",
      createdAt: addDaysIso(baseToday, -16) + "T09:15:00.000Z",
    },
  ];

  const allocations: DemoAllocationRecord[] = [
    {
      id: "50000000-0000-4000-8000-000000000002",
      reservationId: "40000000-0000-4000-8000-000000000002",
      roomId: "20000000-0000-4000-8000-000000000201",
      checkInDate: baseToday,
      checkOutDate: addDaysIso(baseToday, 2),
      releasedAt: null,
      releaseReason: null,
    },
    {
      id: "50000000-0000-4000-8000-000000000003",
      reservationId: "40000000-0000-4000-8000-000000000003",
      roomId: "20000000-0000-4000-8000-000000000202",
      checkInDate: addDaysIso(baseToday, -1),
      checkOutDate: addDaysIso(baseToday, 2),
      releasedAt: null,
      releaseReason: null,
    },
    {
      id: "50000000-0000-4000-8000-000000000004",
      reservationId: "40000000-0000-4000-8000-000000000004",
      roomId: "20000000-0000-4000-8000-000000000103",
      checkInDate: addDaysIso(baseToday, -5),
      checkOutDate: addDaysIso(baseToday, -2),
      releasedAt: addDaysIso(baseToday, -2) + "T12:00:00.000Z",
      releaseReason: "Checked out",
    },
    {
      id: "50000000-0000-4000-8000-000000000007",
      reservationId: "40000000-0000-4000-8000-000000000007",
      roomId: "20000000-0000-4000-8000-000000000101",
      checkInDate: addDaysIso(baseToday, -25),
      checkOutDate: addDaysIso(baseToday, -23),
      releasedAt: addDaysIso(baseToday, -23) + "T12:00:00.000Z",
      releaseReason: "Checked out",
    },
    {
      id: "50000000-0000-4000-8000-000000000008",
      reservationId: "40000000-0000-4000-8000-000000000008",
      roomId: "20000000-0000-4000-8000-000000000201",
      checkInDate: addDaysIso(baseToday, -20),
      checkOutDate: addDaysIso(baseToday, -18),
      releasedAt: addDaysIso(baseToday, -18) + "T12:00:00.000Z",
      releaseReason: "Checked out",
    },
    {
      id: "50000000-0000-4000-8000-000000000009",
      reservationId: "40000000-0000-4000-8000-000000000009",
      roomId: "20000000-0000-4000-8000-000000000301",
      checkInDate: addDaysIso(baseToday, -15),
      checkOutDate: addDaysIso(baseToday, -13),
      releasedAt: addDaysIso(baseToday, -13) + "T12:00:00.000Z",
      releaseReason: "Checked out",
    },
  ];

  const payments: PaymentRecordItem[] = [
    {
      id: "60000000-0000-4000-8000-000000000001",
      reservationId: "40000000-0000-4000-8000-000000000001",
      amount: 900000,
      currency: "IDR",
      status: "unpaid",
      method: null,
      paidAt: null,
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000002",
      reservationId: "40000000-0000-4000-8000-000000000002",
      amount: 1500000,
      currency: "IDR",
      status: "paid",
      method: "bank_transfer",
      paidAt: addDaysIso(baseToday, -1) + "T15:00:00.000Z",
      notes: "Verified transfer BCA",
    },
    {
      id: "60000000-0000-4000-8000-000000000003",
      reservationId: "40000000-0000-4000-8000-000000000003",
      amount: 2250000,
      currency: "IDR",
      status: "paid",
      method: "credit_card",
      paidAt: addDaysIso(baseToday, -2) + "T16:00:00.000Z",
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000004",
      reservationId: "40000000-0000-4000-8000-000000000004",
      amount: 1350000,
      currency: "IDR",
      status: "paid",
      method: "cash",
      paidAt: addDaysIso(baseToday, -5) + "T13:00:00.000Z",
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000005",
      reservationId: "40000000-0000-4000-8000-000000000005",
      amount: 3000000,
      currency: "IDR",
      status: "unpaid",
      method: null,
      paidAt: null,
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000006",
      reservationId: "40000000-0000-4000-8000-000000000006",
      amount: 900000,
      currency: "IDR",
      status: "unpaid",
      method: null,
      paidAt: null,
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000007",
      reservationId: "40000000-0000-4000-8000-000000000007",
      amount: 1400000,
      currency: "IDR",
      status: "paid",
      method: "bank_transfer",
      paidAt: addDaysIso(baseToday, -25) + "T14:00:00.000Z",
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000008",
      reservationId: "40000000-0000-4000-8000-000000000008",
      amount: 2100000,
      currency: "IDR",
      status: "paid",
      method: "ewallet",
      paidAt: addDaysIso(baseToday, -20) + "T14:00:00.000Z",
      notes: null,
    },
    {
      id: "60000000-0000-4000-8000-000000000009",
      reservationId: "40000000-0000-4000-8000-000000000009",
      amount: 5500000,
      currency: "IDR",
      status: "paid",
      method: "debit_card",
      paidAt: addDaysIso(baseToday, -15) + "T14:00:00.000Z",
      notes: null,
    },
  ];

  const additionalServices: AdditionalServiceItem[] = [
    {
      id: "91000000-0000-4000-8000-000000000001",
      code: "breakfast",
      name: "Buffet Breakfast Package",
      category: "dining",
      description: "Daily international and Nusantara breakfast buffet for registered guests.",
      price: 125000,
      pricingUnit: "per_night",
      currency: "IDR",
      image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&q=85",
      isActive: true,
    },
    {
      id: "91000000-0000-4000-8000-000000000002",
      code: "spa",
      name: "Signature Aromatherapy Spa",
      category: "wellness",
      description: "60-minute relaxing full-body aromatherapy treatment at our wellness lounge.",
      price: 350000,
      pricingUnit: "per_stay",
      currency: "IDR",
      image: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=900&q=85",
      isActive: true,
    },
    {
      id: "91000000-0000-4000-8000-000000000003",
      code: "meeting_hall",
      name: "Function & Meeting Hall Rental",
      category: "event",
      description: "Half-day private meeting or banquet hall equipped with projector, audio, and coffee break.",
      price: 2500000,
      pricingUnit: "per_event",
      currency: "IDR",
      image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&q=85",
      isActive: true,
    },
    {
      id: "91000000-0000-4000-8000-000000000004",
      code: "airport_transfer",
      name: "Private Airport Transfer",
      category: "transport",
      description: "Dedicated private chauffeur pick-up or drop-off between the airport and hotel.",
      price: 250000,
      pricingUnit: "per_stay",
      currency: "IDR",
      isActive: true,
    },
    {
      id: "91000000-0000-4000-8000-000000000005",
      code: "extra_bed",
      name: "Extra Bed & Linen Set",
      category: "comfort",
      description: "Foldable premium extra bed with fresh pillows and linen per night.",
      price: 200000,
      pricingUnit: "per_night",
      currency: "IDR",
      isActive: true,
    },
  ];

  const reservationServices: ReservationServiceItem[] = [
    {
      id: "92000000-0000-4000-8000-000000000001",
      reservationId: "40000000-0000-4000-8000-000000000007",
      serviceId: "91000000-0000-4000-8000-000000000001",
      serviceName: "Buffet Breakfast Package",
      serviceCategory: "dining",
      pricingUnit: "per_night",
      unitPrice: 125000,
      quantity: 2,
      subtotal: 250000,
    },
    {
      id: "92000000-0000-4000-8000-000000000002",
      reservationId: "40000000-0000-4000-8000-000000000007",
      serviceId: "91000000-0000-4000-8000-000000000004",
      serviceName: "Private Airport Transfer",
      serviceCategory: "transport",
      pricingUnit: "per_stay",
      unitPrice: 250000,
      quantity: 1,
      subtotal: 250000,
    },
    {
      id: "92000000-0000-4000-8000-000000000003",
      reservationId: "40000000-0000-4000-8000-000000000008",
      serviceId: "91000000-0000-4000-8000-000000000001",
      serviceName: "Buffet Breakfast Package",
      serviceCategory: "dining",
      pricingUnit: "per_night",
      unitPrice: 125000,
      quantity: 2,
      subtotal: 250000,
    },
    {
      id: "92000000-0000-4000-8000-000000000004",
      reservationId: "40000000-0000-4000-8000-000000000008",
      serviceId: "91000000-0000-4000-8000-000000000002",
      serviceName: "Signature Aromatherapy Spa",
      serviceCategory: "wellness",
      pricingUnit: "per_stay",
      unitPrice: 350000,
      quantity: 1,
      subtotal: 350000,
    },
    {
      id: "92000000-0000-4000-8000-000000000005",
      reservationId: "40000000-0000-4000-8000-000000000009",
      serviceId: "91000000-0000-4000-8000-000000000003",
      serviceName: "Function & Meeting Hall Rental",
      serviceCategory: "event",
      pricingUnit: "per_event",
      unitPrice: 2500000,
      quantity: 1,
      subtotal: 2500000,
    },
  ];

  const tasks: DemoStoreState["tasks"] = [
    {
      id: "80000000-0000-4000-8000-000000000101",
      roomId: "20000000-0000-4000-8000-000000000101",
      reservationId: "40000000-0000-4000-8000-000000000007",
      taskType: "checkout_clean",
      status: "clean",
      assignedTo: "22222222-2222-4222-8222-222222222202",
      notes: "Standard room turnover completed.",
      startedAt: addDaysIso(baseToday, -23) + "T12:15:00.000Z",
      completedAt: addDaysIso(baseToday, -23) + "T13:00:00.000Z",
      createdAt: addDaysIso(baseToday, -23) + "T12:00:00.000Z",
    },
    {
      id: "80000000-0000-4000-8000-000000000102",
      roomId: "20000000-0000-4000-8000-000000000102",
      reservationId: null,
      taskType: "deep_clean",
      status: "dirty",
      assignedTo: "22222222-2222-4222-8222-222222222202",
      notes: "Deep clean after maintenance.",
      startedAt: null,
      completedAt: null,
      createdAt: nowIso,
    },
    {
      id: "80000000-0000-4000-8000-000000000301",
      roomId: "20000000-0000-4000-8000-000000000301",
      reservationId: null,
      taskType: "stayover_clean",
      status: "cleaning",
      assignedTo: "22222222-2222-4222-8222-222222222202",
      notes: "Suite turnover in progress.",
      startedAt: nowIso,
      completedAt: null,
      createdAt: nowIso,
    },
    {
      id: "80000000-0000-4000-8000-000000000103",
      roomId: "20000000-0000-4000-8000-000000000103",
      reservationId: "40000000-0000-4000-8000-000000000004",
      taskType: "checkout_clean",
      status: "clean",
      assignedTo: "22222222-2222-4222-8222-222222222202",
      notes: "Post check-out cleaning.",
      startedAt: addDaysIso(baseToday, -2) + "T12:15:00.000Z",
      completedAt: addDaysIso(baseToday, -2) + "T13:10:00.000Z",
      createdAt: addDaysIso(baseToday, -2) + "T12:00:00.000Z",
    },
    {
      id: "80000000-0000-4000-8000-000000000201",
      roomId: "20000000-0000-4000-8000-000000000201",
      reservationId: "40000000-0000-4000-8000-000000000008",
      taskType: "inspection",
      status: "clean",
      assignedTo: "22222222-2222-4222-8222-222222222202",
      notes: "Pre-arrival Deluxe inspection ready.",
      startedAt: addDaysIso(baseToday, -18) + "T12:15:00.000Z",
      completedAt: addDaysIso(baseToday, -18) + "T12:45:00.000Z",
      createdAt: addDaysIso(baseToday, -18) + "T12:00:00.000Z",
    },
  ];

  return {
    roomTypes,
    facilities,
    additionalServices,
    rooms,
    users,
    reservations,
    allocations,
    reservationServices,
    payments,
    tasks,
    sequence: 100,
  };
}

function readDemoStore(): DemoStoreState {
  if (typeof window === "undefined") {
    return createInitialDemoState();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_STORE_KEY);
    if (!raw) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as DemoStoreState;
    if (!parsed || !Array.isArray(parsed.roomTypes) || !Array.isArray(parsed.rooms)) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(initial));
      return initial;
    }
    if (!Array.isArray(parsed.additionalServices) || !Array.isArray(parsed.reservationServices)) {
      const initial = createInitialDemoState();
      parsed.additionalServices = parsed.additionalServices ?? initial.additionalServices;
      parsed.reservationServices = parsed.reservationServices ?? initial.reservationServices;
      window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return createInitialDemoState();
  }
}

function writeDemoStore(next: DemoStoreState): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(DEMO_STORE_EVENT));
}

export function subscribeHotelData(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DEMO_STORE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(DEMO_STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(DEMO_STORE_EVENT, callback);
  };
}

function resolveFriendlyError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    const msg = error.message;
    if (msg.includes("duplicate key") || msg.includes("already exists")) {
      return "A record with that identifier already exists.";
    }
    if (msg.includes("violates exclusion constraint")) {
      return "This room is already allocated for overlapping dates.";
    }
    if (msg.includes("permission denied") || msg.includes("row-level security")) {
      return "You do not have permission to perform this action.";
    }
    return msg;
  }
  return fallback;
}

function buildDemoReservationItem(
  store: DemoStoreState,
  res: DemoStoreState["reservations"][number],
): ReservationItem {
  const guest = store.users.find((u) => u.id === res.guestId);
  const roomType = store.roomTypes.find((rt) => rt.id === res.roomTypeId);
  const payment = store.payments.find((p) => p.reservationId === res.id) ?? null;
  const allocatedRooms = store.allocations
    .filter((a) => a.reservationId === res.id && a.releasedAt === null)
    .map((a) => {
      const room = store.rooms.find((r) => r.id === a.roomId);
      return {
        allocationId: a.id,
        roomId: a.roomId,
        roomNumber: room?.roomNumber ?? "Unknown",
        floor: room?.floor ?? 1,
        occupancyStatus: room?.occupancyStatus ?? "reserved",
        housekeepingStatus: room?.housekeepingStatus ?? "clean",
      };
    });

  const additionalServices = (store.reservationServices ?? []).filter(
    (s) => s.reservationId === res.id,
  );
  const servicesTotal =
    typeof res.servicesTotal === "number"
      ? res.servicesTotal
      : additionalServices.reduce((sum, s) => sum + s.subtotal, 0);

  return {
    ...res,
    servicesTotal,
    guestName: guest?.fullName ?? "Guest",
    guestEmail: guest?.email ?? "-",
    guestPhone: guest?.phone ?? "-",
    roomTypeName: roomType?.name ?? "Room",
    allocatedRooms,
    additionalServices,
    payment,
  };
}

function nextDemoId(store: DemoStoreState, prefix: string): string {
  store.sequence += 1;
  return `${prefix}-${Date.now()}-${store.sequence}`;
}

async function hashDemoPassword(plain: string): Promise<string> {
  const salted = `sca-demo-v1:${plain}`;
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    return `sha256:${hex}`;
  }
  let hash = 2166136261;
  for (let i = 0; i < salted.length; i += 1) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `demo:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

async function verifyDemoPassword(
  user: DemoUserRecord,
  candidate: string,
): Promise<{ valid: boolean; migrated: boolean }> {
  if (user.passwordHash) {
    const candidateHash = await hashDemoPassword(candidate);
    return { valid: candidateHash === user.passwordHash, migrated: false };
  }
  if (user.password !== undefined) {
    const valid = candidate === user.password;
    if (valid) {
      user.passwordHash = await hashDemoPassword(candidate);
      delete user.password;
      return { valid: true, migrated: true };
    }
    return { valid: false, migrated: false };
  }
  return { valid: candidate === SEEDED_PASSWORD, migrated: false };
}

export async function signInAccount(
  email: string,
  password: string,
): Promise<{ session: AuthSession }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new Error("Email and password are required.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Invalid email or password.");
    }
    const profileSession = await fetchSupabaseProfileSession(data.user.id);
    if (!profileSession) {
      await client.auth.signOut();
      throw new Error("Your account profile is inactive or missing.");
    }
    return { session: profileSession };
  }

  const store = readDemoStore();
  const matchedUser = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  const seededFallback = findSeededAccountByEmail(normalizedEmail);

  if (matchedUser) {
    if (!matchedUser.isActive) {
      throw new Error("This account is currently inactive. Contact an administrator.");
    }
    const { valid, migrated } = await verifyDemoPassword(matchedUser, password);
    if (!valid) {
      throw new Error(
        matchedUser.passwordHash
          ? "Invalid email or password."
          : `Invalid password for ${matchedUser.email}. Demo password is ${SEEDED_PASSWORD}.`,
      );
    }
    if (migrated) {
      writeDemoStore(store);
    }
    const session: AuthSession = {
      id: matchedUser.id,
      email: matchedUser.email,
      name: matchedUser.fullName,
      phone: matchedUser.phone,
      role: matchedUser.role,
      mode: "demo",
    };
    setAuthSession(session);
    return { session };
  }

  if (seededFallback) {
    if (password !== SEEDED_PASSWORD) {
      throw new Error(
        `Invalid password for ${seededFallback.email}. Demo password is ${SEEDED_PASSWORD}.`,
      );
    }
    const session: AuthSession = {
      id: seededFallback.id,
      email: seededFallback.email,
      name: seededFallback.name,
      phone: seededFallback.phone,
      role: seededFallback.role,
      mode: "demo",
    };
    setAuthSession(session);
    return { session };
  }

  throw new Error(
    "Account not found. Use a seeded account from the Role Guide below or register a new account.",
  );
}

export async function signUpAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ session: AuthSession | null; needsEmailConfirmation: boolean }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  if (!fullName || !email || !phone) {
    throw new Error("Full name, email, and phone number are required.");
  }
  if (input.password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: fullName,
          phone,
        },
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Could not create account.");
    }
    if (!data.session) {
      return { session: null, needsEmailConfirmation: true };
    }
    const profileSession =
      (await fetchSupabaseProfileSession(data.user.id)) ??
      ({
        id: data.user.id,
        email,
        name: fullName,
        phone,
        role: "user",
        mode: "supabase",
      } satisfies AuthSession);
    setAuthSession(profileSession);
    return { session: profileSession, needsEmailConfirmation: false };
  }

  const store = readDemoStore();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists.");
  }

  const newId = nextDemoId(store, "usr");
  const passwordHash = await hashDemoPassword(input.password);
  const newUser: DemoUserRecord = {
    id: newId,
    fullName,
    email,
    phone,
    role: "user",
    isActive: true,
    passwordHash,
  };
  store.users.push(newUser);
  writeDemoStore(store);

  const session: AuthSession = {
    id: newId,
    email,
    name: fullName,
    phone,
    role: "user",
    mode: "demo",
  };
  setAuthSession(session);
  return { session, needsEmailConfirmation: false };
}

export async function requestPasswordRecovery(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }

  const client = getSupabaseClient();
  if (client) {
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/reset-password` : undefined;
    const { error } = await client.auth.resetPasswordForEmail(normalized, {
      redirectTo,
    });
    if (error) {
      throw new Error(error.message);
    }
    return "If an account exists for that email, a password reset link has been sent.";
  }

  return `Demo mode active: email reset links are simulated locally. Seeded accounts use "${SEEDED_PASSWORD}".`;
}

export async function updateOwnPassword(input: {
  currentPassword?: string;
  newPassword: string;
}): Promise<void> {
  const newPassword = input.newPassword;
  if (!newPassword || newPassword.length < 8) {
    throw new Error("New password must contain at least 8 characters.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to update password."));
    }
    return;
  }

  const session = getAuthSession();
  if (!session) {
    throw new Error("Authentication required.");
  }

  const store = readDemoStore();
  let target = store.users.find(
    (u) => u.id === session.id || u.email.toLowerCase() === session.email.toLowerCase(),
  );
  if (!target) {
    const seeded = findSeededAccountByEmail(session.email);
    if (seeded) {
      target = {
        id: seeded.id,
        fullName: seeded.name,
        email: seeded.email,
        phone: seeded.phone,
        role: seeded.role,
        isActive: true,
      };
      store.users.push(target);
    }
  }
  if (!target) {
    throw new Error("Account record not found.");
  }

  if (input.currentPassword !== undefined) {
    const { valid } = await verifyDemoPassword(target, input.currentPassword);
    if (!valid) {
      throw new Error("Current password is incorrect.");
    }
  }

  target.passwordHash = await hashDemoPassword(newPassword);
  delete target.password;
  writeDemoStore(store);
}

export async function updateOwnProfile(input: {
  fullName: string;
  phone: string;
}): Promise<AuthSession> {
  const current = getAuthSession();
  if (!current) {
    throw new Error("Authentication required.");
  }
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  if (!fullName) {
    throw new Error("Full name is required.");
  }

  const client = getSupabaseClient();
  if (client && current.id) {
    const { error } = await client
      .from("profiles")
      .update({ full_name: fullName, phone: phone || null })
      .eq("id", current.id);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to update profile."));
    }
    const updated = (await fetchSupabaseProfileSession(current.id)) ?? {
      ...current,
      name: fullName,
      phone,
    };
    setAuthSession(updated);
    return updated;
  }

  const store = readDemoStore();
  const target = store.users.find(
    (u) => u.id === current.id || u.email.toLowerCase() === current.email.toLowerCase(),
  );
  if (target) {
    target.fullName = fullName;
    target.phone = phone;
    writeDemoStore(store);
  }
  const updated: AuthSession = { ...current, name: fullName, phone };
  setAuthSession(updated);
  return updated;
}

export async function getCurrentUserProfile(): Promise<UserAccountItem | null> {
  const session = getAuthSession();
  if (!session) return null;

  const client = getSupabaseClient();
  if (client && session.id) {
    const { data } = await client
      .from("profiles")
      .select("id, full_name, email, phone, is_active, role:roles(slug)")
      .eq("id", session.id)
      .maybeSingle();
    if (data) {
      const rawRole = Array.isArray(data.role) ? data.role[0] : data.role;
      const slug = rawRole && typeof rawRole === "object" && "slug" in rawRole ? String(rawRole.slug) : session.role;
      return {
        id: String(data.id),
        fullName: String(data.full_name),
        email: String(data.email),
        phone: String(data.phone ?? ""),
        role: isValidRoleSlug(slug) ? slug : session.role,
        isActive: Boolean(data.is_active),
      };
    }
  }

  const store = readDemoStore();
  const found = store.users.find(
    (u) => u.id === session.id || u.email.toLowerCase() === session.email.toLowerCase(),
  );
  if (found) {
    return {
      id: found.id,
      fullName: found.fullName,
      email: found.email,
      phone: found.phone,
      role: found.role,
      isActive: found.isActive,
    };
  }

  return {
    id: session.id ?? session.email,
    fullName: session.name,
    email: session.email,
    phone: session.phone ?? "",
    role: session.role,
    isActive: true,
  };
}

export async function listRoomTypes(activeOnly = true): Promise<RoomTypeItem[]> {
  const client = getSupabaseClient();
  if (client) {
    let rtQuery = client
      .from("room_types")
      .select(
        "id, code, name, description, capacity, size_sqm, bed_type, image_url, is_active, room_type_facilities(facility:facilities(name))",
      )
      .order("capacity", { ascending: true });
    if (activeOnly) rtQuery = rtQuery.eq("is_active", true);

    const [{ data: rtData, error: rtError }, { data: ratesData }] = await Promise.all([
      rtQuery,
      client.from("room_rates").select("room_type_id, rate_per_night, currency, valid_from, valid_to, is_active").eq("is_active", true),
    ]);

    if (rtError) {
      throw new Error(resolveFriendlyError(rtError, "Failed to load room types."));
    }

    const today = todayIso();
    const rateMap = new Map<string, { rate: number; currency: string }>();
    for (const rate of ratesData ?? []) {
      const validFrom = String(rate.valid_from);
      const validTo = rate.valid_to ? String(rate.valid_to) : null;
      if (validFrom <= today && (!validTo || today < validTo)) {
        rateMap.set(String(rate.room_type_id), {
          rate: Number(rate.rate_per_night),
          currency: String(rate.currency || "IDR"),
        });
      }
    }

    return (rtData ?? []).map((rt) => {
      const rateEntry = rateMap.get(String(rt.id));
      const joinedFacilities = Array.isArray(rt.room_type_facilities)
        ? rt.room_type_facilities
            .map((entry) => {
              const fac = Array.isArray(entry.facility) ? entry.facility[0] : entry.facility;
              return fac && typeof fac === "object" && "name" in fac ? String(fac.name) : "";
            })
            .filter(Boolean)
        : [];
      const code = String(rt.code);
      const imageUrl =
        typeof rt.image_url === "string" && rt.image_url.trim()
          ? rt.image_url.trim()
          : getRoomImageByCode(code);
      return {
        id: String(rt.id),
        code,
        name: String(rt.name),
        description: String(rt.description ?? ""),
        capacity: Number(rt.capacity),
        sizeSqm: Number(rt.size_sqm ?? 24),
        bedType: String(rt.bed_type ?? "King"),
        ratePerNight: rateEntry?.rate ?? 450000,
        currency: rateEntry?.currency ?? "IDR",
        facilities: joinedFacilities,
        image: imageUrl,
        tag: getRoomTagByCode(code),
        isActive: Boolean(rt.is_active),
      };
    });
  }

  const store = readDemoStore();
  return activeOnly ? store.roomTypes.filter((rt) => rt.isActive) : [...store.roomTypes];
}

export async function listFacilities(activeOnly = true): Promise<FacilityItem[]> {
  const client = getSupabaseClient();
  if (client) {
    let query = client.from("facilities").select("*").order("category", { ascending: true });
    if (activeOnly) query = query.eq("is_active", true);
    const { data, error } = await query;
    if (error) {
      throw new Error(resolveFriendlyError(error, "Failed to load facilities."));
    }
    return (data ?? []).map((f) => ({
      id: String(f.id),
      code: String(f.code),
      name: String(f.name),
      description: String(f.description ?? ""),
      category: f.category === "room" ? "room" : "hotel",
      icon: String(f.icon ?? "sparkles"),
      isActive: Boolean(f.is_active),
      image:
        typeof f.image_url === "string" && f.image_url.trim()
          ? f.image_url.trim()
          : FACILITY_IMAGES[String(f.code)],
    }));
  }

  const store = readDemoStore();
  return activeOnly ? store.facilities.filter((f) => f.isActive) : [...store.facilities];
}

export async function listAdditionalServices(
  activeOnly = true,
): Promise<AdditionalServiceItem[]> {
  const client = getSupabaseClient();
  if (client) {
    let query = client
      .from("additional_services")
      .select("*")
      .order("category", { ascending: true })
      .order("price", { ascending: true });
    if (activeOnly) query = query.eq("is_active", true);
    const { data, error } = await query;
    if (error) {
      throw new Error(resolveFriendlyError(error, "Failed to load additional services."));
    }
    return (data ?? []).map((s) => ({
      id: String(s.id),
      code: String(s.code),
      name: String(s.name),
      category: (s.category as AdditionalServiceCategory) ?? "comfort",
      description: String(s.description ?? ""),
      price: Number(s.price),
      pricingUnit: (s.pricing_unit as ServicePricingUnit) ?? "per_stay",
      currency: String(s.currency ?? "IDR"),
      image: typeof s.image_url === "string" && s.image_url.trim() ? s.image_url.trim() : undefined,
      isActive: Boolean(s.is_active),
    }));
  }

  const store = readDemoStore();
  const list = store.additionalServices ?? [];
  return activeOnly ? list.filter((s) => s.isActive) : [...list];
}

export async function saveAdditionalService(input: {
  id?: string;
  name: string;
  category: AdditionalServiceCategory;
  description: string;
  price: number;
  pricingUnit: ServicePricingUnit;
  isActive: boolean;
}): Promise<void> {
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name || !description) {
    throw new Error("Service name and description are required.");
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new Error("Service price must be greater than 0.");
  }

  const code = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const client = getSupabaseClient();
  if (client) {
    if (input.id) {
      const { error } = await client
        .from("additional_services")
        .update({
          name,
          category: input.category,
          description,
          price: input.price,
          pricing_unit: input.pricingUnit,
          is_active: input.isActive,
        })
        .eq("id", input.id);
      if (error) {
        throw new Error(resolveFriendlyError(error, "Unable to update additional service."));
      }
    } else {
      const { error } = await client.from("additional_services").insert({
        code: code || `svc_${Date.now()}`,
        name,
        category: input.category,
        description,
        price: input.price,
        pricing_unit: input.pricingUnit,
        currency: "IDR",
        is_active: input.isActive,
      });
      if (error) {
        throw new Error(resolveFriendlyError(error, "Unable to create additional service."));
      }
    }
    return;
  }

  const store = readDemoStore();
  const list = store.additionalServices ?? [];
  const duplicate = list.some(
    (s) => s.name.toLowerCase() === name.toLowerCase() && s.id !== input.id,
  );
  if (duplicate) {
    throw new Error("An additional service with this name already exists.");
  }

  if (input.id) {
    const existing = list.find((s) => s.id === input.id);
    if (!existing) throw new Error("Additional service not found.");
    existing.name = name;
    existing.category = input.category;
    existing.description = description;
    existing.price = input.price;
    existing.pricingUnit = input.pricingUnit;
    existing.isActive = input.isActive;
  } else {
    list.push({
      id: nextDemoId(store, "svc"),
      code: code || `svc_${store.sequence}`,
      name,
      category: input.category,
      description,
      price: input.price,
      pricingUnit: input.pricingUnit,
      currency: "IDR",
      isActive: input.isActive,
    });
  }
  store.additionalServices = list;
  writeDemoStore(store);
}

export async function deleteAdditionalService(serviceId: string): Promise<void> {
  const session = getAuthSession();
  if (!isSuperAdminRole(session?.role)) {
    throw new Error("Only Super Admin can delete additional services.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("additional_services").delete().eq("id", serviceId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to delete additional service."));
    }
    return;
  }

  const store = readDemoStore();
  store.additionalServices = (store.additionalServices ?? []).filter((s) => s.id !== serviceId);
  writeDemoStore(store);
}

export async function getRoomTypeAvailability(input: {
  checkInDate: string;
  checkOutDate: string;
  guests?: number;
}): Promise<RoomTypeAvailabilityItem[]> {
  const nights = diffNights(input.checkInDate, input.checkOutDate);
  if (nights <= 0) {
    throw new Error("Check-out date must be after check-in date.");
  }

  const guestCount = input.guests ?? 1;
  const roomTypes = await listRoomTypes(true);
  const eligibleTypes = roomTypes.filter((rt) => rt.capacity >= guestCount);

  const client = getSupabaseClient();
  if (client) {
    const counts = await Promise.all(
      eligibleTypes.map(async (rt) => {
        const { data, error } = await client.rpc("get_room_type_available_count", {
          p_room_type_id: rt.id,
          p_check_in: input.checkInDate,
          p_check_out: input.checkOutDate,
        });
        if (error) {
          throw new Error(resolveFriendlyError(error, "Unable to check room availability."));
        }
        return { roomTypeId: rt.id, available: Math.max(0, Number(data ?? 0)) };
      }),
    );

    const countMap = new Map<string, number>(counts.map((c) => [c.roomTypeId, c.available]));

    return eligibleTypes.map((rt) => ({
      ...rt,
      availableRooms: countMap.get(rt.id) ?? 0,
    }));
  }

  const store = readDemoStore();
  return eligibleTypes.map((rt) => {
    const activeRoomCount = store.rooms.filter(
      (room) => room.isActive && room.roomTypeId === rt.id,
    ).length;
    const bookedCount = store.reservations
      .filter(
        (res) =>
          res.roomTypeId === rt.id &&
          (res.status === "pending" ||
            res.status === "confirmed" ||
            res.status === "checked_in") &&
          res.checkInDate < input.checkOutDate &&
          input.checkInDate < res.checkOutDate,
      )
      .reduce((sum, res) => sum + res.roomCount, 0);
    return {
      ...rt,
      availableRooms: Math.max(0, activeRoomCount - bookedCount),
    };
  });
}

export async function findAvailablePhysicalRooms(input: {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
}): Promise<RoomUnitItem[]> {
  const client = getSupabaseClient();
  if (client) {
    const [{ data, error }, roomTypes] = await Promise.all([
      client.rpc("find_available_rooms", {
        p_room_type_id: input.roomTypeId,
        p_check_in: input.checkInDate,
        p_check_out: input.checkOutDate,
      }),
      listRoomTypes(false),
    ]);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to fetch available rooms."));
    }
    const typeMap = new Map(roomTypes.map((rt) => [rt.id, rt]));
    return (data ?? []).map((r: Record<string, unknown>) => {
      const rt = typeMap.get(String(r.room_type_id));
      return {
        id: String(r.id),
        roomNumber: String(r.room_number),
        roomTypeId: String(r.room_type_id),
        roomTypeCode: rt?.code ?? "",
        roomTypeName: rt?.name ?? "Room",
        floor: Number(r.floor ?? 1),
        notes: typeof r.notes === "string" ? r.notes : null,
        occupancyStatus: r.occupancy_status as OccupancyStatus,
        housekeepingStatus: r.housekeeping_status as HousekeepingStatus,
        isActive: Boolean(r.is_active),
      };
    });
  }

  const store = readDemoStore();
  return store.rooms.filter((room) => {
    if (!room.isActive || room.roomTypeId !== input.roomTypeId) return false;
    const hasOverlap = store.allocations.some(
      (alloc) =>
        alloc.roomId === room.id &&
        alloc.releasedAt === null &&
        alloc.checkInDate < input.checkOutDate &&
        input.checkInDate < alloc.checkOutDate,
    );
    return !hasOverlap;
  });
}

function mapSupabaseReservationRow(row: Record<string, unknown>): ReservationItem {
  const guestRaw = Array.isArray(row.guest) ? row.guest[0] : row.guest;
  const guest = (guestRaw && typeof guestRaw === "object" ? guestRaw : null) as Record<
    string,
    unknown
  > | null;

  const rtRaw = Array.isArray(row.room_type) ? row.room_type[0] : row.room_type;
  const rt = (rtRaw && typeof rtRaw === "object" ? rtRaw : null) as Record<string, unknown> | null;

  const payRaw = Array.isArray(row.payment) ? row.payment[0] : row.payment;
  const pay = (payRaw && typeof payRaw === "object" ? payRaw : null) as Record<
    string,
    unknown
  > | null;

  const allocRaw = Array.isArray(row.reservation_rooms) ? row.reservation_rooms : [];
  const allocatedRooms: RoomAllocationItem[] = allocRaw
    .filter((a: Record<string, unknown>) => !a.released_at)
    .map((a: Record<string, unknown>) => {
      const roomObj = (Array.isArray(a.room) ? a.room[0] : a.room) as Record<
        string,
        unknown
      > | null;
      return {
        allocationId: String(a.id),
        roomId: String(a.room_id),
        roomNumber: String(roomObj?.room_number ?? "Room"),
        floor: Number(roomObj?.floor ?? 1),
        occupancyStatus: (roomObj?.occupancy_status as OccupancyStatus) ?? "reserved",
        housekeepingStatus: (roomObj?.housekeeping_status as HousekeepingStatus) ?? "clean",
      };
    });

  const servicesRaw = Array.isArray(row.reservation_services) ? row.reservation_services : [];
  const additionalServices: ReservationServiceItem[] = servicesRaw.map(
    (s: Record<string, unknown>) => ({
      id: String(s.id),
      reservationId: String(s.reservation_id ?? row.id),
      serviceId: String(s.service_id),
      serviceName: String(s.service_name),
      serviceCategory: (s.service_category as AdditionalServiceCategory) ?? "comfort",
      pricingUnit: (s.pricing_unit as ServicePricingUnit) ?? "per_stay",
      unitPrice: Number(s.unit_price),
      quantity: Number(s.quantity),
      subtotal: Number(s.subtotal),
    }),
  );
  const servicesTotal =
    typeof row.services_total === "number" || typeof row.services_total === "string"
      ? Number(row.services_total)
      : additionalServices.reduce((sum, s) => sum + s.subtotal, 0);

  return {
    id: String(row.id),
    reservationCode: String(row.reservation_code),
    guestId: String(row.guest_id),
    guestName: String(guest?.full_name ?? "Guest"),
    guestEmail: String(guest?.email ?? "-"),
    guestPhone: String(guest?.phone ?? "-"),
    roomTypeId: String(row.room_type_id),
    roomTypeName: String(rt?.name ?? "Room"),
    checkInDate: String(row.check_in_date),
    checkOutDate: String(row.check_out_date),
    nights: Number(row.nights),
    roomCount: Number(row.room_count),
    adults: Number(row.adults),
    children: Number(row.children),
    specialRequests: typeof row.special_requests === "string" ? row.special_requests : null,
    status: row.status as ReservationStatus,
    ratePerNight: Number(row.rate_per_night),
    servicesTotal,
    totalAmount: Number(row.total_amount),
    currency: String(row.currency ?? "IDR"),
    createdAt: String(row.created_at),
    allocatedRooms,
    additionalServices,
    payment: pay
      ? {
          id: String(pay.id),
          reservationId: String(pay.reservation_id),
          amount: Number(pay.amount),
          currency: String(pay.currency ?? "IDR"),
          status: pay.status as PaymentStatus,
          method: (pay.method as PaymentMethod | null) ?? null,
          paidAt: typeof pay.paid_at === "string" ? pay.paid_at : null,
          notes: typeof pay.notes === "string" ? pay.notes : null,
          proofPath: typeof pay.proof_path === "string" ? pay.proof_path : null,
        }
      : null,
  };
}

const SUPABASE_RESERVATION_SELECT =
  "*, guest:profiles!reservations_guest_id_fkey(id,full_name,email,phone), room_type:room_types(id,code,name), payment:payments(*), reservation_services(*), reservation_rooms(id,room_id,released_at,room:rooms(id,room_number,floor,occupancy_status,housekeeping_status))";

export async function listReservations(options?: {
  onlyMine?: boolean;
}): Promise<ReservationItem[]> {
  const session = getAuthSession();
  const client = getSupabaseClient();

  if (client) {
    let query = client
      .from("reservations")
      .select(SUPABASE_RESERVATION_SELECT)
      .order("created_at", { ascending: false });

    if (options?.onlyMine && session?.id) {
      query = query.eq("guest_id", session.id);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to load reservations."));
    }
    return (data ?? []).map((row) => mapSupabaseReservationRow(row as Record<string, unknown>));
  }

  const store = readDemoStore();
  const items = store.reservations
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((res) => buildDemoReservationItem(store, res));

  if (options?.onlyMine && session) {
    return items.filter(
      (item) =>
        item.guestEmail.toLowerCase() === session.email.toLowerCase() ||
        (session.id && item.guestId === session.id),
    );
  }

  if (session && isCustomerRole(session.role)) {
    return items.filter(
      (item) =>
        item.guestEmail.toLowerCase() === session.email.toLowerCase() ||
        (session.id && item.guestId === session.id),
    );
  }

  return items;
}

export async function getReservationByIdOrCode(
  idOrCode: string,
): Promise<ReservationItem | null> {
  const cleanKey = decodeURIComponent(idOrCode).trim();
  const client = getSupabaseClient();
  if (client) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      cleanKey,
    );
    const { data, error } = await client
      .from("reservations")
      .select(SUPABASE_RESERVATION_SELECT)
      .eq(isUuid ? "id" : "reservation_code", cleanKey)
      .maybeSingle();
    if (error) {
      throw new Error(resolveFriendlyError(error, "Failed to load reservation details."));
    }
    return data ? mapSupabaseReservationRow(data as Record<string, unknown>) : null;
  }

  const store = readDemoStore();
  const found = store.reservations.find(
    (r) =>
      r.id === cleanKey || r.reservationCode.toLowerCase() === cleanKey.toLowerCase(),
  );
  if (!found) {
    return null;
  }

  const item = buildDemoReservationItem(store, found);
  const session = getAuthSession();
  if (session && isCustomerRole(session.role)) {
    const isOwner =
      (session.id && item.guestId === session.id) ||
      item.guestEmail.toLowerCase() === session.email.toLowerCase();
    if (!isOwner) {
      return null;
    }
  }
  return item;
}

export async function createReservation(input: {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children?: number;
  roomCount?: number;
  specialRequests?: string | null;
  selectedServices?: SelectedServiceInput[];
}): Promise<ReservationItem> {
  const session = getAuthSession();
  if (!session) {
    throw new Error("Please sign in before creating a reservation.");
  }

  const nights = diffNights(input.checkInDate, input.checkOutDate);
  if (nights <= 0) {
    throw new Error("Check-out date must be after check-in date.");
  }
  if (input.checkInDate < todayIso()) {
    throw new Error("Check-in date cannot be in the past.");
  }

  const roomCount = input.roomCount ?? 1;
  const children = input.children ?? 0;
  const cleanServices = (input.selectedServices ?? [])
    .filter((s) => s.serviceId && s.quantity >= 1)
    .map((s) => ({ serviceId: s.serviceId, quantity: Math.min(20, Math.floor(s.quantity)) }));

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc("create_reservation", {
      p_room_type_id: input.roomTypeId,
      p_check_in_date: input.checkInDate,
      p_check_out_date: input.checkOutDate,
      p_adults: input.adults,
      p_children: children,
      p_room_count: roomCount,
      p_special_requests: input.specialRequests?.trim() || null,
      p_guest_id: null,
      p_services: cleanServices.map((s) => ({
        service_id: s.serviceId,
        quantity: s.quantity,
      })),
    });
    if (error || !data) {
      throw new Error(resolveFriendlyError(error, "Could not create reservation."));
    }
    const created = await getReservationByIdOrCode(String((data as { id: string }).id));
    if (!created) {
      throw new Error("Reservation created but failed to reload.");
    }
    return created;
  }

  const store = readDemoStore();
  const rt = store.roomTypes.find((r) => r.id === input.roomTypeId && r.isActive);
  if (!rt) {
    throw new Error("Selected room type is not available.");
  }
  if (input.adults + children > rt.capacity * roomCount) {
    throw new Error(
      `Guest count exceeds the capacity of ${roomCount} ${rt.name}(s) (max ${rt.capacity * roomCount}).`,
    );
  }

  const activeRoomsCount = store.rooms.filter(
    (room) => room.isActive && room.roomTypeId === rt.id,
  ).length;
  const bookedUnits = store.reservations
    .filter(
      (res) =>
        res.roomTypeId === rt.id &&
        (res.status === "pending" ||
          res.status === "confirmed" ||
          res.status === "checked_in") &&
        res.checkInDate < input.checkOutDate &&
        input.checkInDate < res.checkOutDate,
    )
    .reduce((sum, res) => sum + res.roomCount, 0);
  const availableUnits = Math.max(0, activeRoomsCount - bookedUnits);
  if (availableUnits < roomCount) {
    throw new Error(
      availableUnits === 0
        ? `${rt.name} is sold out for the selected dates.`
        : `Only ${availableUnits} ${rt.name} unit(s) available for the selected dates.`,
    );
  }

  let guest = store.users.find(
    (u) => u.id === session.id || u.email.toLowerCase() === session.email.toLowerCase(),
  );
  if (!guest) {
    guest = {
      id: session.id ?? nextDemoId(store, "usr"),
      fullName: session.name,
      email: session.email,
      phone: session.phone ?? "-",
      role: session.role,
      isActive: true,
    };
    store.users.push(guest);
  }

  store.sequence += 1;
  const resId = nextDemoId(store, "res");
  const resCode = `SCA-${new Date().getFullYear()}-${String(store.sequence).padStart(3, "0")}`;

  const serviceItems: ReservationServiceItem[] = [];
  for (const selected of cleanServices) {
    const svc = (store.additionalServices ?? []).find(
      (s) => s.id === selected.serviceId && s.isActive,
    );
    if (!svc) {
      throw new Error("Selected additional service is unavailable.");
    }
    const billedQty =
      svc.pricingUnit === "per_night" ? selected.quantity * nights : selected.quantity;
    serviceItems.push({
      id: nextDemoId(store, "rsvc"),
      reservationId: resId,
      serviceId: svc.id,
      serviceName: svc.name,
      serviceCategory: svc.category,
      pricingUnit: svc.pricingUnit,
      unitPrice: svc.price,
      quantity: billedQty,
      subtotal: svc.price * billedQty,
    });
  }

  const servicesTotal = serviceItems.reduce((sum, s) => sum + s.subtotal, 0);
  const totalAmount = rt.ratePerNight * nights * roomCount + servicesTotal;

  store.reservations.unshift({
    id: resId,
    reservationCode: resCode,
    guestId: guest.id,
    roomTypeId: rt.id,
    checkInDate: input.checkInDate,
    checkOutDate: input.checkOutDate,
    nights,
    roomCount,
    adults: input.adults,
    children,
    specialRequests: input.specialRequests?.trim() || null,
    status: "pending",
    ratePerNight: rt.ratePerNight,
    servicesTotal,
    totalAmount,
    currency: rt.currency,
    createdAt: new Date().toISOString(),
  });

  if (serviceItems.length > 0) {
    store.reservationServices = [...(store.reservationServices ?? []), ...serviceItems];
  }

  store.payments.push({
    id: nextDemoId(store, "pay"),
    reservationId: resId,
    amount: totalAmount,
    currency: rt.currency,
    status: "unpaid",
    method: null,
    paidAt: null,
    notes: null,
  });

  writeDemoStore(store);
  const created = store.reservations.find((r) => r.id === resId)!;
  return buildDemoReservationItem(store, created);
}

export async function submitOwnPayment(input: {
  reservationId: string;
  method: PaymentMethod;
  notes?: string | null;
  proofFile?: File | null;
  proofPath?: string | null;
}): Promise<PaymentRecordItem> {
  let resolvedProofPath = input.proofPath?.trim() || null;
  if (resolvedProofPath && /^data:/i.test(resolvedProofPath)) {
    throw new Error("Base64 data URLs are not allowed for payment proofs.");
  }
  if (input.proofFile) {
    resolvedProofPath = await uploadPaymentProof(input.reservationId, input.proofFile);
  }

  const client = getSupabaseClient();
  if (client) {
    if (!resolvedProofPath) {
      const { data: existingPay } = await client
        .from("payments")
        .select("proof_path")
        .eq("reservation_id", input.reservationId)
        .maybeSingle();
      resolvedProofPath =
        typeof existingPay?.proof_path === "string" && existingPay.proof_path.trim()
          ? existingPay.proof_path.trim()
          : null;
    }
    if (!resolvedProofPath) {
      throw new Error("Payment proof upload (PNG, JPG, or PDF) is required.");
    }

    const { data, error } = await client.rpc("submit_own_payment", {
      p_reservation_id: input.reservationId,
      p_method: input.method,
      p_notes: input.notes?.trim() || null,
      p_proof_path: resolvedProofPath,
    });
    if (error || !data) {
      throw new Error(resolveFriendlyError(error, "Unable to submit payment details."));
    }
    const row = data as Record<string, unknown>;
    return {
      id: String(row.id),
      reservationId: String(row.reservation_id),
      amount: Number(row.amount),
      currency: String(row.currency ?? "IDR"),
      status: row.status as PaymentStatus,
      method: (row.method as PaymentMethod | null) ?? null,
      paidAt: typeof row.paid_at === "string" ? row.paid_at : null,
      notes: typeof row.notes === "string" ? row.notes : null,
      proofPath: typeof row.proof_path === "string" ? row.proof_path : null,
    };
  }

  const store = readDemoStore();
  const reservation = store.reservations.find((r) => r.id === input.reservationId);
  if (!reservation) {
    throw new Error("Reservation not found.");
  }
  if (reservation.status === "cancelled") {
    throw new Error("Cannot submit payment for a cancelled reservation.");
  }
  const payment = store.payments.find((p) => p.reservationId === input.reservationId);
  if (!payment) {
    throw new Error("Payment record not found.");
  }
  if (payment.status === "paid") {
    throw new Error("Payment is already marked as paid.");
  }
  const finalProofPath = resolvedProofPath ?? payment.proofPath ?? null;
  if (!finalProofPath) {
    throw new Error("Payment proof upload (PNG, JPG, or PDF) is required.");
  }
  payment.method = input.method;
  if (input.notes?.trim()) {
    payment.notes = input.notes.trim();
  }
  payment.proofPath = finalProofPath;
  writeDemoStore(store);
  return { ...payment };
}

export async function verifyPaymentStatus(input: {
  paymentId: string;
  status: PaymentStatus;
  method?: PaymentMethod | null;
  notes?: string | null;
}): Promise<void> {
  const session = getAuthSession();
  const client = getSupabaseClient();
  if (client) {
    const patch: Record<string, unknown> = {
      status: input.status,
      paid_at: input.status === "paid" ? new Date().toISOString() : null,
      recorded_by: input.status === "paid" ? (session?.id ?? null) : null,
    };
    if (input.method !== undefined) patch.method = input.method;
    if (input.notes !== undefined) patch.notes = input.notes;

    const { error } = await client.from("payments").update(patch).eq("id", input.paymentId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to update payment status."));
    }
    return;
  }

  const store = readDemoStore();
  const payment = store.payments.find((p) => p.id === input.paymentId);
  if (!payment) {
    throw new Error("Payment record not found.");
  }
  payment.status = input.status;
  payment.paidAt = input.status === "paid" ? new Date().toISOString() : null;
  if (input.method !== undefined) payment.method = input.method;
  if (input.notes !== undefined) payment.notes = input.notes;
  writeDemoStore(store);
}

export async function confirmReservation(reservationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("confirm_reservation", {
      p_reservation_id: reservationId,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to confirm reservation."));
    }
    return;
  }

  const store = readDemoStore();
  const res = store.reservations.find((r) => r.id === reservationId);
  if (!res || res.status !== "pending") {
    throw new Error("Only pending reservations can be confirmed.");
  }
  res.status = "confirmed";
  writeDemoStore(store);
}

export async function cancelReservation(reservationId: string, reason?: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("cancel_reservation", {
      p_reservation_id: reservationId,
      p_reason: reason?.trim() || null,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to cancel reservation."));
    }
    return;
  }

  const store = readDemoStore();
  const res = store.reservations.find((r) => r.id === reservationId);
  if (!res) throw new Error("Reservation not found.");
  if (res.status !== "pending" && res.status !== "confirmed") {
    throw new Error(`A ${res.status} reservation cannot be cancelled.`);
  }

  const nowIso = new Date().toISOString();
  const releasedRoomIds: string[] = [];
  for (const alloc of store.allocations) {
    if (alloc.reservationId === reservationId && alloc.releasedAt === null) {
      alloc.releasedAt = nowIso;
      alloc.releaseReason = reason?.trim() || "Reservation cancelled";
      releasedRoomIds.push(alloc.roomId);
    }
  }
  for (const roomId of releasedRoomIds) {
    const room = store.rooms.find((r) => r.id === roomId);
    const stillActive = store.allocations.some((a) => a.roomId === roomId && a.releasedAt === null);
    if (room && room.occupancyStatus === "reserved" && !stillActive) {
      room.occupancyStatus = "available";
    }
  }
  res.status = "cancelled";
  writeDemoStore(store);
}

export async function allocateRoom(input: {
  reservationId: string;
  roomId: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("allocate_room", {
      p_reservation_id: input.reservationId,
      p_room_id: input.roomId,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to allocate room."));
    }
    return;
  }

  const store = readDemoStore();
  const res = store.reservations.find((r) => r.id === input.reservationId);
  if (!res || (res.status !== "pending" && res.status !== "confirmed")) {
    throw new Error("Rooms can only be allocated to pending or confirmed reservations.");
  }
  const room = store.rooms.find((r) => r.id === input.roomId);
  if (!room || !room.isActive) {
    throw new Error("Selected physical room is inactive or missing.");
  }
  if (room.roomTypeId !== res.roomTypeId) {
    throw new Error("Allocated room must match the reservation room type.");
  }
  const overlap = store.allocations.some(
    (a) =>
      a.roomId === input.roomId &&
      a.releasedAt === null &&
      a.checkInDate < res.checkOutDate &&
      res.checkInDate < a.checkOutDate,
  );
  if (overlap) {
    throw new Error("Room is already allocated for overlapping dates.");
  }

  const activeForRes = store.allocations.filter(
    (a) => a.reservationId === res.id && a.releasedAt === null,
  );
  if (activeForRes.length >= res.roomCount) {
    // Release existing single allocation so receptionist can swap room cleanly
    const existing = activeForRes[0];
    existing.releasedAt = new Date().toISOString();
    existing.releaseReason = "Reassigned by receptionist";
    const oldRoom = store.rooms.find((r) => r.id === existing.roomId);
    if (oldRoom && oldRoom.occupancyStatus === "reserved") {
      oldRoom.occupancyStatus = "available";
    }
  }

  store.allocations.push({
    id: nextDemoId(store, "alloc"),
    reservationId: res.id,
    roomId: room.id,
    checkInDate: res.checkInDate,
    checkOutDate: res.checkOutDate,
    releasedAt: null,
    releaseReason: null,
  });

  if (room.occupancyStatus === "available") {
    room.occupancyStatus = "reserved";
  }

  writeDemoStore(store);
}

export async function releaseRoom(allocationId: string, reason?: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("release_room", {
      p_reservation_room_id: allocationId,
      p_reason: reason?.trim() || null,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to release room allocation."));
    }
    return;
  }

  const store = readDemoStore();
  const alloc = store.allocations.find((a) => a.id === allocationId && a.releasedAt === null);
  if (!alloc) {
    throw new Error("Allocation not found or already released.");
  }
  alloc.releasedAt = new Date().toISOString();
  alloc.releaseReason = reason?.trim() || "Released by staff";
  const room = store.rooms.find((r) => r.id === alloc.roomId);
  const stillActive = store.allocations.some(
    (a) => a.roomId === alloc.roomId && a.releasedAt === null,
  );
  if (room && room.occupancyStatus === "reserved" && !stillActive) {
    room.occupancyStatus = "available";
  }
  writeDemoStore(store);
}

export async function checkInReservation(reservationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("check_in_reservation", {
      p_reservation_id: reservationId,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Check-in failed."));
    }
    return;
  }

  const store = readDemoStore();
  const res = store.reservations.find((r) => r.id === reservationId);
  if (!res) throw new Error("Reservation not found.");
  if (res.status !== "confirmed") {
    throw new Error("Only confirmed reservations can be checked in.");
  }
  const activeAllocations = store.allocations.filter(
    (a) => a.reservationId === res.id && a.releasedAt === null,
  );
  if (activeAllocations.length !== res.roomCount) {
    throw new Error(`Reservation requires ${res.roomCount} allocated room(s) before check-in.`);
  }

  for (const alloc of activeAllocations) {
    const room = store.rooms.find((r) => r.id === alloc.roomId);
    if (!room || room.housekeepingStatus !== "clean") {
      throw new Error(
        `Room ${room?.roomNumber ?? ""} must be marked Clean by housekeeping before check-in.`,
      );
    }
  }

  for (const alloc of activeAllocations) {
    const room = store.rooms.find((r) => r.id === alloc.roomId);
    if (room) {
      room.occupancyStatus = "occupied";
    }
  }
  res.status = "checked_in";
  writeDemoStore(store);
}

export async function checkOutReservation(reservationId: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc("check_out_reservation", {
      p_reservation_id: reservationId,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Check-out failed."));
    }
    return;
  }

  const store = readDemoStore();
  const res = store.reservations.find((r) => r.id === reservationId);
  if (!res) throw new Error("Reservation not found.");
  if (res.status !== "checked_in") {
    throw new Error("Only checked-in reservations can be checked out.");
  }

  const nowIso = new Date().toISOString();
  const activeAllocations = store.allocations.filter(
    (a) => a.reservationId === res.id && a.releasedAt === null,
  );

  for (const alloc of activeAllocations) {
    alloc.releasedAt = nowIso;
    alloc.releaseReason = "Checked out";
    const room = store.rooms.find((r) => r.id === alloc.roomId);
    if (room) {
      room.occupancyStatus = "available";
      room.housekeepingStatus = "dirty";
      store.tasks.unshift({
        id: nextDemoId(store, "hk"),
        roomId: room.id,
        reservationId: res.id,
        taskType: "checkout_clean",
        status: "dirty",
        assignedTo: null,
        notes: `Checkout cleaning for ${res.reservationCode}`,
        startedAt: null,
        completedAt: null,
        createdAt: nowIso,
      });
    }
  }

  res.status = "completed";
  writeDemoStore(store);
}

const SUPABASE_HOUSEKEEPING_SELECT =
  "*, room:rooms(id,room_number,floor,occupancy_status,housekeeping_status,room_type:room_types(name)), assignee:profiles!housekeeping_tasks_assigned_to_fkey(id,full_name)";

export async function listHousekeepingTasks(): Promise<HousekeepingTaskItem[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from("housekeeping_tasks")
      .select(SUPABASE_HOUSEKEEPING_SELECT)
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to load housekeeping tasks."));
    }

    return (data ?? []).map((row: Record<string, unknown>) => {
      const room = (Array.isArray(row.room) ? row.room[0] : row.room) as Record<
        string,
        unknown
      > | null;
      const roomType = room
        ? ((Array.isArray(room.room_type) ? room.room_type[0] : room.room_type) as Record<
            string,
            unknown
          > | null)
        : null;
      const assignee = (Array.isArray(row.assignee) ? row.assignee[0] : row.assignee) as Record<
        string,
        unknown
      > | null;

      return {
        id: String(row.id),
        roomId: String(row.room_id),
        roomNumber: String(room?.room_number ?? "-"),
        roomTypeName: String(roomType?.name ?? "Room"),
        floor: Number(room?.floor ?? 1),
        occupancyStatus: (room?.occupancy_status as OccupancyStatus) ?? "available",
        housekeepingStatus: (room?.housekeeping_status as HousekeepingStatus) ?? "dirty",
        reservationId: typeof row.reservation_id === "string" ? row.reservation_id : null,
        taskType: row.task_type as HousekeepingTaskType,
        status: row.status as HousekeepingStatus,
        assignedTo: typeof row.assigned_to === "string" ? row.assigned_to : null,
        assigneeName: typeof assignee?.full_name === "string" ? assignee.full_name : null,
        notes: typeof row.notes === "string" ? row.notes : null,
        startedAt: typeof row.started_at === "string" ? row.started_at : null,
        completedAt: typeof row.completed_at === "string" ? row.completed_at : null,
        createdAt: String(row.created_at),
      };
    });
  }

  const store = readDemoStore();
  return store.tasks
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((task) => {
      const room = store.rooms.find((r) => r.id === task.roomId);
      const assignee = task.assignedTo
        ? store.users.find((u) => u.id === task.assignedTo)
        : null;
      return {
        ...task,
        roomNumber: room?.roomNumber ?? "-",
        roomTypeName: room?.roomTypeName ?? "Room",
        floor: room?.floor ?? 1,
        occupancyStatus: room?.occupancyStatus ?? "available",
        housekeepingStatus: room?.housekeepingStatus ?? task.status,
        assigneeName: assignee?.fullName ?? null,
      };
    });
}

export async function updateHousekeepingTask(input: {
  taskId: string;
  status: HousekeepingStatus;
  notes?: string;
}): Promise<void> {
  const session = getAuthSession();
  const client = getSupabaseClient();
  if (client) {
    const patch: Record<string, unknown> = { status: input.status };
    if (session?.id && session.role === "housekeeping") {
      patch.assigned_to = session.id;
    }
    if (input.notes !== undefined) {
      patch.notes = input.notes;
    }
    const { error } = await client
      .from("housekeeping_tasks")
      .update(patch)
      .eq("id", input.taskId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to update housekeeping task."));
    }
    return;
  }

  const store = readDemoStore();
  const task = store.tasks.find((t) => t.id === input.taskId);
  if (!task) {
    throw new Error("Housekeeping task not found.");
  }
  const nowIso = new Date().toISOString();
  task.status = input.status;
  if (session?.id) {
    task.assignedTo = task.assignedTo ?? session.id;
  }
  if (input.notes !== undefined) {
    task.notes = input.notes;
  }
  if (input.status === "cleaning" && !task.startedAt) {
    task.startedAt = nowIso;
  }
  if (input.status === "clean") {
    task.startedAt = task.startedAt ?? nowIso;
    task.completedAt = nowIso;
  }

  const room = store.rooms.find((r) => r.id === task.roomId);
  if (room) {
    room.housekeepingStatus = input.status;
  }
  writeDemoStore(store);
}

export async function createHousekeepingTask(input: {
  roomId: string;
  taskType?: HousekeepingTaskType;
  notes?: string | null;
}): Promise<void> {
  const session = getAuthSession();
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("housekeeping_tasks").insert({
      room_id: input.roomId,
      task_type: input.taskType ?? "stayover_clean",
      status: "dirty",
      notes: input.notes?.trim() || null,
      created_by: session?.id ?? null,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to create housekeeping task."));
    }
    return;
  }

  const store = readDemoStore();
  const room = store.rooms.find((r) => r.id === input.roomId);
  if (!room) throw new Error("Room not found.");

  const nowIso = new Date().toISOString();
  room.housekeepingStatus = "dirty";
  store.tasks.unshift({
    id: nextDemoId(store, "hk"),
    roomId: room.id,
    reservationId: null,
    taskType: input.taskType ?? "stayover_clean",
    status: "dirty",
    assignedTo: null,
    notes: input.notes?.trim() || null,
    startedAt: null,
    completedAt: null,
    createdAt: nowIso,
  });
  writeDemoStore(store);
}

export async function listRooms(): Promise<RoomUnitItem[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from("rooms")
      .select("*, room_type:room_types(id,code,name)")
      .order("room_number", { ascending: true });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to load rooms."));
    }
    return (data ?? []).map((r: Record<string, unknown>) => {
      const rt = (Array.isArray(r.room_type) ? r.room_type[0] : r.room_type) as Record<
        string,
        unknown
      > | null;
      return {
        id: String(r.id),
        roomNumber: String(r.room_number),
        roomTypeId: String(r.room_type_id),
        roomTypeCode: String(rt?.code ?? ""),
        roomTypeName: String(rt?.name ?? "Room"),
        floor: Number(r.floor ?? 1),
        notes: typeof r.notes === "string" ? r.notes : null,
        occupancyStatus: r.occupancy_status as OccupancyStatus,
        housekeepingStatus: r.housekeeping_status as HousekeepingStatus,
        isActive: Boolean(r.is_active),
      };
    });
  }

  const store = readDemoStore();
  return store.rooms.slice().sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
}

export async function saveRoomUnit(input: {
  id?: string;
  roomNumber: string;
  roomTypeId: string;
  floor: number;
  occupancyStatus: OccupancyStatus;
  housekeepingStatus?: HousekeepingStatus;
  isActive: boolean;
  notes?: string | null;
}): Promise<void> {
  const roomNumber = input.roomNumber.trim();
  if (!roomNumber) throw new Error("Room number is required.");

  const client = getSupabaseClient();
  if (client) {
    const payload = {
      room_number: roomNumber,
      room_type_id: input.roomTypeId,
      floor: input.floor,
      occupancy_status: input.occupancyStatus,
      housekeeping_status: input.housekeepingStatus ?? "clean",
      is_active: input.isActive,
      notes: input.notes?.trim() || null,
    };
    const { error } = input.id
      ? await client.from("rooms").update(payload).eq("id", input.id)
      : await client.from("rooms").insert(payload);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to save room unit."));
    }
    return;
  }

  const store = readDemoStore();
  const duplicate = store.rooms.some(
    (r) => r.roomNumber.toLowerCase() === roomNumber.toLowerCase() && r.id !== input.id,
  );
  if (duplicate) {
    throw new Error("This room number is already in use.");
  }
  const rt = store.roomTypes.find((t) => t.id === input.roomTypeId);
  if (!rt) throw new Error("Selected room type not found.");

  if (input.id) {
    const existing = store.rooms.find((r) => r.id === input.id);
    if (!existing) throw new Error("Room not found.");
    existing.roomNumber = roomNumber;
    existing.roomTypeId = rt.id;
    existing.roomTypeCode = rt.code;
    existing.roomTypeName = rt.name;
    existing.floor = input.floor;
    existing.occupancyStatus = input.occupancyStatus;
    existing.housekeepingStatus = input.housekeepingStatus ?? existing.housekeepingStatus;
    existing.isActive = input.isActive;
    existing.notes = input.notes?.trim() || null;
  } else {
    store.rooms.push({
      id: nextDemoId(store, "rm"),
      roomNumber,
      roomTypeId: rt.id,
      roomTypeCode: rt.code,
      roomTypeName: rt.name,
      floor: input.floor,
      occupancyStatus: input.occupancyStatus,
      housekeepingStatus: input.housekeepingStatus ?? "clean",
      isActive: input.isActive,
      notes: input.notes?.trim() || null,
    });
  }
  writeDemoStore(store);
}

export async function deleteRoomUnit(roomId: string): Promise<void> {
  const session = getAuthSession();
  if (!isSuperAdminRole(session?.role)) {
    throw new Error("Only Super Admin can delete room units.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("rooms").delete().eq("id", roomId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to delete room unit."));
    }
    return;
  }

  const store = readDemoStore();
  store.rooms = store.rooms.filter((r) => r.id !== roomId);
  writeDemoStore(store);
}

export async function saveRoomTypeAndRate(input: {
  id?: string;
  name: string;
  description: string;
  capacity: number;
  sizeSqm: number;
  bedType: string;
  ratePerNight: number;
  facilities: string[];
  imageUrl?: string | null;
}): Promise<void> {
  const name = input.name.trim();
  if (!name || !input.description.trim()) {
    throw new Error("Room type name and description are required.");
  }
  if (!Number.isFinite(input.ratePerNight) || input.ratePerNight <= 0) {
    throw new Error("Rate per night must be greater than 0.");
  }
  if (input.imageUrl && /^data:/i.test(input.imageUrl.trim())) {
    throw new Error("Base64 data URLs are not allowed for room images.");
  }

  const code = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const client = getSupabaseClient();
  if (client) {
    let typeId = input.id;
    const cleanImageUrl =
      input.imageUrl !== undefined ? input.imageUrl?.trim() || null : undefined;
    if (typeId) {
      const updatePayload: Record<string, unknown> = {
        name,
        description: input.description.trim(),
        capacity: input.capacity,
        size_sqm: input.sizeSqm,
        bed_type: input.bedType.trim() || "King",
      };
      if (cleanImageUrl !== undefined) {
        updatePayload.image_url = cleanImageUrl;
      }
      const { error } = await client
        .from("room_types")
        .update(updatePayload)
        .eq("id", typeId);
      if (error) throw new Error(resolveFriendlyError(error, "Unable to update room type."));
    } else {
      const { data, error } = await client
        .from("room_types")
        .insert({
          code: code || `room_${Date.now()}`,
          name,
          description: input.description.trim(),
          capacity: input.capacity,
          size_sqm: input.sizeSqm,
          bed_type: input.bedType.trim() || "King",
          image_url: cleanImageUrl ?? null,
          is_active: true,
        })
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(resolveFriendlyError(error, "Unable to create room type."));
      }
      typeId = String(data.id);
    }

    const today = todayIso();
    const { data: activeRates, error: activeRatesError } = await client
      .from("room_rates")
      .select("id, valid_from")
      .eq("room_type_id", typeId)
      .eq("is_active", true);
    if (activeRatesError) {
      throw new Error(resolveFriendlyError(activeRatesError, "Unable to inspect room rates."));
    }

    const sameOrFutureRate = (activeRates ?? []).find((r) => String(r.valid_from) >= today);
    const olderRateIds = (activeRates ?? [])
      .filter((r) => String(r.valid_from) < today)
      .map((r) => String(r.id));

    if (olderRateIds.length > 0) {
      const { error: deactivateError } = await client
        .from("room_rates")
        .update({ is_active: false, valid_to: today })
        .in("id", olderRateIds);
      if (deactivateError) {
        throw new Error(
          resolveFriendlyError(deactivateError, "Unable to close previous room rate."),
        );
      }
    }

    if (sameOrFutureRate) {
      const { error: updateRateError } = await client
        .from("room_rates")
        .update({ rate_per_night: input.ratePerNight })
        .eq("id", sameOrFutureRate.id);
      if (updateRateError) {
        throw new Error(resolveFriendlyError(updateRateError, "Unable to update room rate."));
      }
    } else {
      const { error: rateError } = await client.from("room_rates").insert({
        room_type_id: typeId,
        rate_per_night: input.ratePerNight,
        currency: "IDR",
        valid_from: today,
        valid_to: null,
        is_active: true,
      });
      if (rateError) {
        throw new Error(resolveFriendlyError(rateError, "Unable to update room rate."));
      }
    }

    const cleanFacilities = Array.from(
      new Set(input.facilities.map((f) => f.trim()).filter(Boolean)),
    );
    if (cleanFacilities.length > 0) {
      const facilityIds: string[] = [];
      const { data: existingFacilities } = await client.from("facilities").select("id, code, name");
      const byCode = new Map<string, string>();
      const byName = new Map<string, string>();
      for (const row of existingFacilities ?? []) {
        byCode.set(String(row.code), String(row.id));
        byName.set(String(row.name).trim().toLowerCase(), String(row.id));
      }

      for (const facName of cleanFacilities) {
        const existingId = byName.get(facName.toLowerCase());
        if (existingId) {
          facilityIds.push(existingId);
          continue;
        }
        const rawCode = facName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
        const facCode = rawCode || `fac_${Date.now()}`;
        const codeId = byCode.get(facCode);
        if (codeId) {
          facilityIds.push(codeId);
          continue;
        }
        const { data: insertedFac, error: facInsertError } = await client
          .from("facilities")
          .insert({
            code: facCode,
            name: facName,
            category: "room",
            is_active: true,
          })
          .select("id")
          .single();
        if (!facInsertError && insertedFac) {
          const newFacId = String(insertedFac.id);
          byCode.set(facCode, newFacId);
          byName.set(facName.toLowerCase(), newFacId);
          facilityIds.push(newFacId);
        }
      }

      if (facilityIds.length > 0) {
        const { data: currentLinks } = await client
          .from("room_type_facilities")
          .select("facility_id")
          .eq("room_type_id", typeId);
        const linkedSet = new Set((currentLinks ?? []).map((l) => String(l.facility_id)));
        const missingLinks = facilityIds
          .filter((fid) => !linkedSet.has(fid))
          .map((fid) => ({ room_type_id: typeId, facility_id: fid }));
        if (missingLinks.length > 0) {
          await client.from("room_type_facilities").insert(missingLinks);
        }
        if (isSuperAdminRole(getAuthSession()?.role)) {
          const desiredSet = new Set(facilityIds);
          const staleIds = Array.from(linkedSet).filter((fid) => !desiredSet.has(fid));
          if (staleIds.length > 0) {
            await client
              .from("room_type_facilities")
              .delete()
              .eq("room_type_id", typeId)
              .in("facility_id", staleIds)
              .then(() => undefined, () => undefined);
          }
        }
      }
    }
    return;
  }

  const store = readDemoStore();
  const duplicate = store.roomTypes.some(
    (rt) => rt.name.toLowerCase() === name.toLowerCase() && rt.id !== input.id,
  );
  if (duplicate) {
    throw new Error("This room type name is already in use.");
  }

  if (input.id) {
    const target = store.roomTypes.find((rt) => rt.id === input.id);
    if (!target) throw new Error("Room type not found.");
    target.name = name;
    target.description = input.description.trim();
    target.capacity = input.capacity;
    target.sizeSqm = input.sizeSqm;
    target.bedType = input.bedType.trim() || "King";
    target.ratePerNight = input.ratePerNight;
    target.facilities = input.facilities;
    if (input.imageUrl?.trim()) {
      target.image = input.imageUrl.trim();
    }

    for (const room of store.rooms) {
      if (room.roomTypeId === target.id) {
        room.roomTypeName = name;
      }
    }
  } else {
    store.roomTypes.push({
      id: nextDemoId(store, "rt"),
      code: code || `room_${store.sequence}`,
      name,
      description: input.description.trim(),
      capacity: input.capacity,
      sizeSqm: input.sizeSqm,
      bedType: input.bedType.trim() || "King",
      ratePerNight: input.ratePerNight,
      currency: "IDR",
      facilities: input.facilities,
      image: input.imageUrl?.trim() || getRoomImageByCode(code),
      tag: "CURATED STAY",
      isActive: true,
    });
  }
  writeDemoStore(store);
}

export async function deleteRoomType(roomTypeId: string): Promise<void> {
  const session = getAuthSession();
  if (!isSuperAdminRole(session?.role)) {
    throw new Error("Only Super Admin can delete room types.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("room_types").delete().eq("id", roomTypeId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to delete room type."));
    }
    return;
  }

  const store = readDemoStore();
  store.roomTypes = store.roomTypes.filter((rt) => rt.id !== roomTypeId);
  writeDemoStore(store);
}

export async function listUsers(): Promise<UserAccountItem[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, email, phone, is_active, role:roles(slug)")
      .order("created_at", { ascending: true });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to load users."));
    }
    return (data ?? []).map((row: Record<string, unknown>) => {
      const rawRole = Array.isArray(row.role) ? row.role[0] : row.role;
      const slug = rawRole && typeof rawRole === "object" && "slug" in rawRole ? String(rawRole.slug) : "user";
      return {
        id: String(row.id),
        fullName: String(row.full_name),
        email: String(row.email),
        phone: String(row.phone ?? "-"),
        role: isValidRoleSlug(slug) ? slug : "user",
        isActive: Boolean(row.is_active),
      };
    });
  }

  const store = readDemoStore();
  return store.users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: u.isActive,
  }));
}

export async function saveUserAccount(input: {
  id?: string;
  fullName: string;
  email: string;
  phone: string;
  role: RoleSlug;
  isActive: boolean;
}): Promise<void> {
  const session = getAuthSession();
  const isSuper = isSuperAdminRole(session?.role);

  if (!isSuper && !isCustomerRole(input.role)) {
    throw new Error("Only Super Admin can assign staff or administrator roles.");
  }

  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  if (!fullName || !email || !phone) {
    throw new Error("Full name, email, and phone number are required.");
  }

  const client = getSupabaseClient();
  if (client) {
    if (!input.id) {
      throw new Error(
        "In Supabase mode, users register via /register and are then promoted by Super Admin here.",
      );
    }

    const { data: roleRow, error: roleError } = await client
      .from("roles")
      .select("id")
      .eq("slug", input.role)
      .single();
    if (roleError || !roleRow) {
      throw new Error("Selected role was not found in database.");
    }

    const { error } = await client
      .from("profiles")
      .update({
        full_name: fullName,
        phone,
        role_id: roleRow.id,
        is_active: input.isActive,
      })
      .eq("id", input.id);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to update user profile."));
    }
    return;
  }

  const store = readDemoStore();
  const duplicate = store.users.some(
    (u) => u.email.toLowerCase() === email && u.id !== input.id,
  );
  if (duplicate) {
    throw new Error("This email is already being used by another account.");
  }

  if (input.id) {
    const existing = store.users.find((u) => u.id === input.id);
    if (!existing) throw new Error("User not found.");
    if (!isSuper && !isCustomerRole(existing.role)) {
      throw new Error("Only Super Admin can modify staff or administrator accounts.");
    }
    existing.fullName = fullName;
    existing.email = email;
    existing.phone = phone;
    existing.role = input.role;
    existing.isActive = input.isActive;
  } else {
    store.users.push({
      id: nextDemoId(store, "usr"),
      fullName,
      email,
      phone,
      role: input.role,
      isActive: input.isActive,
    });
  }
  writeDemoStore(store);
}

export async function deleteUserAccount(userId: string): Promise<void> {
  const session = getAuthSession();
  if (!isSuperAdminRole(session?.role)) {
    throw new Error("Only Super Admin can delete user accounts.");
  }
  if (session?.id === userId) {
    throw new Error("You cannot delete your own active session account.");
  }

  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from("profiles").delete().eq("id", userId);
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to delete user profile."));
    }
    return;
  }

  const store = readDemoStore();
  store.users = store.users.filter((u) => u.id !== userId);
  writeDemoStore(store);
}

function enumerateDatesInclusive(from: string, to: string): string[] {
  if (!from || !to || from > to) return [];
  const dates: string[] = [];
  const current = new Date(`${from}T00:00:00`);
  const last = new Date(`${to}T00:00:00`);
  while (current <= last && dates.length < 366) {
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, "0");
    const day = String(current.getDate()).padStart(2, "0");
    dates.push(`${year}-${month}-${day}`);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export async function getOccupancyReport(input: {
  from: string;
  to: string;
}): Promise<OccupancyReportData> {
  const dates = enumerateDatesInclusive(input.from, input.to);
  if (dates.length === 0) {
    throw new Error("Start date must be on or before end date.");
  }
  const exclusiveEnd = addDaysIso(input.to, 1);

  const [rooms, reservations] = await Promise.all([listRooms(), listReservations()]);
  const activeRooms = rooms.filter((r) => r.isActive);
  const totalRooms = activeRooms.length;

  const client = getSupabaseClient();
  let rpcRate: number | null = null;
  let rpcOccupiedNights: number | null = null;
  let rpcAvailableNights: number | null = null;

  if (client) {
    const { data } = await client.rpc("report_occupancy", {
      p_from: input.from,
      p_to: exclusiveEnd,
    });
    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      rpcRate = Number(obj.occupancy_rate ?? 0);
      rpcOccupiedNights = Number(obj.occupied_room_nights ?? 0);
      rpcAvailableNights = Number(obj.available_room_nights ?? 0);
    }
  }

  const nonCancelled = reservations.filter((r) => r.status !== "cancelled");
  const dailyRows: OccupancyDayRow[] = dates.map((date) => {
    let occupied = 0;
    let reserved = 0;

    for (const res of nonCancelled) {
      if (res.checkInDate <= date && date < res.checkOutDate) {
        const count = Math.max(res.roomCount, res.allocatedRooms.length || 1);
        if (res.status === "checked_in" || res.status === "completed") {
          occupied += count;
        } else if (res.status === "confirmed" || res.status === "pending") {
          reserved += count;
        }
      }
    }

    const cappedOccupied = Math.min(occupied, totalRooms);
    const cappedReserved = Math.min(reserved, Math.max(0, totalRooms - cappedOccupied));
    const available = Math.max(0, totalRooms - cappedOccupied - cappedReserved);
    const occupancyPct = totalRooms > 0 ? Math.round((cappedOccupied / totalRooms) * 100) : 0;

    return {
      date,
      occupied: cappedOccupied,
      reserved: cappedReserved,
      available,
      occupancyPct,
    };
  });

  const computedOccupiedNights = dailyRows.reduce((sum, row) => sum + row.occupied, 0);
  const totalCapacityNights = totalRooms * dates.length;
  const computedAvailableNights = Math.max(0, totalCapacityNights - computedOccupiedNights);
  const computedRate =
    totalCapacityNights > 0 ? Math.round((computedOccupiedNights / totalCapacityNights) * 100) : 0;

  return {
    from: input.from,
    to: input.to,
    days: dates.length,
    totalRooms,
    occupiedRoomNights: rpcOccupiedNights ?? computedOccupiedNights,
    availableRoomNights: rpcAvailableNights ?? computedAvailableNights,
    occupancyRate: rpcRate !== null ? Math.round(rpcRate * 100) : computedRate,
    dailyRows,
  };
}

export async function getRevenueReport(input: {
  from: string;
  to: string;
}): Promise<RevenueReportData> {
  const session = getAuthSession();
  if (!isAdminRole(session?.role)) {
    throw new Error("Transaction and revenue reports are restricted to Administrators.");
  }

  const exclusiveEnd = addDaysIso(input.to, 1);
  const reservations = await listReservations();

  const matchingReservations = reservations.filter((r) => {
    if (r.status === "cancelled") return false;
    const createdDay = r.createdAt.slice(0, 10);
    return createdDay >= input.from && createdDay < exclusiveEnd;
  });

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc("report_revenue", {
      p_from: input.from,
      p_to: exclusiveEnd,
    });
    if (error) {
      throw new Error(resolveFriendlyError(error, "Unable to load revenue report."));
    }
    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      return {
        from: input.from,
        to: input.to,
        reservationsCreated: Number(obj.reservations_created ?? matchingReservations.length),
        grossReservationValue: Number(obj.gross_reservation_value ?? 0),
        paidAmount: Number(obj.paid_amount ?? 0),
        unpaidAmount: Number(obj.unpaid_amount ?? 0),
        transactions: matchingReservations,
      };
    }
  }

  const paidAmount = matchingReservations
    .filter((r) => r.payment?.status === "paid")
    .reduce((sum, r) => sum + r.totalAmount, 0);
  const unpaidAmount = matchingReservations
    .filter((r) => r.payment?.status !== "paid")
    .reduce((sum, r) => sum + r.totalAmount, 0);

  return {
    from: input.from,
    to: input.to,
    reservationsCreated: matchingReservations.length,
    grossReservationValue: paidAmount + unpaidAmount,
    paidAmount,
    unpaidAmount,
    transactions: matchingReservations,
  };
}

export function useHotelRefreshSignal(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    return subscribeHotelData(() => {
      setTick((value) => value + 1);
    });
  }, []);

  return tick;
}

export async function clearAllAuthAndDemoSession(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => undefined);
  }
  clearAuthSession();
}
