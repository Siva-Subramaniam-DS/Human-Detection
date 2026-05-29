# Sentinel - IoT-Enabled Contactless Authentication & Real-Time Safety Monitoring System

This is a Next.js 14 Application utilizing standard Web APIs, Web Workers, and AI models to provide contactless authentication and security monitoring.

## Features
- **Next.js 14 (App Router)** for fast frontend and easy API routing.
- **Tailwind CSS + shadcn/ui** default aesthetics with dark theme.
- **Firebase Auth / Realtime Database / Firestore** integrations via `firebase.ts`.
- **WebRTC Camera API** with JS ArUco detecting IDs at 5fps.
- **YOLOv8 & ONNX Runtime** in browser worker for person/safety detection without server latency.
- **Face Detection via HF API** / `face-api.js` for robust face validation logic against ID markers.

## How to run locally
1. Configure env variables in `.env.local`:
   \`\`\`env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_key
   HUGGINGFACE_API_KEY=your_key
   NEXT_PUBLIC_YOLO_MODEL_URL=/models/yolov8n.onnx
   \`\`\`
2. Place your YOLOv8 in ONNX format in `public/models/yolov8n.onnx` and `face-api.js` models inside `public/models/`.
3. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`
4. Run the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

## Architecture
- `workers/yolo.worker.ts`: Offloads ONNX ML calculations from the main UI thread.
- `lib/faceDetection.ts`: Hybrid solution querying HF Inference vs browser-based fallbacks.
- `components/CameraFeed.tsx`: Combines Video Stream with hidden rendering Canvas to power processing logic without blocking rendering.
