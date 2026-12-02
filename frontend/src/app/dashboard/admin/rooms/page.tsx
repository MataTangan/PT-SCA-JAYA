"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import AdminSidebar from "@/components/admin/Sidebar";
import AdminTopbar from "@/components/admin/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  deleteAdditionalService,
  deleteRoomType,
  deleteRoomUnit,
  formatRupiah,
  formatServiceCategoryLabel,
  formatServicePricingUnit,
  listAdditionalServices,
  listRoomTypes,
  listRooms,
  saveAdditionalService,
  saveRoomTypeAndRate,
  saveRoomUnit,
  uploadRoomTypeImage,
  useHotelRefreshSignal,
  validateRoomImageFile,
  type AdditionalServiceCategory,
  type AdditionalServiceItem,
  type HousekeepingStatus,
  type OccupancyStatus,
  type RoomTypeItem,
  type RoomUnitItem,
  type ServicePricingUnit,
} from "@/lib/hotelService";
import { canDeleteResources, canOverrideSystemPricing, useAuthSession } from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

type ActiveTab = "unit" | "type" | "service";
type RoomFilterValue = "all" | "available" | "occupied" | "reserved" | "inactive";

const SERVICE_CATEGORY_OPTIONS: { value: AdditionalServiceCategory; label: string }[] = [
  { value: "dining", label: "Dining (Breakfast)" },
  { value: "wellness", label: "Spa & Wellness" },
  { value: "event", label: "Hall & Events" },
  { value: "transport", label: "Airport & Transport" },
  { value: "comfort", label: "Room Comfort (Extra Bed)" },
];

const SERVICE_PRICING_UNIT_OPTIONS: { value: ServicePricingUnit; label: string }[] = [
  { value: "per_stay", label: "Per Stay" },
  { value: "per_night", label: "Per Night" },
  { value: "per_guest", label: "Per Guest" },
  { value: "per_event", label: "Per Event / Rental" },
];

const SERVICE_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const FILTER_STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "available", label: "Available" },
  { value: "occupied", label: "Occupied" },
  { value: "reserved", label: "Reserved" },
  { value: "inactive", label: "Maintenance / Inactive" },
];

const ROOM_STATUS_FORM_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "occupied", label: "Occupied" },
  { value: "reserved", label: "Reserved" },
  { value: "inactive", label: "Maintenance / Inactive" },
];

const HOUSEKEEPING_OPTIONS = [
  { value: "clean", label: "Clean" },
  { value: "cleaning", label: "Cleaning" },
  { value: "dirty", label: "Dirty" },
];

const FLOOR_OPTIONS = [
  { value: "1", label: "Floor 1" },
  { value: "2", label: "Floor 2" },
  { value: "3", label: "Floor 3" },
  { value: "4", label: "Floor 4" },
];

function getRoomDisplayStatus(room: RoomUnitItem): { label: string; style: string } {
  if (!room.isActive) {
    return { label: "Maintenance", style: "bg-[#F3E2DF] text-[#8F4339]" };
  }
  switch (room.occupancyStatus) {
    case "available":
      return { label: "Available", style: "bg-[#E7EEE5] text-[#35553A]" };
    case "occupied":
      return { label: "Occupied", style: "bg-[#E5E9EC] text-[#192B35]" };
    case "reserved":
      return { label: "Reserved", style: "bg-[#F4EBD9] text-[#785E33]" };
  }
}

function getHousekeepingBadge(status: HousekeepingStatus): { label: string; style: string } {
  switch (status) {
    case "clean":
      return { label: "Clean", style: "bg-[#E7EEE5] text-[#35553A]" };
    case "cleaning":
      return { label: "Cleaning", style: "bg-[#F4EBD9] text-[#785E33]" };
    case "dirty":
      return { label: "Dirty", style: "bg-[#F3E2DF] text-[#8F4339]" };
  }
}

