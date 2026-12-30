import { Response } from "express";
import mongoose from "mongoose";
import Booking from "../models/Booking";
import User from "../models/User";
import Clinic from "../models/Clinic";
import { AuthenticatedRequest } from "../middleware/userAuthMiddleware";
import { PUSH_TEMPLATES } from "../services/pushTemplates";
import { dispatchPushToFilter, notifySafe } from "../services/expoPush";

const BOOKING_STATUSES = [
  "Pending",
  "Assigned",
  "On The Way",
  "Reached",
  "Completed",
  "Cancelled",
] as const;
type BookingStatus = (typeof BOOKING_STATUSES)[number];

const getUserId = (req: AuthenticatedRequest): string | null => {
  const userId = req.user?.userId;
  return userId && mongoose.isValidObjectId(userId) ? userId : null;
};

export const createBooking = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    const {
      clinicId,
      clinicName,
      clinicAddress,
      doctorName,
      city,
      phone,
      scannerId,
      scannerLocation,
      operatorName,
      operatorPhone,
      bookingDate,
      bookingTime,
      priority,
      isRegistered,
      clinicLatitude,
      clinicLongitude,
    } = req.body as Record<string, unknown>;

    if (
      typeof clinicName !== "string" ||
      !clinicName.trim() ||
      typeof clinicAddress !== "string" ||
      !clinicAddress.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof scannerId !== "string" ||
      !scannerId.trim() ||
      typeof bookingDate !== "string" ||
      !bookingDate.trim() ||
      typeof bookingTime !== "string" ||
      !bookingTime.trim()
    ) {
      return res.status(400).json({ message: "Invalid booking data" });
    }

    if (priority !== undefined && priority !== "Normal" && priority !== "Emergency") {
      return res.status(400).json({ message: "Invalid booking priority" });
    }

    let validatedClinicLatitude: number | undefined;
    if (clinicLatitude !== undefined) {
      if (
        typeof clinicLatitude !== "number" ||
        !Number.isFinite(clinicLatitude) ||
        clinicLatitude < -90 ||
        clinicLatitude > 90
      ) {
        return res.status(400).json({ message: "Invalid clinic latitude" });
      }
      validatedClinicLatitude = clinicLatitude;
    }

    let validatedClinicLongitude: number | undefined;
    if (clinicLongitude !== undefined) {
      if (
        typeof clinicLongitude !== "number" ||
        !Number.isFinite(clinicLongitude) ||
        clinicLongitude < -180 ||
        clinicLongitude > 180
      ) {
        return res.status(400).json({ message: "Invalid clinic longitude" });
      }
      validatedClinicLongitude = clinicLongitude;
    }

    let validatedClinicId: mongoose.Types.ObjectId | undefined;
    if (clinicId !== undefined) {
      if (typeof clinicId !== "string" || !mongoose.isValidObjectId(clinicId)) {
        return res.status(400).json({ message: "Invalid clinic ID" });
      }
      validatedClinicId = new mongoose.Types.ObjectId(clinicId);
    }

    const existing = await Booking.findOne({
      scannerId,
      bookingDate,
      bookingTime,
      status: {
        $nin: ["Cancelled", "Completed"],
      },
    }).lean();

    if (existing) {
      return res.status(400).json({
        message: "Scanner already booked for this slot.",
      });
    }

    const total = await Booking.countDocuments();

    const bookingId = "SCN-" + new Date().getFullYear() + "-" + String(total + 1).padStart(5, "0");

    const booking = await Booking.create({
      userId,
      clinicId: validatedClinicId,
      clinicName: clinicName.trim(),
      clinicAddress: clinicAddress.trim(),
      doctorName: typeof doctorName === "string" ? doctorName.trim() : undefined,
      city: typeof city === "string" ? city.trim() : undefined,
      phone: phone.trim(),
      scannerId: scannerId.trim(),
      scannerLocation:
        typeof scannerLocation === "string" ? scannerLocation.trim() : undefined,
      operatorName:
        typeof operatorName === "string" ? operatorName.trim() : undefined,
      operatorPhone:
        typeof operatorPhone === "string" ? operatorPhone.trim() : undefined,
      bookingDate: bookingDate.trim(),
      bookingTime: bookingTime.trim(),
      priority: priority ?? "Normal",
      isRegistered: typeof isRegistered === "boolean" ? isRegistered : true,
      bookingId,
      clinicLatitude: validatedClinicLatitude,
      clinicLongitude: validatedClinicLongitude,
    });

    notifySafe(async () => {
      const refId = String(booking.bookingId || booking._id);
      const payload = { type: "booking", id: refId, bookingId: booking.bookingId };
      const formattedTime = `${booking.bookingDate} at ${booking.bookingTime}`;

      await dispatchPushToFilter(
        { role: "customer", userId: String(userId) },
        PUSH_TEMPLATES.booking_placed(),
        payload,
      );
      await dispatchPushToFilter(
        { role: "admin" },
        PUSH_TEMPLATES.admin_new_booking(booking.clinicName, formattedTime),
        payload,
      );
    });

    res.status(201).json(booking);
  } catch (error: unknown) {
    console.error(error);

    res.status(500).json({
      message: "Error creating booking",
    });
  }
};

