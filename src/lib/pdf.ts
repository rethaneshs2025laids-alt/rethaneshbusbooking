import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import fs from "fs/promises";
import path from "path";
import { COMPANY_INFO, BUS_TYPE_LABELS } from "./constants";
import { formatDateDisplay, formatTime12h } from "./utils";

export interface PdfBookingData {
  bookingRef: string;
  pnr: string;
  status: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  boardingPoint: string;
  droppingPoint: string;
  baseFare: number;
  gstAmount: number;
  convenienceFee: number;
  insuranceFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode: string | null;
  gstNumber: string | null;
  gstCompanyName: string | null;
  createdAt: Date | string;
  trip: {
    travelDate: string;
    departureTime: string;
    arrivalTime: string;
    bus: {
      name: string;
      busNumber: string;
      busType: string;
      imageUrl?: string;
    };
    route: {
      origin: string;
      destination: string;
    };
  };
  passengers: {
    seatNumber: string;
    name: string;
    age: number;
    gender: string;
    fare: number;
  }[];
  payment?: {
    razorpayPaymentId: string | null;
    method: string;
    status: string;
    paidAt: Date | string | null;
  } | null;
  invoice?: {
    invoiceNumber: string;
    issuedAt: Date | string;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    totalAmount: number;
    companyGstin: string;
  } | null;
}

async function readAssetBytes(filename: string): Promise<Uint8Array | null> {
  try {
    const filePath = path.join(process.cwd(), "public", "assets", filename);
    const buf = await fs.readFile(filePath);
    return new Uint8Array(buf);
  } catch {
    try {
      const baseUrl =
        process.env.NEXTAUTH_URL ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
      const res = await fetch(`${baseUrl}/assets/${filename}`);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      return null;
    }
  }
}

