"use client";

import React, { useRef, useState, useEffect } from "react";
// @ts-ignore
import { AR } from "js-aruco2";
import { detectFaceFallback, loadFaceApiModels } from "@/lib/faceDetection";
import { Button } from "@/components/ui/button";
import { ShieldCheck, ShieldAlert, Cpu } from "lucide-react";

export default function CameraFeed() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [status, setStatus] = useState<"IDLE" | "SCANNING" | "AUTHENTICATED" | "DENIED">("IDLE");
  const [activity, setActivity] = useState<string>("Normal");
  
  const detectorRef = useRef<any>(null); // js-aruco detector

  useEffect(() => {
    // initialize js-aruco detector
    detectorRef.current = new AR.Detector();
    
    const initCamera = async () => {
      try {
        // Request camera permission first to unlock device labels and proper IDs
        const initialStream = await navigator.mediaDevices.getUserMedia({ video: true });
        // Stop it so it doesn't hold the camera while we enumerate and request again
        initialStream.getTracks().forEach(track => track.stop());
        
        const deviceInfos = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = deviceInfos.filter((d) => d.kind === "videoinput");
        setDevices(videoDevices);
        
        if (videoDevices.length > 0) {
          // Setting this will trigger the other useEffect
          setSelectedDevice(videoDevices[0].deviceId || "");
        } else {
          // If no specific devices but permission was granted
          setSelectedDevice("");
        }
      } catch (err) {
        console.error("Failed to initialize camera:", err);
      }
    };
    
    initCamera();
    
    loadFaceApiModels().then(() => console.log("Face API models loaded"));
  }, []);

  useEffect(() => {
    if (selectedDevice !== null) {
      // Even if deviceId is empty string, we want to start default camera
      startCamera(selectedDevice);
    }
  }, [selectedDevice]);

  const startCamera = async (deviceId: string) => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        if (videoRef.current && videoRef.current.srcObject) {
          const oldStream = videoRef.current.srcObject as MediaStream;
          oldStream.getTracks().forEach((track) => track.stop());
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId } } : true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(e => console.error("Error playing video:", e));
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
      }
    }
  };

  const processFrame = () => {
    if (!videoRef.current || !canvasRef.current || !detectorRef.current) return;
    const cw = canvasRef.current.width;
    const ch = canvasRef.current.height;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    
    ctx.drawImage(videoRef.current, 0, 0, cw, ch);
    const imageData = ctx.getImageData(0, 0, cw, ch);
    
    // ArUco detection
    const markers = detectorRef.current.detect(imageData);
    
    if (markers.length > 0) {
      // Draw markers
      for (const marker of markers) {
        // Find corners
        let corners = marker.corners;
        ctx.strokeStyle = "red";
        ctx.beginPath();
        for (let i = 0; i < 4; i++){
          ctx.lineTo(corners[i].x, corners[i].y);
        }
        ctx.closePath();
        ctx.stroke();
        
        ctx.fillStyle = "red";
        ctx.fillText(marker.id, corners[0].x, corners[0].y - 10);
      }
      
      // Found marker, check face immediately
      if (status === "IDLE" || status === "SCANNING") {
        handleAuthentication(markers[0].id);
      }
    }
    
    requestAnimationFrame(processFrame);
  };

  const handleAuthentication = async (arucoId: number) => {
    setStatus("SCANNING");
    
    // In a real implementation we look up Firebase.
    // E.g., const member = await getMemberByAruco(arucoId)
    // Here we simulate the fallback logic
    
    if (videoRef.current) {
      const embedding = await detectFaceFallback(videoRef.current);
      if (embedding) {
        // Compare with stored embedding
        // const matchScore = compareEmbeddings(embedding, member.faceEmbedding);
        const randMatchScore = Math.random(); // Placeholder
        
        if (randMatchScore > 0.5) {
          setStatus("AUTHENTICATED");
          setTimeout(() => setStatus("IDLE"), 3000);
        } else {
          setStatus("DENIED");
          setTimeout(() => setStatus("IDLE"), 3000);
        }
      }
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 pt-0 w-full max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center rounded-xl border border-border/50 bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl leading-none font-semibold text-foreground tracking-tight">Camera Feed</h2>
          <p className="text-sm text-muted-foreground">Live stream for ArUco and face verification.</p>
        </div>
        
        {/* Device Selection placeholder, generic select UI */}
        <select 
          className="border border-input bg-transparent px-3 py-1 rounded-md text-sm shadow-sm"
          value={selectedDevice || ""} 
          onChange={(e) => setSelectedDevice(e.target.value)}
        >
          {devices.map(device => (
             <option key={device.deviceId} value={device.deviceId} className="bg-background text-foreground">
               {device.label || `Camera ${device.deviceId.substring(0, 5)}...`}
             </option>
          ))}
        </select>
      </div>

      <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-border shadow-md bg-secondary flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover hidden"
          onPlay={() => requestAnimationFrame(processFrame)}
        />
        
        {status === "IDLE" && (
           <div className="absolute z-10 animate-pulse-slow inset-0 bg-background/20" />
        )}
        
        <canvas
          ref={canvasRef}
          className="w-full h-full z-20 absolute top-0 left-0 pointer-events-none object-cover"
          width={1280}
          height={720}
        />
        
        {/* Status Overlay */}
        <div className="absolute bottom-6 right-6 z-30 flex flex-col gap-2">
           {status === "AUTHENTICATED" && (
             <div className="flex items-center gap-2 px-4 py-2 bg-success text-success-foreground font-semibold rounded-full shadow-lg transition-all animate-in slide-in-from-bottom-2">
               <ShieldCheck className="h-5 w-5" /> Access Granted
             </div>
           )}
           {status === "DENIED" && (
             <div className="flex items-center gap-2 px-4 py-2 bg-destructive text-destructive-foreground font-semibold rounded-full shadow-lg transition-all animate-in slide-in-from-bottom-2">
               <ShieldAlert className="h-5 w-5" /> Access Denied
             </div>
           )}
           <div className="flex items-center gap-2 px-4 py-2 bg-background/80 backdrop-blur-md text-foreground text-sm font-semibold rounded-full shadow border border-border">
               <Cpu className="h-4 w-4 text-warning" /> Activity: {activity}
           </div>
        </div>
      </div>
    </div>
  );
}