export const getBookings = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    const filter: {
      userId: mongoose.Types.ObjectId;
      bookingDate?: string;
      status?: BookingStatus;
    } = {
      userId: new mongoose.Types.ObjectId(userId),
    };

    if (req.query.date) {
      filter.bookingDate = String(req.query.date);
    }

    if (req.query.status) {
      const status = String(req.query.status);
      if (
        status !== "Pending" &&
        status !== "Assigned" &&
        status !== "On The Way" &&
        status !== "Reached" &&
        status !== "Completed" &&
        status !== "Cancelled"
      ) {
        return res.status(400).json({ message: "Invalid booking status" });
      }
      filter.status = status;
    }

    const bookings = await Booking.find(filter)
      .select("-__v")
      .sort({ bookingTime: 1 })
      .lean();

    res.json(bookings);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Error fetching bookings",
    });
  }
};

export const getBookingById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid booking ID" });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: new mongoose.Types.ObjectId(userId),
    })
      .select("-__v")
      .lean();

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found",
      });
    }

    res.json(booking);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

export const cancelBooking = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid booking ID" });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (booking.status === "Cancelled") {
      return res.status(409).json({ message: "Booking is already cancelled" });
    }

    if (booking.status !== "Pending" && booking.status !== "Assigned") {
      return res.status(409).json({
        message: `Booking with status ${booking.status} cannot be cancelled`,
      });
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        userId: new mongoose.Types.ObjectId(userId),
        status: { $in: ["Pending", "Assigned"] },
      },
      { $set: { status: "Cancelled" } },
      { new: true, runValidators: true },
    )
      .select("-__v")
      .lean();

    if (!updatedBooking) {
      return res.status(409).json({ message: "Booking cancellation conflict" });
    }

    notifySafe(async () => {
      const refId = String(updatedBooking.bookingId || updatedBooking._id);
      const payload = { type: "booking", id: refId, bookingId: updatedBooking.bookingId };

      await dispatchPushToFilter(
        { role: "customer", userId: String(userId) },
        PUSH_TEMPLATES.booking_cancelled(),
        payload,
      );
      if (booking.assignedAgentId) {
        await dispatchPushToFilter(
          { role: "agent", userId: String(booking.assignedAgentId) },
          PUSH_TEMPLATES.agent_booking_cancelled(refId),
          payload,
        );
      }
      await dispatchPushToFilter(
        { role: "admin" },
        PUSH_TEMPLATES.booking_cancelled(),
        payload,
      );
    });

    return res.json(updatedBooking);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error cancelling booking" });
  }
};

export const getAvailableSlots = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const date = String(req.query.date || "");

    console.log("Requested date:", date);

    const bookings = await Booking.find({
      bookingDate: date,
      status: {
        $nin: ["Cancelled", "Completed"],
      },
    })
      .select("bookingTime")
      .lean();

    console.log("Bookings found:", bookings.length);

    const totalScanners = 2;

    const slots = [];

    for (let hour = 9; hour <= 18; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const time =
          `${hour.toString().padStart(2, "0")}:` + `${minute.toString().padStart(2, "0")}`;

        const slotBookings = bookings.filter((b: any) => b.bookingTime === time);

        let status = "Available";
        let queue = 0;

        if (slotBookings.length >= totalScanners) {
          status = "Booked";
        }

        if (slotBookings.length > totalScanners) {
          status = "Queue";
          queue = slotBookings.length - totalScanners;
        }

        slots.push({
          time,
          status,
          queue,
        });
      }
    }

    res.json(slots);
  } catch (err) {
    console.error("SLOTS API ERROR:", err);

    res.status(500).json({
      message: "Server Error",
      error: err,
    });
  }
};

