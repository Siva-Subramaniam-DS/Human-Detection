import CameraFeed from "@/components/CameraFeed";
import { Badge } from "@/components/ui/badge";
import { ScanFace, ActivitySquare } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-3.5rem)] px-4 py-12 gap-12 max-w-7xl mx-auto w-full">
      <div className="text-center space-y-4 max-w-2xl">
        <div className="inline-flex space-x-4">
          <Badge variant="outline" className="px-3 py-1 space-x-2">
            <ScanFace className="w-4 h-4 text-primary" />
            <span>ArUco Scanner Active</span>
          </Badge>
          <Badge variant="outline" className="px-3 py-1 space-x-2">
            <ActivitySquare className="w-4 h-4 text-warning" />
            <span>YOLOv8 Active</span>
          </Badge>
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground">
          Contactless 
          <span className="bg-gradient-to-r from-primary to-ring bg-clip-text text-transparent ml-3">
            Authentication
          </span>
        </h1>
        <p className="text-muted-foreground text-lg sm:text-xl font-medium">
          Real-time safety monitoring powered by AI. Present your ArUco badge and face to verify access or detect safety hazards.
        </p>
      </div>

      <div className="w-full">
        <CameraFeed />
      </div>

    </div>
  );
}
