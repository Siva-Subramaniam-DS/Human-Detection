import { NextResponse } from "next/server";
// import { rtdb } from "@/lib/firebase";

export async function POST(req: Request) {
  try {
    const { arucoId, status, activity, faceScore } = await req.json();
    
    // Simulate logging to firebase
    // const accessLogRef = ref(rtdb, 'accessLogs');
    // await push(accessLogRef, { arucoId, status, activity, faceScore, timestamp: Date.now() });
    
    return NextResponse.json({ success: true, logged: { arucoId, status, activity } });
  } catch (error) {
    return NextResponse.json({ error: "Failed to log access" }, { status: 500 });
  }
}
