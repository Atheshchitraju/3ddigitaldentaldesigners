import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import Order from "../models/Order";
import User from "../models/User";
import { AuthenticatedRequest } from "../middleware/userAuthMiddleware";
import { sendWhatsAppMessage } from "../services/whatsappService";
import { sendOrderConfirmationEmail } from "../utils/sendEmail";
import { PUSH_TEMPLATES } from "../services/pushTemplates";
import { dispatchPushToFilter, notifySafe } from "../services/expoPush";

function extractOptionalUserId(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token || !process.env.JWT_SECRET) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as {
      userId?: string;
      id?: string;
    };
    return decoded.userId || decoded.id || null;
  } catch {
    return null;
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// CREATE ORDER

export const createOrder = async (req: Request, res: Response) => {
  try {
    const {
      name,
      phone,
      patientName,
      patientAge,
      clinic,
      clinicEmail,
      clinicWhatsapp,
      product,
      shade,
      selectedTeeth,
      notes,

      amount,
      quantity,

      paymentMode,
      paymentStatus,

      paymentDetails,
    } = req.body;

    const authenticatedUserId =
      (req as AuthenticatedRequest).user?.userId || extractOptionalUserId(req);

    let ownerUserId = authenticatedUserId;
    if (!ownerUserId && clinicEmail) {
      const matchedUser = await User.findOne({
        email: String(clinicEmail).trim().toLowerCase(),
      })
        .select("_id")
        .lean();
      if (matchedUser?._id) {
        ownerUserId = matchedUser._id.toString();
      }
    }

    const orderId = `ORD-${Date.now()}`;

    const order = await Order.create({
      userId: ownerUserId || null,
      name,
      phone,
      patientName,
      patientAge,
      clinic,
      clinicEmail,
      clinicWhatsapp,
      product,
      shade,
      selectedTeeth,
      notes,

      amount,
      quantity,

      paymentMode,
      paymentStatus,

      paymentDetails,

      orderId,
    });

    // SEND ORDER CONFIRMATION EMAIL
    try {
      if (clinicEmail) {
        await sendOrderConfirmationEmail(
          clinicEmail,
          name,
          orderId,
          patientName,
          patientAge,
          clinic,
          product,
          shade,
          selectedTeeth,
          notes,
          amount,
          quantity,
          paymentMode,
          paymentStatus,
        );
      }
    } catch (emailError) {
      console.error("❌ ORDER CONFIRMATION EMAIL FAILED:");
      console.error(emailError);
    }

    // SEND ORDER RECEIVED MESSAGE
    try {
      if (clinicWhatsapp) {
        await sendWhatsAppMessage(
          clinicWhatsapp,
          `🦷 3D Digital Dental Designers

Your order has been received successfully.

📌 Order ID:
${orderId}

👤 Patient:
${patientName}

🎂 Age:
${patientAge}

🏥 Clinic:
${clinic}

🦷 Product:
${product}

🎨 Shade:
${shade || "Not Selected"}

💰 Amount:
₹${amount * quantity}

📦 Quantity:
${quantity}

We will notify you once production begins.`,
        );
      }

      await sendWhatsAppMessage(
        "8217216397",
        `🚨 NEW ORDER RECEIVED

━━━━━━━━━━━━━━━

📌 Order ID:
${orderId}

👤 Patient:
${name}

🏥 Clinic:
${clinic}

📱 Phone:
${phone}

🦷 Product:
${product}

🎨 Shade:
${shade || "Not Selected"}

🦷 Teeth:
${selectedTeeth?.length ? selectedTeeth.join(", ") : "Not Provided"}

📝 Notes:
${notes || "No Notes"}

💰 Amount:
₹${amount * quantity}

📦 Quantity:
${quantity}

━━━━━━━━━━━━━━━

Please check admin dashboard.`,
      );
    } catch (whatsappError) {
      console.log("WHATSAPP ERROR:");
      console.log(whatsappError);
    }

    notifySafe(async () => {
      const clinicLabel = String(clinic || name || "Clinic");
      const productLabel = String(product || "Dental order");
      await dispatchPushToFilter(
        { role: "admin" },
        PUSH_TEMPLATES.admin_new_order(clinicLabel, productLabel),
        { type: "order", id: orderId, orderId },
      );
    });

    res.status(201).json({
      success: true,
      message: "Order saved successfully",
      order,
    });
  } catch (error: any) {
    console.log("ORDER ERROR:");
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Request failed. Please try again later.",
    });
  }
};