export default function AdminRoomsPage() {
  const { session } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();
  const canDelete = canDeleteResources(session?.role);
  const canOverridePricing = canOverrideSystemPricing(session?.role);

  const [rooms, setRooms] = useState<RoomUnitItem[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([]);
  const [additionalServices, setAdditionalServices] = useState<AdditionalServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("unit");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<RoomFilterValue>("all");
  const [unitPage, setUnitPage] = useState(1);
  const [typePage, setTypePage] = useState(1);
  const [servicePage, setServicePage] = useState(1);

  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [modalError, setModalError] = useState("");

  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [confirmDeleteTypeId, setConfirmDeleteTypeId] = useState<string | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<string | null>(null);

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomUnitItem | null>(null);
  const [roomForm, setRoomForm] = useState({
    roomNumber: "",
    roomTypeId: "",
    floor: "1",
    status: "available" as RoomFilterValue,
    housekeepingStatus: "clean" as HousekeepingStatus,
    notes: "",
  });

  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<RoomTypeItem | null>(null);
  const [typeForm, setTypeForm] = useState({
    name: "",
    description: "",
    capacity: "2",
    sizeSqm: "24",
    bedType: "Queen Bed",
    facilities: "",
    ratePerNight: "",
  });
  const [typeImageFile, setTypeImageFile] = useState<File | null>(null);
  const [typeImagePreviewUrl, setTypeImagePreviewUrl] = useState<string | null>(null);

  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<AdditionalServiceItem | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: "",
    category: "dining" as AdditionalServiceCategory,
    description: "",
    price: "",
    pricingUnit: "per_stay" as ServicePricingUnit,
    status: "active" as "active" | "inactive",
  });

  useEffect(() => {
    if (!typeImagePreviewUrl) return;
    return () => {
      URL.revokeObjectURL(typeImagePreviewUrl);
    };
  }, [typeImagePreviewUrl]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([listRooms(), listRoomTypes(false), listAdditionalServices(false)])
      .then(([roomRows, typeRows, serviceRows]) => {
        if (cancelled) return;
        setRooms(roomRows);
        setRoomTypes(typeRows);
        setAdditionalServices(serviceRows);
        setErrorMsg("");
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load room inventory.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  useEffect(() => {
    if (!showRoomModal && !showTypeModal && !showServiceModal) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowRoomModal(false);
        setShowTypeModal(false);
        setShowServiceModal(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showRoomModal, showTypeModal, showServiceModal]);

  async function refreshInventory() {
    const [roomRows, typeRows, serviceRows] = await Promise.all([
      listRooms(),
      listRoomTypes(false),
      listAdditionalServices(false),
    ]);
    setRooms(roomRows);
    setRoomTypes(typeRows);
    setAdditionalServices(serviceRows);
  }

  const filteredRooms = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return rooms.filter((room) => {
      const matchesSearch =
        !keyword ||
        room.roomNumber.toLowerCase().includes(keyword) ||
        room.roomTypeName.toLowerCase().includes(keyword) ||
        (room.notes ?? "").toLowerCase().includes(keyword);

      const matchesStatus =
        filterStatus === "all"
          ? true
          : filterStatus === "inactive"
            ? !room.isActive
            : room.isActive && room.occupancyStatus === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [rooms, search, filterStatus]);

  const filteredTypes = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return roomTypes.filter(
      (type) =>
        !keyword ||
        type.name.toLowerCase().includes(keyword) ||
        type.description.toLowerCase().includes(keyword) ||
        type.facilities.join(" ").toLowerCase().includes(keyword),
    );
  }, [roomTypes, search]);

  const filteredServices = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return additionalServices.filter(
      (svc) =>
        !keyword ||
        svc.name.toLowerCase().includes(keyword) ||
        svc.category.toLowerCase().includes(keyword) ||
        svc.description.toLowerCase().includes(keyword),
    );
  }, [additionalServices, search]);

  const pageSize = 5;
  const totalUnitPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safeUnitPage = Math.min(unitPage, totalUnitPages);
  const paginatedRooms = filteredRooms.slice(
    (safeUnitPage - 1) * pageSize,
    safeUnitPage * pageSize,
  );

  const totalTypePages = Math.max(1, Math.ceil(filteredTypes.length / pageSize));
  const safeTypePage = Math.min(typePage, totalTypePages);
  const paginatedTypes = filteredTypes.slice(
    (safeTypePage - 1) * pageSize,
    safeTypePage * pageSize,
  );

  const totalServicePages = Math.max(1, Math.ceil(filteredServices.length / pageSize));
  const safeServicePage = Math.min(servicePage, totalServicePages);
  const paginatedServices = filteredServices.slice(
    (safeServicePage - 1) * pageSize,
    safeServicePage * pageSize,
  );

  const totalRooms = rooms.length;
  const availableRooms = rooms.filter(
    (r) => r.isActive && r.occupancyStatus === "available",
  ).length;
  const occupiedRooms = rooms.filter((r) => r.isActive && r.occupancyStatus === "occupied").length;
  const maintenanceRooms = rooms.filter((r) => !r.isActive).length;

  const roomTypeOptions = useMemo(
    () => roomTypes.map((rt) => ({ value: rt.id, label: rt.name })),
    [roomTypes],
  );

  function openAddRoom() {
    setEditingRoom(null);
    setModalError("");
    setRoomForm({
      roomNumber: "",
      roomTypeId: roomTypes[0]?.id ?? "",
      floor: "1",
      status: "available",
      housekeepingStatus: "clean",
      notes: "",
    });
    setShowRoomModal(true);
  }

  function openEditRoom(room: RoomUnitItem) {
    setEditingRoom(room);
    setModalError("");
    setRoomForm({
      roomNumber: room.roomNumber,
      roomTypeId: room.roomTypeId,
      floor: String(room.floor),
      status: room.isActive ? room.occupancyStatus : "inactive",
      housekeepingStatus: room.housekeepingStatus,
      notes: room.notes ?? "",
    });
    setShowRoomModal(true);
  }

  async function handleDeleteRoom(room: RoomUnitItem) {
    if (!canDelete) return;
    setErrorMsg("");
    setFeedback("");
    try {
      await deleteRoomUnit(room.id);
      await refreshInventory();
      setConfirmDeleteRoomId(null);
      setFeedback(`Room unit ${room.roomNumber} deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to delete room unit.");
    }
  }

  async function handleRoomSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError("");
    setFeedback("");

    const roomNumber = roomForm.roomNumber.trim();
    if (!roomNumber) {
      setModalError("Room number is required.");
      return;
    }
    if (!roomForm.roomTypeId) {
      setModalError("Please select a room type.");
      return;
    }

    const isActive = roomForm.status !== "inactive";
    const occupancyStatus: OccupancyStatus = isActive
      ? (roomForm.status as OccupancyStatus)
      : "available";

    setSubmitting(true);
    try {
      await saveRoomUnit({
        id: editingRoom?.id,
        roomNumber,
        roomTypeId: roomForm.roomTypeId,
        floor: Number(roomForm.floor) || 1,
        occupancyStatus,
        housekeepingStatus: roomForm.housekeepingStatus,
        isActive,
        notes: roomForm.notes.trim() || null,
      });
      await refreshInventory();
      setShowRoomModal(false);
      setFeedback(
        editingRoom
          ? `Room unit ${roomNumber} updated.`
          : `Room unit ${roomNumber} added to inventory.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Unable to save room unit.");
    } finally {
      setSubmitting(false);
    }
  }

  function openAddType() {
    setEditingType(null);
    setModalError("");
    setTypeImageFile(null);
    setTypeImagePreviewUrl(null);
    setTypeForm({
      name: "",
      description: "",
      capacity: "2",
      sizeSqm: "24",
      bedType: "Queen Bed",
      facilities: "",
      ratePerNight: "",
    });
    setShowTypeModal(true);
  }

  function openEditType(type: RoomTypeItem) {
    setEditingType(type);
    setModalError("");
    setTypeImageFile(null);
    setTypeImagePreviewUrl(null);
    setTypeForm({
      name: type.name,
      description: type.description,
      capacity: String(type.capacity),
      sizeSqm: String(type.sizeSqm),
      bedType: type.bedType,
      facilities: type.facilities.join(", "),
      ratePerNight: String(type.ratePerNight),
    });
    setShowTypeModal(true);
  }

  async function handleDeleteType(type: RoomTypeItem) {
    if (!canDelete) return;
    setErrorMsg("");
    setFeedback("");
    try {
      await deleteRoomType(type.id);
      await refreshInventory();
      setConfirmDeleteTypeId(null);
      setFeedback(`Room type ${type.name} deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to delete room type.");
    }
  }

  async function handleTypeSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError("");
    setFeedback("");

    const name = typeForm.name.trim();
    const description = typeForm.description.trim();
    const ratePerNight = Number(typeForm.ratePerNight);
    const capacity = Number(typeForm.capacity);
    const sizeSqm = Number(typeForm.sizeSqm);
    const bedType = typeForm.bedType.trim();
    const facilities = typeForm.facilities
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!name || !description || facilities.length === 0) {
      setModalError("Name, description, and at least one facility are required.");
      return;
    }
    if (!Number.isFinite(ratePerNight) || ratePerNight <= 0) {
      setModalError("Room rate must be greater than 0.");
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setModalError("Room capacity must be at least 1 guest.");
      return;
    }
    if (!Number.isFinite(sizeSqm) || sizeSqm < 1) {
      setModalError("Room size must be at least 1 sqm.");
      return;
    }

    setSubmitting(true);
    try {
      let uploadedImageUrl: string | undefined;
      if (typeImageFile) {
        validateRoomImageFile(typeImageFile);
        uploadedImageUrl = await uploadRoomTypeImage(editingType?.code ?? name, typeImageFile);
      }

      await saveRoomTypeAndRate({
        id: editingType?.id,
        name,
        description,
        capacity,
        sizeSqm,
        bedType: bedType || "Queen Bed",
        ratePerNight,
        facilities,
        ...(uploadedImageUrl ? { imageUrl: uploadedImageUrl } : {}),
      });
      await refreshInventory();
      setShowTypeModal(false);
      setFeedback(
        editingType ? `Room type ${name} and nightly rate updated.` : `Room type ${name} added.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Unable to save room type.");
    } finally {
      setSubmitting(false);
    }
  }

  function openAddService() {
    setEditingService(null);
    setModalError("");
    setServiceForm({
      name: "",
      category: "dining",
      description: "",
      price: "",
      pricingUnit: "per_stay",
      status: "active",
    });
    setShowServiceModal(true);
  }

  function openEditService(svc: AdditionalServiceItem) {
    setEditingService(svc);
    setModalError("");
    setServiceForm({
      name: svc.name,
      category: svc.category,
      description: svc.description,
      price: String(svc.price),
      pricingUnit: svc.pricingUnit,
      status: svc.isActive ? "active" : "inactive",
    });
    setShowServiceModal(true);
  }

  async function handleDeleteService(svc: AdditionalServiceItem) {
    if (!canDelete) return;
    setErrorMsg("");
    setFeedback("");
    try {
      await deleteAdditionalService(svc.id);
      await refreshInventory();
      setConfirmDeleteServiceId(null);
      setFeedback(`Additional service "${svc.name}" deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to delete additional service.");
    }
  }

  async function handleServiceSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError("");
    setFeedback("");

    const name = serviceForm.name.trim();
    const description = serviceForm.description.trim();
    const price = Number(serviceForm.price);

    if (!name || !description) {
      setModalError("Service name and description are required.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setModalError("Service price must be greater than 0.");
      return;
    }

    setSubmitting(true);
    try {
      await saveAdditionalService({
        id: editingService?.id,
        name,
        category: serviceForm.category,
        description,
        price,
        pricingUnit: serviceForm.pricingUnit,
        isActive: serviceForm.status === "active",
      });
      await refreshInventory();
      setShowServiceModal(false);
      setFeedback(
        editingService
          ? `Additional service "${name}" updated.`
          : `Additional service "${name}" added.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Unable to save additional service.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <AdminSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <AdminTopbar />

        <main className="w-full min-w-0 px-4 pb-10 pt-[84px] sm:px-6 md:px-8 md:pb-16 md:pt-[74px]">
          {/* Page Title */}
          <section className="mb-7">
            <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Room Management
            </h1>
            <p className="mt-1 text-[13px] text-[#615A50]">
              Room types, physical units, facilities, status, and nightly rates.
              {canOverridePricing
                ? " Super Admin privileges active: system pricing overrides and deletion enabled."
                : ""}
            </p>
          </section>

          {feedback && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
            >
              {feedback}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-4 py-3 text-xs font-medium text-[#8F4339]"
            >
              {errorMsg}
            </div>
          )}

          {/* Room Summary */}
          <section className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Total Room Units", value: loading ? "..." : totalRooms, color: "#C6A46A" },
              {
                label: "Available Rooms",
                value: loading ? "..." : availableRooms,
                color: "#A5B1A0",
              },
              { label: "Occupied Rooms", value: loading ? "..." : occupiedRooms, color: "#192B35" },
              {
                label: "Maintenance / Inactive",
                value: loading ? "..." : maintenanceRooms,
                color: "#C58A80",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="min-w-0 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-4"
                style={{ borderTop: `4px solid ${item.color}` }}
              >
                <p className="font-heading text-3xl font-semibold text-[#192B35]">{item.value}</p>
                <p className="mt-2 text-xs text-[#575148] sm:text-sm">{item.label}</p>
              </div>
            ))}
          </section>

          {/* Main Panel with Separated Inventory & Services Tabs */}
          <section className="min-w-0 rounded-[20px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-5 md:p-6">
            {/* Tabs */}
            <div className="mb-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("type");
                  setSearch("");
                  setTypePage(1);
                  setConfirmDeleteRoomId(null);
                  setConfirmDeleteTypeId(null);
                  setConfirmDeleteServiceId(null);
                }}
                className={`min-h-[44px] rounded-xl border px-5 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] ${
                  activeTab === "type"
                    ? "border-[#192B35] bg-[#192B35] text-white"
                    : "border-[#E2D8C8] bg-[#FFFDFA] text-[#192B35] hover:bg-[#F5F0E8]"
                }`}
              >
                Room Categories &amp; Rates
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("unit");
                  setSearch("");
                  setUnitPage(1);
                  setConfirmDeleteRoomId(null);
                  setConfirmDeleteTypeId(null);
                  setConfirmDeleteServiceId(null);
                }}
                className={`min-h-[44px] rounded-xl border px-5 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] ${
                  activeTab === "unit"
                    ? "border-[#192B35] bg-[#192B35] text-white"
                    : "border-[#E2D8C8] bg-[#FFFDFA] text-[#192B35] hover:bg-[#F5F0E8]"
                }`}
              >
                Room Units
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("service");
                  setSearch("");
                  setServicePage(1);
                  setConfirmDeleteRoomId(null);
                  setConfirmDeleteTypeId(null);
                  setConfirmDeleteServiceId(null);
                }}
                className={`min-h-[44px] rounded-xl border px-5 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] ${
                  activeTab === "service"
                    ? "border-[#192B35] bg-[#192B35] text-white"
                    : "border-[#E2D8C8] bg-[#FFFDFA] text-[#192B35] hover:bg-[#F5F0E8]"
                }`}
              >
                Paid Add-On Services
              </button>
            </div>

            {/* Search, Filter, and Add Button */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <input
                type="text"
                placeholder={
                  activeTab === "unit"
                    ? "Search room number or category..."
                    : activeTab === "service"
                      ? "Search paid service or category..."
                      : "Search room category..."
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setUnitPage(1);
                  setTypePage(1);
                  setServicePage(1);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2 text-sm text-[#192B35] outline-none focus:border-[#C6A46A] sm:w-[260px]"
              />

              {activeTab === "unit" && (
                <SelectDropdown
                  ariaLabel="Filter room status"
                  value={filterStatus}
                  onChange={(val) => {
                    setFilterStatus(val as RoomFilterValue);
                    setUnitPage(1);
                  }}
                  options={FILTER_STATUS_OPTIONS}
                  className="w-full sm:w-[210px]"
                />
              )}

              <button
                type="button"
                onClick={
                  activeTab === "unit"
                    ? openAddRoom
                    : activeTab === "service"
                      ? openAddService
                      : openAddType
                }
                disabled={activeTab === "unit" && roomTypes.length === 0}
                className="min-h-[44px] w-full rounded-xl bg-[#C6A46A] px-5 py-2.5 text-sm font-semibold text-[#192B35] transition hover:bg-[#B8955D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#192B35] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto sm:w-auto"
              >
                {activeTab === "unit"
                  ? "+ Add Room Unit"
                  : activeTab === "service"
                    ? "+ Add Paid Service"
                    : "+ Add Room Category"}
              </button>
            </div>

            {/* ROOM UNITS TAB */}
            {activeTab === "unit" && (
              <>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[720px] table-fixed text-left text-xs md:min-w-0">
                    <thead className="border-b border-[#E2D8C8] text-[11px] uppercase text-[#615A50]">
                      <tr>
                        <th className="w-[6%] px-2 py-3 font-medium">No.</th>
                        <th className="w-[18%] px-2 py-3 font-medium">Room</th>
                        <th className="w-[20%] px-2 py-3 font-medium">Type</th>
                        <th className="w-[12%] px-2 py-3 font-medium">Floor</th>
                        <th className="w-[16%] px-2 py-3 font-medium">Occupancy</th>
                        <th className="w-[14%] px-2 py-3 font-medium">Housekeeping</th>
                        <th className="w-[14%] px-2 py-3 text-center font-medium">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            Loading room units...
                          </td>
                        </tr>
                      ) : paginatedRooms.length > 0 ? (
                        paginatedRooms.map((room, index) => {
                          const display = getRoomDisplayStatus(room);
                          const hk = getHousekeepingBadge(room.housekeepingStatus);
                          const confirming = confirmDeleteRoomId === room.id;

                          return (
                            <tr
                              key={room.id}
                              className="border-b border-[#EEEAE3] hover:bg-[#FAF9F6]"
                            >
                              <td className="px-2 py-3 text-[#615A50]">
                                {(safeUnitPage - 1) * pageSize + index + 1}
                              </td>
                              <td className="break-words px-2 py-3 font-semibold text-[#192B35]">
                                {room.roomNumber}
                                {room.notes && (
                                  <p className="mt-0.5 text-[11px] font-normal text-[#6E655A]">
                                    {room.notes}
                                  </p>
                                )}
                              </td>
                              <td className="break-words px-2 py-3">{room.roomTypeName}</td>
                              <td className="px-2 py-3">Floor {room.floor}</td>
                              <td className="px-2 py-3">
                                <span
                                  className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${display.style}`}
                                >
                                  {display.label}
                                </span>
                              </td>
                              <td className="px-2 py-3">
                                <span
                                  className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${hk.style}`}
                                >
                                  {hk.label}
                                </span>
                              </td>
                              <td className="px-2 py-3 text-center">
                                {confirming ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRoom(room)}
                                      className="font-semibold text-[#8F4339] hover:underline"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteRoomId(null)}
                                      className="text-[11px] text-[#615A50] hover:underline"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => openEditRoom(room)}
                                      className="font-medium text-[#785E33] hover:underline"
                                    >
                                      Edit
                                    </button>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteRoomId(room.id)}
                                        className="font-medium text-[#8F4339] hover:underline"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            No room units match your filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={safeUnitPage}
                  totalItems={filteredRooms.length}
                  pageSize={pageSize}
                  onPageChange={setUnitPage}
                  itemLabel="room units"
                  className="mt-4"
                />
              </>
            )}

            {/* ROOM TYPES AND RATES TAB */}
            {activeTab === "type" && (
              <>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[850px] table-fixed text-left text-xs md:min-w-0">
                    <thead className="border-b border-[#E2D8C8] text-[10px] uppercase text-[#615A50]">
                      <tr>
                        <th className="w-[5%] px-2 py-3 font-medium">No.</th>
                        <th className="w-[16%] px-2 py-3 font-medium">Room Type</th>
                        <th className="w-[22%] px-2 py-3 font-medium">Description</th>
                        <th className="w-[11%] px-2 py-3 font-medium">Capacity</th>
                        <th className="w-[19%] px-2 py-3 font-medium">Facilities</th>
                        <th className="w-[14%] px-2 py-3 font-medium">Rate / Night</th>
                        <th className="w-[13%] px-2 py-3 text-center font-medium">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            Loading room types...
                          </td>
                        </tr>
                      ) : paginatedTypes.length > 0 ? (
                        paginatedTypes.map((type, index) => {
                          const confirming = confirmDeleteTypeId === type.id;
                          return (
                            <tr
                              key={type.id}
                              className="border-b border-[#EEEAE3] hover:bg-[#FAF9F6]"
                            >
                              <td className="px-2 py-3 text-[#615A50]">
                                {(safeTypePage - 1) * pageSize + index + 1}
                              </td>
                              <td className="break-words px-2 py-3 font-semibold text-[#192B35]">
                                {type.name}
                                <p className="mt-0.5 text-[11px] font-normal text-[#6E655A]">
                                  {type.sizeSqm} sqm · {type.bedType}
                                </p>
                              </td>
                              <td className="break-words px-2 py-3 leading-5 text-[#615A50]">
                                {type.description}
                              </td>
                              <td className="px-2 py-3">{type.capacity} guests</td>
                              <td className="break-words px-2 py-3 leading-5">
                                {type.facilities.join(", ")}
                              </td>
                              <td className="break-words px-2 py-3 font-medium text-[#192B35]">
                                {formatRupiah(type.ratePerNight)}
                              </td>
                              <td className="px-2 py-3 text-center">
                                {confirming ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteType(type)}
                                      className="font-semibold text-[#8F4339] hover:underline"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteTypeId(null)}
                                      className="text-[11px] text-[#615A50] hover:underline"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => openEditType(type)}
                                      className="font-medium text-[#785E33] hover:underline"
                                    >
                                      Edit
                                    </button>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteTypeId(type.id)}
                                        className="font-medium text-[#8F4339] hover:underline"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            No room types found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={safeTypePage}
                  totalItems={filteredTypes.length}
                  pageSize={pageSize}
                  onPageChange={setTypePage}
                  itemLabel="room types"
                  className="mt-4"
                />
              </>
            )}

            {/* PAID ADD-ON SERVICES TAB */}
            {activeTab === "service" && (
              <>
                <div className="mb-4 rounded-xl border border-[#E6DFD2] bg-[#FAF7F1] px-4 py-3 text-xs leading-5 text-[#575148]">
                  Paid add-on services (Breakfast, Spa &amp; Wellness, Hall Rental, Airport Transfer,
                  Extra Bed) are managed separately from room categories and room inventory.
                </div>

                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[760px] table-fixed text-left text-xs md:min-w-0">
                    <thead className="border-b border-[#E2D8C8] text-[11px] uppercase text-[#615A50]">
                      <tr>
                        <th className="w-[6%] px-2 py-3 font-medium">No.</th>
                        <th className="w-[20%] px-2 py-3 font-medium">Service</th>
                        <th className="w-[16%] px-2 py-3 font-medium">Category</th>
                        <th className="w-[24%] px-2 py-3 font-medium">Description</th>
                        <th className="w-[14%] px-2 py-3 font-medium">Rate</th>
                        <th className="w-[10%] px-2 py-3 font-medium">Status</th>
                        <th className="w-[10%] px-2 py-3 text-center font-medium">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            Loading paid services...
                          </td>
                        </tr>
                      ) : paginatedServices.length > 0 ? (
                        paginatedServices.map((svc, index) => {
                          const confirming = confirmDeleteServiceId === svc.id;
                          return (
                            <tr
                              key={svc.id}
                              className="border-b border-[#EEEAE3] hover:bg-[#FAF9F6]"
                            >
                              <td className="px-2 py-3 text-[#615A50]">
                                {(safeServicePage - 1) * pageSize + index + 1}
                              </td>
                              <td className="break-words px-2 py-3 font-semibold text-[#192B35]">
                                {svc.name}
                              </td>
                              <td className="px-2 py-3">
                                <span className="inline-block rounded-full bg-[#F4EBD9] px-2.5 py-1 text-[11px] font-medium text-[#785E33]">
                                  {formatServiceCategoryLabel(svc.category)}
                                </span>
                              </td>
                              <td className="break-words px-2 py-3 leading-5 text-[#615A50]">
                                {svc.description}
                              </td>
                              <td className="break-words px-2 py-3 font-medium text-[#192B35]">
                                {formatRupiah(svc.price)}
                                <p className="mt-0.5 text-[11px] font-normal text-[#6E655A]">
                                  {formatServicePricingUnit(svc.pricingUnit)}
                                </p>
                              </td>
                              <td className="px-2 py-3">
                                <span
                                  className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${
                                    svc.isActive
                                      ? "bg-[#E7EEE5] text-[#35553A]"
                                      : "bg-[#F3E2DF] text-[#8F4339]"
                                  }`}
                                >
                                  {svc.isActive ? "Active" : "Inactive"}
                                </span>
                              </td>
                              <td className="px-2 py-3 text-center">
                                {confirming ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteService(svc)}
                                      className="font-semibold text-[#8F4339] hover:underline"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteServiceId(null)}
                                      className="text-[11px] text-[#615A50] hover:underline"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => openEditService(svc)}
                                      className="font-medium text-[#785E33] hover:underline"
                                    >
                                      Edit
                                    </button>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteServiceId(svc.id)}
                                        className="font-medium text-[#8F4339] hover:underline"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                            No paid additional services found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={safeServicePage}
                  totalItems={filteredServices.length}
                  pageSize={pageSize}
                  onPageChange={setServicePage}
                  itemLabel="paid services"
                  className="mt-4"
                />
              </>
            )}
          </section>
        </main>
      </div>

      {/* ADD / EDIT ROOM UNIT MODAL */}
      {showRoomModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-unit-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] bg-[#FFFDFA] p-5 shadow-xl sm:p-7 md:max-h-none">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="room-unit-modal-title"
                  className="font-heading text-2xl font-semibold text-[#192B35]"
                >
                  {editingRoom ? "Edit Room Unit" : "Add Room Unit"}
                </h2>
                <p className="mt-1 text-sm text-[#615A50]">Complete the room unit information.</p>
              </div>

              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-[#615A50] hover:bg-[#F5F0E8] hover:text-[#192B35]"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-3.5 py-2.5 text-xs font-medium text-[#8F4339]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleRoomSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">Room Number</label>
                <input
                  required
                  value={roomForm.roomNumber}
                  onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                  placeholder="Example: 106"
                  className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Room Type</label>
                  <SelectDropdown
                    ariaLabel="Select room type"
                    value={roomForm.roomTypeId}
                    onChange={(val) => setRoomForm({ ...roomForm, roomTypeId: val })}
                    options={roomTypeOptions}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Floor</label>
                  <SelectDropdown
                    ariaLabel="Select floor"
                    value={roomForm.floor}
                    onChange={(val) => setRoomForm({ ...roomForm, floor: val })}
                    options={FLOOR_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">
                    Room Status
                  </label>
                  <SelectDropdown
                    ariaLabel="Select room status"
                    value={roomForm.status}
                    onChange={(val) => setRoomForm({ ...roomForm, status: val as RoomFilterValue })}
                    options={ROOM_STATUS_FORM_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">
                    Housekeeping Status
                  </label>
                  <SelectDropdown
                    ariaLabel="Select housekeeping status"
                    value={roomForm.housekeepingStatus}
                    onChange={(val) =>
                      setRoomForm({
                        ...roomForm,
                        housekeepingStatus: val as HousekeepingStatus,
                      })
                    }
                    options={HOUSEKEEPING_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Unit Notes (Optional)
                </label>
                <input
                  value={roomForm.notes}
                  onChange={(e) => setRoomForm({ ...roomForm, notes: e.target.value })}
                  placeholder="Example: Corner balcony, extra quiet"
                  className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#DED8CE] px-5 py-2.5 text-sm text-[#575148] hover:bg-[#F5F0E8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#304650] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : editingRoom ? "Save Changes" : "Add Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT ROOM TYPE MODAL */}
      {showTypeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-type-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] bg-[#FFFDFA] p-5 shadow-xl sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="room-type-modal-title"
                  className="font-heading text-2xl font-semibold text-[#192B35]"
                >
                  {editingType ? "Edit Room Type" : "Add Room Type"}
                </h2>
                <p className="mt-1 text-sm text-[#615A50]">
                  Complete the room type details and nightly rate.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowTypeModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-[#615A50] hover:bg-[#F5F0E8] hover:text-[#192B35]"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-3.5 py-2.5 text-xs font-medium text-[#8F4339]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleTypeSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Room Type Name
                </label>
                <input
                  required
                  value={typeForm.name}
                  onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                  placeholder="Example: Executive Suite"
                  className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Room Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={typeForm.description}
                  onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                  placeholder="Enter room description..."
                  className="w-full resize-none rounded-xl border border-[#DED8CE] bg-white px-4 py-3 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Capacity</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={typeForm.capacity}
                    onChange={(e) => setTypeForm({ ...typeForm, capacity: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">
                    Size (sqm)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={typeForm.sizeSqm}
                    onChange={(e) => setTypeForm({ ...typeForm, sizeSqm: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Bed Type</label>
                  <input
                    required
                    value={typeForm.bedType}
                    onChange={(e) => setTypeForm({ ...typeForm, bedType: e.target.value })}
                    placeholder="King Bed"
                    className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Facilities (comma-separated)
                </label>
                <textarea
                  required
                  rows={2}
                  value={typeForm.facilities}
                  onChange={(e) => setTypeForm({ ...typeForm, facilities: e.target.value })}
                  placeholder="Wi-Fi, AC, Smart TV, Rain Shower"
                  className="w-full resize-none rounded-xl border border-[#DED8CE] bg-white px-4 py-3 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Rate per Night (IDR){canOverridePricing ? " · System Override Enabled" : ""}
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={typeForm.ratePerNight}
                  onChange={(e) => setTypeForm({ ...typeForm, ratePerNight: e.target.value })}
                  placeholder="Example: 650000"
                  className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Room Photo (Optional · PNG, JPG, WEBP · max 5 MB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    setModalError("");
                    if (!file) {
                      setTypeImageFile(null);
                      setTypeImagePreviewUrl(null);
                      return;
                    }
                    if (!isSupabaseConfigured()) {
                      event.target.value = "";
                      setTypeImageFile(null);
                      setTypeImagePreviewUrl(null);
                      setModalError(
                        "Room photo uploads require Supabase Storage configuration.",
                      );
                      return;
                    }
                    try {
                      validateRoomImageFile(file);
                      setTypeImageFile(file);
                      setTypeImagePreviewUrl(URL.createObjectURL(file));
                    } catch (err) {
                      event.target.value = "";
                      setTypeImageFile(null);
                      setTypeImagePreviewUrl(null);
                      setModalError(
                        err instanceof Error ? err.message : "Invalid room photo selected.",
                      );
                    }
                  }}
                  className="block w-full rounded-xl border border-[#DED8CE] bg-white px-3 py-2 text-xs text-[#192B35] file:mr-3 file:rounded-lg file:border-0 file:bg-[#F5F0E8] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#192B35]"
                />
                {typeImagePreviewUrl && (
                  <p className="mt-1.5 text-xs text-[#35553A]">
                    Selected photo: {typeImageFile?.name} (ready to upload to Supabase Storage)
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowTypeModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#DED8CE] px-5 py-2.5 text-sm text-[#575148] hover:bg-[#F5F0E8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#304650] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : editingType ? "Save Changes" : "Add Room Type"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT PAID SERVICE MODAL */}
      {showServiceModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] bg-[#FFFDFA] p-5 shadow-xl sm:p-7 md:max-h-none">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="service-modal-title"
                  className="font-heading text-2xl font-semibold text-[#192B35]"
                >
                  {editingService ? "Edit Paid Add-On Service" : "Add Paid Add-On Service"}
                </h2>
                <p className="mt-1 text-sm text-[#615A50]">
                  Configure optional paid services separate from room categories.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowServiceModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-[#615A50] hover:bg-[#F5F0E8] hover:text-[#192B35]"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-3.5 py-2.5 text-xs font-medium text-[#8F4339]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleServiceSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">
                  Service Name
                </label>
                <input
                  required
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                  placeholder="Example: Artisan Breakfast Buffet"
                  className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Category</label>
                  <SelectDropdown
                    ariaLabel="Select service category"
                    value={serviceForm.category}
                    onChange={(val) =>
                      setServiceForm({
                        ...serviceForm,
                        category: val as AdditionalServiceCategory,
                      })
                    }
                    options={SERVICE_CATEGORY_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">
                    Pricing Unit
                  </label>
                  <SelectDropdown
                    ariaLabel="Select pricing unit"
                    value={serviceForm.pricingUnit}
                    onChange={(val) =>
                      setServiceForm({
                        ...serviceForm,
                        pricingUnit: val as ServicePricingUnit,
                      })
                    }
                    options={SERVICE_PRICING_UNIT_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#192B35]">Description</label>
                <textarea
                  required
                  rows={3}
                  value={serviceForm.description}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, description: e.target.value })
                  }
                  placeholder="Describe what is included in this paid service..."
                  className="w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-3 text-sm outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">
                    Price (IDR)
                  </label>
                  <input
                    required
                    type="number"
                    min={1000}
                    step={5000}
                    value={serviceForm.price}
                    onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
                    placeholder="250000"
                    className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-[#192B35]">Status</label>
                  <SelectDropdown
                    ariaLabel="Select service status"
                    value={serviceForm.status}
                    onChange={(val) =>
                      setServiceForm({
                        ...serviceForm,
                        status: val as "active" | "inactive",
                      })
                    }
                    options={SERVICE_STATUS_OPTIONS}
                    buttonClassName="bg-white border-[#DED8CE]"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowServiceModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#DED8CE] px-5 py-2.5 text-sm text-[#575148] hover:bg-[#F5F0E8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#304650] disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : editingService
                      ? "Save Changes"
                      : "Add Paid Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
