import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { type, message, arucoId, imageSnapshot } = await req.json();
    
    // Simulate logging alert
    // await push(ref(rtdb, 'alerts'), { type, message, arucoId, timestamp: Date.now(), imageSnapshot });
    
    return NextResponse.json({ success: true, alert: { type, message } });
  } catch (error) {
    return NextResponse.json({ error: "Failed to log alert" }, { status: 500 });
  }
}
