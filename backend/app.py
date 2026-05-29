from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional
import uuid

# Database imports
from init_db import SessionLocal, Employee
from sqlalchemy.orm import Session
from fastapi import Depends

app = FastAPI(title="SafeGuard AI - Smart Access & Monitoring")

# Models
class AuthAttempt(BaseModel):
    user_id: Optional[str] = None
    method: str  # "FACE" or "RFID"
    status: bool # True: Success, False: Denied
    timestamp: datetime = datetime.now()

class SafetyAlert(BaseModel):
    id: str = str(uuid.uuid4())
    type: str  # "HELMET_MISSING", "HAZARD_DETECTED", "UNAUTHORIZED_ENTRY"
    severity: str # "LOW", "MEDIUM", "HIGH"
    location: str
    timestamp: datetime = datetime.now()
    resolved: bool = False

# In-memory storage (Replace with DB for production)
logs = []
alerts = []

# Dependency to get DB session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/")
async def root():
    return {"status": "Online", "service": "SafeGuard Cloud Server"}

@app.get("/employees/{aruco_id}")
async def get_employee_by_aruco_id(aruco_id: int, db: Session = Depends(get_db)):
    employee = db.query(Employee).filter(Employee.aruco_id == aruco_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee

@app.get("/employees")
async def get_all_employees(db: Session = Depends(get_db)):
    employees = db.query(Employee).all()
    return employees

@app.post("/log-access")
async def log_access(attempt: AuthAttempt):
    logs.append(attempt)
    return {"message": "Access logged successfully", "data": attempt}

@app.post("/trigger-alert")
async def trigger_alert(alert: SafetyAlert):
    alerts.append(alert)
    # Here you would integrate SMS/Email logic (e.g., Twilio / SendGrid)
    print(f"!!! ALERT TRIGGERED: {alert.type} at {alert.location} !!!")
    return {"status": "Alert Sent", "id": alert.id}

@app.get("/dashboard-data")
async def get_dashboard():
    return {
        "recent_logs": logs[-10:],
        "active_alerts": [a for a in alerts if not a.resolved],
        "system_health": "Optimal"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