export async function generateTicketPdf(booking: PdfBookingData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const navy = rgb(11 / 255, 31 / 255, 75 / 255);
  const sky = rgb(25 / 255, 167 / 255, 232 / 255);
  const red = rgb(229 / 255, 9 / 255, 20 / 255);
  const white = rgb(1, 1, 1);
  const darkText = rgb(20 / 255, 30 / 255, 55 / 255);
  const muted = rgb(100 / 255, 116 / 255, 139 / 255);
  const lightBg = rgb(244 / 255, 247 / 255, 251 / 255);

  // Header Banner
  page.drawRectangle({ x: 0, y: height - 105, width, height: 105, color: navy });
  page.drawRectangle({ x: 0, y: height - 110, width, height: 5, color: red });

  const logoBytes = await readAssetBytes("logo.png");
  if (logoBytes) {
    try {
      const logoImg = await pdfDoc.embedPng(logoBytes);
      page.drawRectangle({ x: 28, y: height - 88, width: 112, height: 64, color: white });
      page.drawImage(logoImg, { x: 32, y: height - 85, width: 104, height: 58 });
    } catch {
      // ignore if image embed fails
    }
  }

  page.drawText("RETHANESH BUS SERVICE", {
    x: 155,
    y: height - 45,
    size: 18,
    font: fontBold,
    color: white,
  });
  page.drawText("E-TICKET / BOARDING PASS", {
    x: 155,
    y: height - 66,
    size: 11,
    font: fontBold,
    color: sky,
  });
  page.drawText(COMPANY_INFO.motto, {
    x: 155,
    y: height - 84,
    size: 9,
    font: fontRegular,
    color: rgb(0.85, 0.9, 0.98),
  });

  // Booking ID & PNR Box
  page.drawRectangle({ x: 405, y: height - 92, width: 162, height: 70, color: rgb(0.08, 0.2, 0.48) });
  page.drawText(`BOOKING ID: ${booking.bookingRef}`, {
    x: 414,
    y: height - 42,
    size: 9,
    font: fontBold,
    color: white,
  });
  page.drawText(`PNR: ${booking.pnr}`, {
    x: 414,
    y: height - 58,
    size: 10,
    font: fontBold,
    color: sky,
  });
  page.drawText(`STATUS: ${booking.status}`, {
    x: 414,
    y: height - 76,
    size: 9,
    font: fontBold,
    color: rgb(0.5, 0.95, 0.65),
  });

  // Journey Overview Card
  let y = height - 135;
  page.drawRectangle({
    x: 28,
    y: y - 95,
    width: width - 56,
    height: 95,
    color: lightBg,
    borderColor: rgb(0.85, 0.89, 0.95),
    borderWidth: 1,
  });

  page.drawText(`${booking.trip.route.origin.toUpperCase()}  ->  ${booking.trip.route.destination.toUpperCase()}`, {
    x: 44,
    y: y - 26,
    size: 15,
    font: fontBold,
    color: navy,
  });
  page.drawText(
    `Journey Date: ${formatDateDisplay(booking.trip.travelDate)}   |   Departure: ${formatTime12h(booking.trip.departureTime)}   |   Arrival: ${formatTime12h(booking.trip.arrivalTime)}`,
    { x: 44, y: y - 47, size: 10, font: fontBold, color: darkText }
  );
  page.drawText(
    `Bus: ${booking.trip.bus.name} (${booking.trip.bus.busNumber}) - ${BUS_TYPE_LABELS[booking.trip.bus.busType] || booking.trip.bus.busType}`,
    { x: 44, y: y - 66, size: 9.5, font: fontRegular, color: muted }
  );
  page.drawText(`Boarding: ${booking.boardingPoint}   |   Dropping: ${booking.droppingPoint}`, {
    x: 44,
    y: y - 82,
    size: 9.5,
    font: fontRegular,
    color: darkText,
  });

  // QR Code + Fleet Image strip
  y -= 115;
  const qrPayload = JSON.stringify({
    ref: booking.bookingRef,
    pnr: booking.pnr,
    route: `${booking.trip.route.origin}-${booking.trip.route.destination}`,
    date: booking.trip.travelDate,
    seats: booking.passengers.map((p) => p.seatNumber),
  });
  const qrBuffer = await QRCode.toBuffer(qrPayload, { width: 180, margin: 1 });
  const qrImg = await pdfDoc.embedPng(new Uint8Array(qrBuffer));
  page.drawImage(qrImg, { x: 44, y: y - 95, width: 95, height: 95 });
  page.drawText("Scan at Boarding", { x: 52, y: y - 108, size: 8.5, font: fontBold, color: muted });

  // Contact Details next to QR
  page.drawText("PRIMARY CONTACT", { x: 162, y: y - 16, size: 9, font: fontBold, color: sky });
  page.drawText(`Name: ${booking.contactName}`, { x: 162, y: y - 34, size: 10, font: fontBold, color: darkText });
  page.drawText(`Phone: ${booking.contactPhone}`, { x: 162, y: y - 50, size: 9.5, font: fontRegular, color: darkText });
  page.drawText(`Email: ${booking.contactEmail}`, { x: 162, y: y - 66, size: 9.5, font: fontRegular, color: darkText });
  page.drawText(`Total Paid: Rs. ${booking.totalAmount.toFixed(2)}`, {
    x: 162,
    y: y - 86,
    size: 11,
    font: fontBold,
    color: red,
  });

  // Bus-specific image
  const busImageFile = booking.trip.bus.imageUrl?.replace("/assets/", "") || "buses.png";
  const busesBytes = await readAssetBytes(busImageFile);
  if (busesBytes) {
    try {
      const busImg = await pdfDoc.embedPng(busesBytes);
      page.drawImage(busImg, { x: 382, y: y - 96, width: 185, height: 95 });
    } catch {
      // fallback if embed fails
    }
  }

  // Passenger Table
  y -= 130;
  page.drawRectangle({ x: 28, y: y - 24, width: width - 56, height: 24, color: navy });
  page.drawText("SEAT", { x: 42, y: y - 16, size: 9, font: fontBold, color: white });
  page.drawText("PASSENGER NAME", { x: 110, y: y - 16, size: 9, font: fontBold, color: white });
  page.drawText("AGE", { x: 330, y: y - 16, size: 9, font: fontBold, color: white });
  page.drawText("GENDER", { x: 390, y: y - 16, size: 9, font: fontBold, color: white });
  page.drawText("FARE (INR)", { x: 485, y: y - 16, size: 9, font: fontBold, color: white });

  y -= 24;
  booking.passengers.forEach((p, idx) => {
    const rowY = y - 24;
    if (idx % 2 === 1) {
      page.drawRectangle({ x: 28, y: rowY, width: width - 56, height: 24, color: lightBg });
    }
    page.drawText(p.seatNumber, { x: 42, y: rowY + 8, size: 9.5, font: fontBold, color: navy });
    page.drawText(p.name, { x: 110, y: rowY + 8, size: 9.5, font: fontRegular, color: darkText });
    page.drawText(String(p.age), { x: 330, y: rowY + 8, size: 9.5, font: fontRegular, color: darkText });
    page.drawText(p.gender, { x: 390, y: rowY + 8, size: 9.5, font: fontRegular, color: darkText });
    page.drawText(`Rs. ${p.fare.toFixed(2)}`, { x: 485, y: rowY + 8, size: 9.5, font: fontBold, color: darkText });
    y -= 24;
  });

  // Important Instructions
  y -= 30;
  page.drawText("IMPORTANT TRAVEL INSTRUCTIONS", { x: 28, y, size: 10, font: fontBold, color: navy });
  const instructions = [
    "1. Please arrive at the boarding point at least 20 minutes prior to scheduled departure.",
    "2. Carry a valid original Government Photo ID (Aadhaar / Driving License / Passport / Voter ID).",
    "3. Cancellation policy: >24 hrs: 75% refund | 12-24 hrs: 50% refund | <12 hrs: No refund.",
    `4. 24/7 Support Helpline: ${COMPANY_INFO.phone} | Email: ${COMPANY_INFO.email}`,
  ];
  instructions.forEach((line, i) => {
    page.drawText(line, { x: 28, y: y - 18 - i * 15, size: 8.5, font: fontRegular, color: muted });
  });

  // Footer
  page.drawRectangle({ x: 0, y: 0, width, height: 40, color: navy });
  page.drawText(`${COMPANY_INFO.name}  |  ${COMPANY_INFO.address}`, {
    x: 28,
    y: 16,
    size: 8.5,
    font: fontRegular,
    color: white,
  });

  return pdfDoc.save();
}