const findBookingByParam = (bookingId: string) =>
  Booking.findOne(
    mongoose.isValidObjectId(bookingId)
      ? { $or: [{ _id: bookingId }, { bookingId }] }
      : { bookingId },
  );

export const getAdminScannerBookings = async (_req: any, res: Response) => {
  try {
    const bookings = await Booking.find({}).sort({ createdAt: -1 }).lean();
    const clinicIds = [
      ...new Set(
        bookings
          .map((booking) => booking.clinicId)
          .filter((clinicId): clinicId is mongoose.Types.ObjectId => Boolean(clinicId)),
      ),
    ];
    const clinics = clinicIds.length
      ? await Clinic.find({ _id: { $in: clinicIds } })
          .select("_id latitude longitude")
          .lean()
      : [];
    const clinicsById = new Map(
      clinics.map((clinic) => [String(clinic._id), clinic]),
    );

    const enriched = bookings.map((booking) => {
      const clinic = booking.clinicId
        ? clinicsById.get(String(booking.clinicId))
        : undefined;
      return {
        ...booking,
        clinicLatitude:
          typeof booking.clinicLatitude === "number"
            ? booking.clinicLatitude
            : clinic?.latitude,
        clinicLongitude:
          typeof booking.clinicLongitude === "number"
            ? booking.clinicLongitude
            : clinic?.longitude,
      };
    });

    return res.json(enriched);
  } catch (error) {
    console.error("Error fetching admin scanner bookings:", error);
    return res.status(500).json({ message: "Error fetching scanner bookings" });
  }
};

export const assignScannerBooking = async (req: any, res: Response) => {
  try {
    const agentId =
      typeof req.body?.agentId === "string" ? req.body.agentId.trim() : "";
    const agentName =
      typeof req.body?.agentName === "string" ? req.body.agentName.trim() : "";
    const agentPhone =
      typeof req.body?.agentPhone === "string" ? req.body.agentPhone.trim() : "";

    if (!agentId || !agentName || !agentPhone) {
      return res.status(400).json({
        message: "agentId, agentName and agentPhone are required",
      });
    }

    const booking = await findBookingByParam(String(req.params.bookingId)).lean();
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const updated = await Booking.findByIdAndUpdate(
      booking._id,
      {
        $set: {
          assignedAgentId: agentId,
          assignedAgentName: agentName,
          assignedAgentPhone: agentPhone,
          assignedAt: new Date(),
          status: "Assigned",
        },
      },
      { new: true, runValidators: true },
    ).lean();

    notifySafe(async () => {
      const refId = String(booking.bookingId || booking._id);
      const payload = { type: "booking", id: refId, bookingId: booking.bookingId };
      const formattedTime = `${booking.bookingDate} at ${booking.bookingTime}`;

      await dispatchPushToFilter(
        { role: "agent", userId: agentId },
        PUSH_TEMPLATES.agent_assigned_job(
          booking.clinicName,
          formattedTime,
          booking.city || booking.clinicAddress || "Clinic",
        ),
        payload,
      );

      if (booking.userId) {
        await dispatchPushToFilter(
          { role: "customer", userId: String(booking.userId) },
          PUSH_TEMPLATES.agent_assigned(),
          payload,
        );
      }

      await dispatchPushToFilter(
        { role: "admin" },
        PUSH_TEMPLATES.admin_agent_accepted(refId),
        payload,
      );
    });

    return res.json(updated);
  } catch (error) {
    console.error("Error assigning scanner booking:", error);
    return res.status(500).json({ message: "Error assigning scanner booking" });
  }
};

export const getAgentScannerBookings = async (req: any, res: Response) => {
  try {
    const agentIds = [
      req.user?.id ? String(req.user.id) : "",
      req.user?.employeeId ? String(req.user.employeeId) : "",
    ].filter(Boolean);

    const bookings = await Booking.find({
      assignedAgentId: { $in: agentIds },
    }).sort({ bookingDate: 1, bookingTime: 1 }).lean();

    return res.json(bookings);
  } catch (error) {
    console.error("Error fetching agent scanner bookings:", error);
    return res.status(500).json({ message: "Error fetching assigned bookings" });
  }
};

