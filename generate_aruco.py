import cv2
import os
import sys

# Try importing aruco
try:
    if hasattr(cv2, 'aruco'):
        aruco = cv2.aruco
    else:
        print("cv2.aruco module not found. You might need to install opencv-contrib-python")
        sys.exit(1)
except ImportError:
    print("cv2 not found.")
    sys.exit(1)

output_dir = "aruco_markers"
if not os.path.exists(output_dir):
    os.makedirs(output_dir)

# Define the dictionary we want to use. Commonly used is DICT_6X6_250 or DICT_4X4_50
# Let's use DICT_6X6_250 for now, or maybe DICT_4X4_50 is simpler and standard
try:
    aruco_dict = aruco.getPredefinedDictionary(aruco.DICT_4X4_50)
except AttributeError:
    # Older versions of OpenCV use Dictionary_get
    aruco_dict = aruco.Dictionary_get(aruco.DICT_4X4_50)

# Generate 10 markers
num_markers = 10
marker_size = 200 # pixels

for i in range(num_markers):
    try:
        # OpenCV 4.7+
        marker_image = aruco.generateImageMarker(aruco_dict, i, marker_size)
    except AttributeError:
        # Older versions
        marker_image = aruco.drawMarker(aruco_dict, i, marker_size)
    
    filename = os.path.join(output_dir, f"aruco_ID_{i}.png")
    cv2.imwrite(filename, marker_image)
    print(f"Generated {filename}")

print("Done generating ArUco markers.")
