"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function MembersPage() {
  const [members] = useState([
    { arucoId: 1042, name: "Alice Johnson", role: "employee", status: "online" },
    { arucoId: 1043, name: "Bob Smith", role: "contractor", status: "offline" },
  ]);

  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem)] px-4 py-8 gap-8 max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Member Management</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Registered Personnel</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {members.map(member => (
              <div key={member.arucoId} className="flex justify-between items-center bg-secondary/20 p-4 rounded-lg">
                <div>
                  <span className="font-semibold text-foreground">{member.name} ({member.role})</span>
                  <p className="text-sm text-muted-foreground">ArUco ID: #{member.arucoId}</p>
                </div>
                <div>
                  {member.status === "online" ? (
                    <Badge variant="success">Online</Badge>
                  ) : (
                    <Badge variant="outline">Offline</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