// GET ORDERS FOR LOGGED-IN USER (CROSS-DEVICE SYNC)

export const getMyOrders = async (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).user?.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const customer = await User.findById(userId).select("email phone").lean();
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const conditions: Record<string, unknown>[] = [{ userId }];

    if (customer.email) {
      conditions.push({
        clinicEmail: new RegExp(
          `^${escapeRegex(customer.email.trim())}$`,
          "i",
        ),
      });
    }

    const digitsOnlyPhone = customer.phone?.replace(/\D/g, "") || "";
    if (digitsOnlyPhone.length >= 10) {
      const lastTenDigits = digitsOnlyPhone.slice(-10);
      const phonePattern = lastTenDigits.split("").join("\\D*");
      conditions.push({
        phone: new RegExp(phonePattern),
      });
    }

    const orders = await Order.find({ $or: conditions })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      orders,
    });
  } catch (error: any) {
    console.error("GET MY ORDERS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load your orders",
    });
  }
};

// GET ALL ORDERS

export const getOrders = async (req: Request, res: Response) => {
  try {
    const orders = await Order.find().sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      orders,
    });
  } catch (error: any) {
    console.log("GET ORDERS ERROR:");
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Request failed. Please try again later.",
    });
  }
};

// GET SINGLE ORDER

export const getOrderById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      orderId: id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error: any) {
    console.log("GET ORDER ERROR:");
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Request failed. Please try again later.",
    });
  }
};

export const getOrderTracking = async (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).user?.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const order = await Order.findOne({
      orderId: req.params.orderId,
    })
      .select([
        "userId",
        "orderId",
        "clinicEmail",
        "phone",
        "status",
        "updatedAt",
        "deliveryDate",
        "deliveredAt",
        "production.currentStage",
        "production.designer.assignedAt",
        "production.designer.startedAt",
        "production.designer.completedAt",
        "production.printing.assignedAt",
        "production.printing.startedAt",
        "production.printing.completedAt",
        "production.metalist.assignedAt",
        "production.metalist.startedAt",
        "production.metalist.completedAt",
        "production.ceramist.assignedAt",
        "production.ceramist.startedAt",
        "production.ceramist.completedAt",
        "production.qc.assignedAt",
        "production.qc.startedAt",
        "production.qc.completedAt",
        "production.dispatch.assignedAt",
        "production.dispatch.startedAt",
        "production.dispatch.completedAt",
        "production.delivery.deliveredAt",
        "production.activity.stage",
        "production.activity.action",
        "production.activity.note",
        "production.activity.createdAt",
      ].join(" "))
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const customer = await User.findById(userId).select("email phone").lean();
    const normalizedEmail = (value?: string | null) =>
      value?.trim().toLowerCase();
    const normalizedPhone = (value?: string | null) =>
      value?.replace(/\D/g, "").slice(-10);

    const ownsOrder =
      (!!order.userId && order.userId.toString() === userId.toString()) ||
      (!!customer &&
        ((!!normalizedEmail(customer.email) &&
          normalizedEmail(order.clinicEmail) ===
            normalizedEmail(customer.email)) ||
          (!!normalizedPhone(customer.phone) &&
            normalizedPhone(order.phone) === normalizedPhone(customer.phone))));

    if (!ownsOrder) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this order",
      });
    }

    const stageTimestamps = (stage?: {
      assignedAt?: Date | null;
      startedAt?: Date | null;
      completedAt?: Date | null;
    } | null) => ({
      assignedAt: stage?.assignedAt ?? null,
      startedAt: stage?.startedAt ?? null,
      completedAt: stage?.completedAt ?? null,
    });

    return res.status(200).json({
      success: true,
      order: {
        orderId: order.orderId,
        status: order.status,
        updatedAt: order.updatedAt,
        deliveryDate: order.deliveryDate,
        deliveredAt: order.deliveredAt,
        production: {
          currentStage: order.production?.currentStage,
          designer: stageTimestamps(order.production?.designer),
          printing: stageTimestamps(order.production?.printing),
          metalist: stageTimestamps(order.production?.metalist),
          ceramist: stageTimestamps(order.production?.ceramist),
          qc: stageTimestamps(order.production?.qc),
          dispatch: stageTimestamps(order.production?.dispatch),
          delivery: {
            assignedAt: null,
            startedAt: null,
            completedAt:
              order.production?.delivery?.deliveredAt ??
              order.deliveredAt ??
              null,
            deliveredAt:
              order.production?.delivery?.deliveredAt ??
              order.deliveredAt ??
              null,
          },
          activity: (order.production?.activity ?? []).map((activity) => ({
            stage: activity.stage,
            action: activity.action,
            note: activity.note,
            createdAt: activity.createdAt,
          })),
        },
      },
    });
  } catch (error) {
    console.error("GET ORDER TRACKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order tracking",
    });
  }
};