export async function generateInvoicePdf(booking: PdfBookingData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const navy = rgb(11 / 255, 31 / 255, 75 / 255);
  const red = rgb(229 / 255, 9 / 255, 20 / 255);
  const white = rgb(1, 1, 1);
  const darkText = rgb(20 / 255, 30 / 255, 55 / 255);
  const muted = rgb(100 / 255, 116 / 255, 139 / 255);
  const lightBg = rgb(244 / 255, 247 / 255, 251 / 255);

  // Header
  page.drawRectangle({ x: 0, y: height - 100, width, height: 100, color: navy });
  page.drawRectangle({ x: 0, y: height - 105, width, height: 5, color: red });

  const logoBytes = await readAssetBytes("logo.png");
  if (logoBytes) {
    try {
      const logoImg = await pdfDoc.embedPng(logoBytes);
      page.drawRectangle({ x: 28, y: height - 84, width: 106, height: 60, color: white });
      page.drawImage(logoImg, { x: 32, y: height - 81, width: 98, height: 54 });
    } catch {
      // ignore
    }
  }

  page.drawText("TAX INVOICE", { x: 430, y: height - 42, size: 18, font: fontBold, color: white });
  page.drawText(`Invoice No: ${booking.invoice?.invoiceNumber || `INV-${booking.bookingRef}`}`, {
    x: 375,
    y: height - 62,
    size: 9.5,
    font: fontBold,
    color: rgb(0.75, 0.9, 1),
  });
  page.drawText(`Date: ${new Date(booking.invoice?.issuedAt || booking.createdAt).toLocaleDateString("en-IN")}`, {
    x: 375,
    y: height - 78,
    size: 9,
    font: fontRegular,
    color: white,
  });

  page.drawText(COMPANY_INFO.name, { x: 150, y: height - 40, size: 14, font: fontBold, color: white });
  page.drawText(`GSTIN: ${booking.invoice?.companyGstin || COMPANY_INFO.gstin}`, {
    x: 150,
    y: height - 58,
    size: 9,
    font: fontRegular,
    color: white,
  });
  page.drawText("Gandhipuram, Coimbatore, TN - 641012", {
    x: 150,
    y: height - 74,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.85, 0.9, 0.98),
  });

  // Billed To & Trip Info
  let y = height - 135;
  page.drawText("BILLED TO", { x: 28, y, size: 9, font: fontBold, color: navy });
  page.drawText(booking.gstCompanyName || booking.contactName, { x: 28, y: y - 16, size: 11, font: fontBold, color: darkText });
  page.drawText(`Phone: ${booking.contactPhone} | Email: ${booking.contactEmail}`, {
    x: 28,
    y: y - 32,
    size: 9,
    font: fontRegular,
    color: muted,
  });
  if (booking.gstNumber) {
    page.drawText(`Customer GSTIN: ${booking.gstNumber}`, {
      x: 28,
      y: y - 47,
      size: 9,
      font: fontBold,
      color: darkText,
    });
  }

  page.drawText("JOURNEY & BOOKING", { x: 340, y, size: 9, font: fontBold, color: navy });
  page.drawText(`Booking Ref: ${booking.bookingRef} (PNR: ${booking.pnr})`, {
    x: 340,
    y: y - 16,
    size: 9.5,
    font: fontBold,
    color: darkText,
  });
  page.drawText(`${booking.trip.route.origin} to ${booking.trip.route.destination} (${booking.trip.travelDate})`, {
    x: 340,
    y: y - 32,
    size: 9,
    font: fontRegular,
    color: darkText,
  });
  page.drawText(`Seats: ${booking.passengers.map((p) => p.seatNumber).join(", ")}`, {
    x: 340,
    y: y - 47,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  // Fare Breakdown Table
  y -= 85;
  page.drawRectangle({ x: 28, y: y - 26, width: width - 56, height: 26, color: navy });
  page.drawText("DESCRIPTION", { x: 42, y: y - 17, size: 9.5, font: fontBold, color: white });
  page.drawText("SAC CODE", { x: 330, y: y - 17, size: 9.5, font: fontBold, color: white });
  page.drawText("AMOUNT (INR)", { x: 465, y: y - 17, size: 9.5, font: fontBold, color: white });

  const cgst = booking.invoice?.cgstAmount ?? Math.round((booking.gstAmount / 2) * 100) / 100;
  const sgst = booking.invoice?.sgstAmount ?? Math.round((booking.gstAmount - cgst) * 100) / 100;

  const lineItems: [string, string, string][] = [
    [
      `Bus Passenger Ticket Fare (${booking.passengers.length} seat${booking.passengers.length > 1 ? "s" : ""})`,
      "996411",
      `Rs. ${booking.baseFare.toFixed(2)}`,
    ],
    ...(booking.discountAmount > 0
      ? [[`Promotional Coupon Discount (${booking.couponCode || "APPLIED"})`, "-", `- Rs. ${booking.discountAmount.toFixed(2)}`] as [string, string, string]]
      : []),
    ["CGST @ 2.5%", "996411", `Rs. ${cgst.toFixed(2)}`],
    ["SGST @ 2.5%", "996411", `Rs. ${sgst.toFixed(2)}`],
    ["Platform & Convenience Fee", "998599", `Rs. ${booking.convenienceFee.toFixed(2)}`],
    ...(booking.insuranceFee > 0
      ? [["Travel Accident & Baggage Insurance", "997133", `Rs. ${booking.insuranceFee.toFixed(2)}`] as [string, string, string]]
      : []),
  ];

  y -= 26;
  lineItems.forEach((item, idx) => {
    const rowY = y - 26;
    if (idx % 2 === 1) {
      page.drawRectangle({ x: 28, y: rowY, width: width - 56, height: 26, color: lightBg });
    }
    page.drawText(item[0], { x: 42, y: rowY + 9, size: 9.5, font: fontRegular, color: darkText });
    page.drawText(item[1], { x: 330, y: rowY + 9, size: 9.5, font: fontRegular, color: muted });
    page.drawText(item[2], { x: 465, y: rowY + 9, size: 9.5, font: fontBold, color: darkText });
    y -= 26;
  });

  // Total Paid Row
  y -= 8;
  page.drawRectangle({ x: 28, y: y - 34, width: width - 56, height: 34, color: rgb(0.92, 0.96, 1) });
  page.drawText("TOTAL PAID (INCLUSIVE OF ALL TAXES)", {
    x: 42,
    y: y - 21,
    size: 10.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Rs. ${booking.totalAmount.toFixed(2)}`, {
    x: 465,
    y: y - 21,
    size: 12,
    font: fontBold,
    color: red,
  });

  // Payment Summary Box
  y -= 70;
  page.drawRectangle({
    x: 28,
    y: y - 70,
    width: width - 56,
    height: 70,
    color: lightBg,
    borderColor: rgb(0.85, 0.89, 0.95),
    borderWidth: 1,
  });
  page.drawText("PAYMENT DETAILS", { x: 42, y: y - 18, size: 9.5, font: fontBold, color: navy });
  page.drawText(`Payment ID: ${booking.payment?.razorpayPaymentId || "COUNTER-PAY"}`, {
    x: 42,
    y: y - 36,
    size: 9.5,
    font: fontRegular,
    color: darkText,
  });
  page.drawText(`Payment Mode: ${booking.payment?.method || "ONLINE"}   |   Status: ${booking.payment?.status || "PAID"}`, {
    x: 42,
    y: y - 54,
    size: 9.5,
    font: fontRegular,
    color: darkText,
  });

  // Terms
  y -= 105;
  page.drawText("TERMS & CONDITIONS", { x: 28, y, size: 9.5, font: fontBold, color: navy });
  const terms = [
    "• Subject to Coimbatore jurisdiction. All fares are inclusive of applicable GST under SAC 996411.",
    "• Refunds for cancelled tickets are credited back to the original payment source within 5-7 business days.",
    "• This is a computer-generated tax invoice and does not require a physical signature.",
  ];
  terms.forEach((t, i) => {
    page.drawText(t, { x: 28, y: y - 16 - i * 14, size: 8.5, font: fontRegular, color: muted });
  });

  page.drawRectangle({ x: 0, y: 0, width, height: 38, color: navy });
  page.drawText(`${COMPANY_INFO.name} | ${COMPANY_INFO.email} | ${COMPANY_INFO.phone}`, {
    x: 28,
    y: 14,
    size: 8.5,
    font: fontRegular,
    color: white,
  });

  return pdfDoc.save();
}
