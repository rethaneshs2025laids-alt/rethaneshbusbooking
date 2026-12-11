import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateTicketPdf } from "@/lib/pdf";
import {
  findFallbackBooking,
  hydrateFallbackBooking,
  isDatabaseConfigured,
} from "@/lib/fallback-store";

export async function GET(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const booking = !isDatabaseConfigured()
      ? (() => {
          const fb = findFallbackBooking(req, params.ref);
          return fb ? hydrateFallbackBooking(fb) : null;
        })()
      : await prisma.booking.findUnique({
          where: { bookingRef: params.ref },
          include: {
            trip: { include: { bus: true, route: true } },
            passengers: true,
            payment: true,
            invoice: true,
          },
        });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const pdfBytes = await generateTicketPdf(booking);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rethanesh-Ticket-${booking.bookingRef}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Ticket PDF error:", err);
    return NextResponse.json({ error: "Failed to generate PDF ticket" }, { status: 500 });
  }
}
