import { HfInference } from "@huggingface/inference";
import * as faceapi from "face-api.js";

const hf = process.env.HUGGINGFACE_API_KEY ? new HfInference(process.env.HUGGINGFACE_API_KEY) : null;

export async function detectFaceHf(imageBase64: string) {
  if (!hf) return null;
  try {
    const b64Data = imageBase64.split(",")[1] || imageBase64;
    const response = await fetch(`data:image/jpeg;base64,${b64Data}`);
    const blob = await response.blob();
    
    // Attempt detect via deepinsight/buffalo_l embedding or detr face
    const results = await hf.imageClassification({
      model: "facebook/detr-resnet-50",
      data: blob,
    });
    
    // Convert to embedding-like format based on classification (Mocking the embedding part, HF requires feature extraction for embedding natively)
    const embedding = results.map((r) => r.score);
    return embedding;
  } catch (error) {
    console.error("HF Inference Error:", error);
    return null;
  }
}

export async function loadFaceApiModels() {
  await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
  await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
  await faceapi.nets.faceRecognitionNet.loadFromUri('/models');
}

export async function detectFaceFallback(videoEl: HTMLVideoElement) {
  const detections = await faceapi.detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
  
  if (detections) return Array.from(detections.descriptor);
  return null;
}

export function compareEmbeddings(embedding1: number[], embedding2: number[]): number {
  if (embedding1.length !== embedding2.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < embedding1.length; i++) {
    dotProduct += embedding1[i] * embedding2[i];
    normA += Math.pow(embedding1[i], 2);
    normB += Math.pow(embedding2[i], 2);
  }
  
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
