import cv2
import requests
import time

# Simulation settings
CLOUD_URL = "http://localhost:8000/log-access"

def authenticate_face():
    # Load pre-trained face detector (Haar Cascade)
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    
    cap = cv2.VideoCapture(0)
    print("Terminal Active: Face Detection Running...")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, 1.3, 5)

        for (x, y, w, h) in faces:
            # Draw rectangle around face
            cv2.rectangle(frame, (x, y), (x+w, y+h), (255, 0, 0), 2)
            cv2.putText(frame, "Authenticating...", (x, y-10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)
            
            # Simulate a successful detection after 2 seconds
            # In a real app, you'd compare embedding against a DB
            cv2.imshow('Terminal Access Unit', frame)
            cv2.waitKey(1000)
            
            print("Status: Authentication Success")
            try:
                requests.post(CLOUD_URL, json={
                    "user_id": "EMP_001",
                    "method": "FACE",
                    "status": True
                })
                print("Access Granted. Data sent to IoT Gateway.")
                cap.release()
                cv2.destroyAllWindows()
                return True
            except:
                print("Error: Gateway Offline")
                return False

        cv2.imshow('Terminal Access Unit', frame)
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    authenticate_face()
