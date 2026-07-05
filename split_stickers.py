import cv2
import numpy as np
import os

os.makedirs('images/stickers', exist_ok=True)
img = cv2.imread('images/stickers_sheet.png', cv2.IMREAD_UNCHANGED)

if img is None:
    print("Error: Could not read images/stickers_sheet.png")
    exit(1)

if img.shape[2] == 4:
    alpha = img[:,:,3]
    _, thresh = cv2.threshold(alpha, 10, 255, cv2.THRESH_BINARY)
else:
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY_INV)

# Remove noise
kernel = np.ones((5,5), np.uint8)
thresh = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)

contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

count = 1
for cnt in contours:
    x, y, w, h = cv2.boundingRect(cnt)
    if w > 30 and h > 30:
        # Add a tiny padding
        px = max(0, x-5)
        py = max(0, y-5)
        pw = min(img.shape[1]-x, w+10)
        ph = min(img.shape[0]-y, h+10)
        
        crop = img[py:py+ph, px:px+pw]
        cv2.imwrite(f'images/stickers/sticker_{count}.png', crop)
        count += 1

print(f"Extracted {count-1} stickers")