// UPDATE ORDER STATUS

export const updateOrderStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const previousOrder = await Order.findOne({ orderId: id }).select("status userId").lean();
    const previousStatus = previousOrder?.status;

    const updateData: any = {
      ...req.body,
    };

    if (req.body.status === "Delivered") {
      updateData.deliveredAt = new Date();
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        orderId: id,
      },

      updateData,

      {
        returnDocument: "after",
      },
    );

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // WHATSAPP STATUS AUTOMATION
    try {
      let message = "";

      if (req.body.status === "Accepted") {
        message = `🦷 3D Digital Dental Designers

✅ Your Order Has Been Accepted

━━━━━━━━━━━━━━━

📌 Order ID:
${updatedOrder.orderId}

👤 Patient Name:
${updatedOrder.patientName}

Age:
${updatedOrder.patientAge}

🏥 Clinic:
${updatedOrder.clinic}

🦷 Product:
${updatedOrder.product}

🎨 Shade:
${updatedOrder.shade || "Not Selected"}

🦷 Teeth Numbers:
${updatedOrder.selectedTeeth?.length ? updatedOrder.selectedTeeth.join(", ") : "Not Provided"}

📝 Notes:
${updatedOrder.notes || "No Notes"}

━━━━━━━━━━━━━━━

Our production team will begin processing your case shortly.

Thank you for choosing
3D Digital Dental Designers 🙏`;
      } else if (req.body.status === "Printing") {
        message = `🖨️ 3D Digital Dental Designers

Your order is currently under printing process.

📌 Order ID:
${updatedOrder.orderId}

🦷 Product:
${updatedOrder.product}

We will notify you once printing is completed.`;
      } else if (req.body.status === "Completed") {
        message = `✅ 3D Digital Dental Designers

Your dental case has been completed successfully.

📌 Order ID:
${updatedOrder.orderId}

Your order will be dispatched soon.`;
      } else if (req.body.status === "Delivered") {
        message = `🚚 3D Digital Dental Designers

Your order has been delivered successfully.

📌 Order ID:
${updatedOrder.orderId}

Thank you for choosing 3D Digital Dental Designers Lab.`;
      }

      if (message && updatedOrder.clinicWhatsapp) {
        await sendWhatsAppMessage(updatedOrder.clinicWhatsapp, message);
      }
    } catch (whatsappError) {
      console.log("WHATSAPP STATUS UPDATE FAILED:");
      console.error(whatsappError);
    }

    notifySafe(async () => {
      const ownerId = updatedOrder.userId
        ? String(updatedOrder.userId)
        : previousOrder?.userId
          ? String(previousOrder.userId)
          : "";
      if (!ownerId) return;

      const nextStatus = String(updatedOrder.status || "").toLowerCase();
      if (nextStatus === String(previousStatus || "").toLowerCase()) return;

      const payload = {
        type: "order",
        id: updatedOrder.orderId,
        orderId: updatedOrder.orderId,
      };
      const customerFilter = { role: "customer", userId: ownerId };

      if (nextStatus === "received" || nextStatus === "accepted") {
        await dispatchPushToFilter(
          customerFilter,
          PUSH_TEMPLATES.order_received(),
          payload,
        );
      } else if (nextStatus === "dispatch" || nextStatus === "dispatched") {
        await dispatchPushToFilter(
          customerFilter,
          PUSH_TEMPLATES.order_dispatched(),
          payload,
        );
      } else if (nextStatus === "delivered") {
        await dispatchPushToFilter(
          customerFilter,
          PUSH_TEMPLATES.order_delivered(),
          payload,
        );
      } else if (nextStatus === "rejected" || nextStatus === "delayed") {
        await dispatchPushToFilter(
          customerFilter,
          PUSH_TEMPLATES.order_issue(),
          payload,
        );
      }
    });

    res.status(200).json({
      success: true,
      order: updatedOrder,
    });
  } catch (error: any) {
    console.log("UPDATE ORDER ERROR:");
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Request failed. Please try again later.",
      error: "Internal server error",
    });
  }
};