export const updateAgentScannerLocation = async (req: any, res: Response) => {
  try {
    const latitude = Number(req.body?.agentLatitude);
    const longitude = Number(req.body?.agentLongitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({ message: "Valid agent coordinates are required" });
    }

    const agentIds = [
      req.user?.id ? String(req.user.id) : "",
      req.user?.employeeId ? String(req.user.employeeId) : "",
    ].filter(Boolean);

    const booking = await findBookingByParam(String(req.params.bookingId)).lean();
    if (
      !booking ||
      !booking.assignedAgentId ||
      !agentIds.includes(String(booking.assignedAgentId))
    ) {
      return res.status(404).json({ message: "Assigned booking not found" });
    }

    const updates: Record<string, unknown> = {
      agentLatitude: latitude,
      agentLongitude: longitude,
      agentLocationUpdatedAt: new Date(),
    };
    if (typeof req.body?.agentHeading === "number" && Number.isFinite(req.body.agentHeading)) {
      updates.agentHeading = req.body.agentHeading;
    }
    if (typeof req.body?.agentSpeed === "number" && Number.isFinite(req.body.agentSpeed)) {
      updates.agentSpeed = req.body.agentSpeed;
    }

    const allowedStatuses = ["Assigned", "On The Way", "Reached", "Completed"];
    const nextStatus =
      typeof req.body?.status === "string" &&
      allowedStatuses.includes(req.body.status)
        ? req.body.status
        : undefined;

    if (nextStatus) {
      updates.status = nextStatus;
    }

    const updated = await Booking.findByIdAndUpdate(
      booking._id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();

    if (nextStatus && nextStatus !== booking.status) {
      notifySafe(async () => {
        const refId = String(booking.bookingId || booking._id);
        const payload = { type: "booking", id: refId, bookingId: booking.bookingId };

        if (booking.userId) {
          const customerFilter = { role: "customer", userId: String(booking.userId) };
          if (nextStatus === "On The Way") {
            await dispatchPushToFilter(
              customerFilter,
              PUSH_TEMPLATES.agent_on_the_way(),
              payload,
            );
          } else if (nextStatus === "Reached") {
            await dispatchPushToFilter(
              customerFilter,
              PUSH_TEMPLATES.agent_reached(),
              payload,
            );
          } else if (nextStatus === "Completed") {
            await dispatchPushToFilter(
              customerFilter,
              PUSH_TEMPLATES.scan_completed(),
              payload,
            );
          }
        }

        if (nextStatus === "Reached" || nextStatus === "Completed") {
          await dispatchPushToFilter(
            { role: "admin" },
            PUSH_TEMPLATES.admin_scan_done(refId),
            payload,
          );
        }
      });
    }

    return res.json(updated);
  } catch (error) {
    console.error("Error updating agent scanner location:", error);
    return res.status(500).json({ message: "Error updating agent location" });
  }
};

export const trackScannerBooking = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: "Invalid authenticated user" });
    }

    const booking = await findBookingByParam(String(req.params.bookingId)).lean();
    if (!booking || String(booking.userId) !== userId) {
      return res.status(404).json({ message: "Booking not found" });
    }

    let clinicLatitude = booking.clinicLatitude;
    let clinicLongitude = booking.clinicLongitude;
    if (
      (typeof clinicLatitude !== "number" || typeof clinicLongitude !== "number") &&
      booking.clinicId
    ) {
      const clinic = await Clinic.findById(booking.clinicId)
        .select("latitude longitude")
        .lean();
      clinicLatitude =
        typeof clinicLatitude === "number" ? clinicLatitude : clinic?.latitude;
      clinicLongitude =
        typeof clinicLongitude === "number" ? clinicLongitude : clinic?.longitude;
    }

    return res.json({
      status: booking.status,
      assignedAgentName: booking.assignedAgentName,
      assignedAgentPhone: booking.assignedAgentPhone,
      clinicLatitude,
      clinicLongitude,
      agentLatitude: booking.agentLatitude,
      agentLongitude: booking.agentLongitude,
      agentLocationUpdatedAt: booking.agentLocationUpdatedAt,
    });
  } catch (error) {
    console.error("Error tracking scanner booking:", error);
    return res.status(500).json({ message: "Error loading booking tracking" });
  }
};