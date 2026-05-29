"use client";

import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Camera, ShieldCheck, ShieldAlert, Users } from "lucide-react";

export default function DashboardPage() {
  const [stats, setStats] = useState({
    granted: 154,
    denied: 12,
    alerts: 3,
    onlineMembers: 42
  });

  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem)] px-4 py-8 gap-8 max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">System Dashboard</h1>
        <Badge variant="outline" className="px-4 py-1.5 space-x-2 text-success border-success/30 bg-success/10">
          <Activity className="w-4 h-4 animate-pulse" />
          <span>System Online</span>
        </Badge>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Access Granted</CardTitle>
            <ShieldCheck className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.granted}</div>
            <p className="text-xs text-muted-foreground mt-1">+20.1% from last month</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Access Denied</CardTitle>
            <ShieldAlert className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.denied}</div>
            <p className="text-xs text-muted-foreground mt-1">-5% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Hazard Alerts</CardTitle>
            <Activity className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.alerts}</div>
            <p className="text-xs text-muted-foreground mt-1">Requires immediate attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Members</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.onlineMembers}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently checked in</p>
          </CardContent>
        </Card>
      </div>
      
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="col-span-1 border border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Camera Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center">
                <Camera className="w-5 h-5 mr-3 text-muted-foreground" />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-medium leading-none">Main Entrance</p>
                  <p className="text-sm text-muted-foreground">1080p, 30fps</p>
                </div>
                <Badge variant="success" className="bg-success text-success-foreground">Online</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="col-span-1 border border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Recent Logs</CardTitle>
          </CardHeader>
          <CardContent>
             <div className="space-y-4">
               {/* Placeholder Logs */}
               <div className="flex justify-between items-center bg-background/50 p-2 rounded-md">
                 <div>
                   <span className="font-semibold text-sm">ArUco #1042</span>
                   <p className="text-xs text-muted-foreground">Checking in...</p>
                 </div>
                 <Badge variant="success">Granted</Badge>
               </div>
               <div className="flex justify-between items-center bg-background/50 p-2 rounded-md">
                 <div>
                   <span className="font-semibold text-sm">Unknown ArUco</span>
                   <p className="text-xs text-muted-foreground">Face mismatch</p>
                 </div>
                 <Badge variant="destructive">Denied</Badge>
               </div>
             </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
