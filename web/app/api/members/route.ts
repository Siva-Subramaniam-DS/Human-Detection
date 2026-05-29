import { NextResponse } from "next/server";

export async function GET(req: Request) {
  try {
    // const snapshot = await get(ref(rtdb, 'members'));
    // const members = snapshot.val() || {};
    
    return NextResponse.json([
      { arucoId: 1042, name: "Alice Johnson", role: "employee" },
      { arucoId: 1043, name: "Bob Smith", role: "contractor" }
    ]);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, role, faceEmbedding, photoURL } = await req.json();
    
    // Auto increment ArUco ID logic
    // const countRef = doc(db, "settings", "arucoCounter");
    // const nextId = await runTransaction(db, async (t) => {
    //    const doc = await t.get(countRef);
    //    const newId = doc.data().count + 1;
    //    t.update(countRef, { count: newId });
    //    return newId;
    // });
    
    const arucoId = Math.floor(1000 + Math.random() * 9000); // Simulate
    
    // await setDoc(doc(db, "members", String(arucoId)), {
    //    arucoId, name, role, faceEmbedding, registeredAt: Date.now(), photoURL
    // });
    
    return NextResponse.json({ success: true, member: { arucoId, name, role } });
  } catch (error) {
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
