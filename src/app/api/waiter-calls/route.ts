import { NextResponse } from "next/server";
import { waiterCallSchema } from "@/lib/validation";
import { handleApiError, getDeviceId } from "@/lib/api-handler";
import { createWaiterCall, getPendingCallForTable } from "@/lib/db/repositories/waiterCalls";

export async function POST(request: Request) {
  try {
    const deviceId = getDeviceId(request);
    const body = waiterCallSchema.parse(await request.json());

    const existing = getPendingCallForTable(body.tableId);
    if (existing) {
      return NextResponse.json({ call: existing, alreadyExisted: true });
    }

    const call = createWaiterCall(body.restaurantId, body.tableId, deviceId, body.reason);
    return NextResponse.json({ call, alreadyExisted: false }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
