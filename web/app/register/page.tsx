"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function RegisterPage() {
  const [role, setRole] = useState("employee");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate generation
    setTimeout(() => {
      setLoading(false);
      alert("Registration initiated! Camera opening to capture face...");
    }, 1500);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-3.5rem)] px-4 py-12 max-w-2xl mx-auto w-full">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-3xl">New Registration</CardTitle>
          <CardDescription>Generate an ArUco badge and register a new member profile.</CardDescription>
        </CardHeader>
        <CardContent>
          <form id="register-form" onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input 
                id="name" 
                placeholder="John Doe" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <select 
                id="role" 
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="employee" className="bg-background text-foreground">Employee</option>
                <option value="visitor" className="bg-background text-foreground">Visitor</option>
                <option value="contractor" className="bg-background text-foreground">Contractor</option>
              </select>
            </div>
          </form>
        </CardContent>
        <CardFooter className="flex justify-between border-t border-border/40 pt-6">
           <Badge variant="outline" className="text-muted-foreground">ArUco ID Auto-Generated</Badge>
          <Button form="register-form" type="submit" disabled={loading}>
            {loading ? "Generating..." : "Register & Capture Face"}
          </Button>
        </CardFooter>
      </Card>
      
      {/* Placeholder for camera capture logic specific to registration */}
    </div>
  );
}
