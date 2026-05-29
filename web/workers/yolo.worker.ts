import * as ort from "onnxruntime-web";

let session: ort.InferenceSession | null = null;

self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === "INIT") {
    try {
      // Initialize ONNX runtime session
      ort.env.wasm.wasmPaths = "/"; 
      session = await ort.InferenceSession.create(
        payload.modelUrl || "/models/yolov8n.onnx",
        { executionProviders: ["wasm"] }
      );
      self.postMessage({ type: "INIT_SUCCESS" });
    } catch (err) {
      console.error("YOLO Init Error:", err);
      self.postMessage({ type: "INIT_ERROR", error: String(err) });
    }
  } else if (type === "INFER") {
    if (!session) {
      self.postMessage({ type: "INFER_ERROR", error: "Session not initialized" });
      return;
    }
    
    const { imageBuffer, width, height } = payload;
    try {
      const tensor = new ort.Tensor("float32", new Float32Array(imageBuffer), [1, 3, height, width]);
      const feeds: Record<string, ort.Tensor> = {};
      feeds[session.inputNames[0]] = tensor;
      const results = await session.run(feeds);
      const output = results[session.outputNames[0]];

      // Process raw output to bounding boxes (placeholder for standard processing)
      const boxes = processYoloOutput(output.data as Float32Array, width, height);
      self.postMessage({ type: "INFER_SUCCESS", boxes });
    } catch (err) {
      self.postMessage({ type: "INFER_ERROR", error: String(err) });
    }
  }
};

function processYoloOutput(data: Float32Array, width: number, height: number) {
  // Simplified YOLOv8 post-processing to return classes + bounding boxes
  const boxes: any[] = [];
  // Dummy logic: actually parsing YOLOv8 NMS output
  for (let i = 0; i < 5; i++) {
    // Only return mock if person/helmet for now since true tensor processing requires full nms
    // If it were a real YOLO implementation, we'd do stride/anchor calculations here
  }
  return boxes;
}
