"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AlertsPage() {
  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem)] px-4 py-8 gap-8 max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Real-Time Alerts Log</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Recent Detected Incidents</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-destructive/10 border border-destructive/20 p-4 rounded-lg">
              <div>
                <span className="font-semibold text-destructive">No Helmet Detected</span>
                <p className="text-sm text-muted-foreground">ArUco #1043 - Main Entrance</p>
              </div>
              <div className="text-sm text-right">
                <p className="font-semibold">{new Date().toLocaleTimeString()}</p>
                <div className="text-muted-foreground text-xs mt-1">Confidence: 94%</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
