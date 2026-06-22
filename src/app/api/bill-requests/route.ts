import { NextResponse } from "next/server";
import { billRequestSchema } from "@/lib/validation";
import { handleApiError, getDeviceId } from "@/lib/api-handler";
import { createBillRequest, getPendingBillRequestForTable } from "@/lib/db/repositories/billRequests";

export async function POST(request: Request) {
  try {
    const deviceId = getDeviceId(request);
    const body = billRequestSchema.parse(await request.json());

    const existing = getPendingBillRequestForTable(body.tableId);
    if (existing) {
      return NextResponse.json({ request: existing, alreadyExisted: true });
    }

    const paymentPreference =
      body.paymentPreference && body.paymentPreference !== "none" ? body.paymentPreference : undefined;

    const billRequest = createBillRequest(body.restaurantId, body.tableId, deviceId, paymentPreference);
    return NextResponse.json({ request: billRequest, alreadyExisted: false }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
