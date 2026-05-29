import subprocess
import time
import os
import sys

def start_services():
    print("🚀 Starting SafeGuard AI System...")
    
    # 1. Start Backend
    print("--- Starting Backend Server (Cloud) ---")
    backend_proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.app:app", "--reload", "--port", "8000"], 
                                  shell=True)
    
    time.sleep(3) # Wait for backend to be ready
    
    # 2. Start Monitoring
    print("--- Starting Entry Monitoring Zone ---")
    monitoring_proc = subprocess.Popen([sys.executable, "monitoring/safety_analysis.py"], 
                                     shell=True)
    
    # 3. Start Terminal
    print("--- Starting Terminal Access Auth ---")
    terminal_proc = subprocess.Popen([sys.executable, "terminal/face_auth.py"], 
                                   shell=True)

    print("\n✅ System fully operational.")
    print("🔗 View Dashboard: Open 'dashboard/index.html' in your browser.")
    print("Press Ctrl+C to stop all services.")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n🛑 Shutting down...")
        backend_proc.terminate()
        monitoring_proc.terminate()
        terminal_proc.terminate()

if __name__ == "__main__":
    start_services()
