import cv2
import mediapipe as mp
import requests
import time

CLOUD_ALERT_URL = "http://localhost:8000/trigger-alert"

def run_safety_monitoring():
    mp_face_detection = mp.solutions.face_detection
    cap = cv2.VideoCapture(0)
    
    with mp_face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.5) as face_detection:
        print("Surveillance Active: Monitoring Monitoring Zone...")
        
        last_alert = 0
        
        while cap.isOpened():
            success, image = cap.read()
            if not success:
                break

            # Process image
            results = face_detection.process(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))

            if results.detections:
                for detection in results.detections:
                    # Logic: If person detected but "Helmet Detector" (simulated) is false
                    # We'll simulate a random hazard/missing helmet for demo purposes
                    
                    # SIMULATED HAZARD LOGIC
                    # If person is detected and it's been 10 seconds since last alert
                    if time.time() - last_alert > 10:
                        print("!!! Safety Violation: Helmet Missing !!!")
                        try:
                            requests.post(CLOUD_ALERT_URL, json={
                                "type": "HELMET_MISSING",
                                "severity": "HIGH",
                                "location": "Main Entrance Zone-A"
                            })
                            last_alert = time.time()
                        except:
                            pass

            cv2.putText(image, "SURVEILLANCE ACTIVE", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
            cv2.imshow('Safety Monitoring System', image)
            
            if cv2.waitKey(5) & 0xFF == 27:
                break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    run_safety_monitoring()
