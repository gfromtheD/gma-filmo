import cv2, numpy as np
im = cv2.imread('base.png')
H, W = im.shape[:2]
QUAD = np.float32([[444, 21], [1330, 20], [1330, 464], [446, 465]])
screen = np.zeros((H, W), np.uint8)
cv2.fillConvexPoly(screen, QUAD.astype(np.int32), 255)

def grab(x0, y0, x1, y1, fg_ellipse):
    crop = im[y0:y1, x0:x1].copy()
    m = np.full(crop.shape[:2], cv2.GC_PR_BGD, np.uint8)
    sc = screen[y0:y1, x0:x1]
    m[sc == 0] = cv2.GC_PR_FGD            # off-screen pixels near the head: likely person/room
    (cx, cy), (ax, ay) = fg_ellipse
    cv2.ellipse(m, (cx - x0, cy - y0), (ax, ay), 0, 0, 360, cv2.GC_FGD, -1)
    # deep inside the screen, far from the head: definitely screen
    far = cv2.erode(sc, np.ones((3, 3), np.uint8), iterations=1)
    return crop, m, far

masks = np.zeros((H, W), np.float32)
# Man's head (bottom-right) and woman's hair (bottom-left).
for (x0, y0, x1, y1), ell, bg_rect in [
    ((1150, 300, 1420, 480), ((1345, 440), (95, 70)), (1150, 300, 1235, 470)),
    ((380, 380, 620, 500), ((450, 520), (120, 70)), (520, 380, 620, 440)),
]:
    crop, m, far = grab(x0, y0, x1, y1, ell)
    bx0, by0, bx1, by1 = bg_rect
    m[by0 - y0:by1 - y0, bx0 - x0:bx1 - x0][far[by0 - y0:by1 - y0, bx0 - x0:bx1 - x0] > 0] = cv2.GC_BGD
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    if x0 == 1150:
        # Above the head's crown the dark screen edge is screen, not hair.
        strip = far[0:333 - y0, :] > 0
        m[0:333 - y0, :][strip] = cv2.GC_BGD
    cv2.grabCut(crop, m, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    fg = np.where((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD), 1.0, 0.0).astype(np.float32)
    masks[y0:y1, x0:x1] = np.maximum(masks[y0:y1, x0:x1], fg)

# Soft edge, only where it overlaps the screen.
soft = cv2.GaussianBlur(masks, (0, 0), 1.2)
soft *= (screen > 0)
np.save('occluder.npy', soft)
test = im.copy().astype(np.float32)
mag = np.zeros_like(test); mag[:] = (180, 40, 200)
s = (screen > 0)[..., None].astype(np.float32)
test = test * (1 - s) + mag * s
a = soft[..., None]
test = test * (1 - a) + im.astype(np.float32) * a
cv2.imwrite('test-full.png', test.astype(np.uint8))
cv2.imwrite('test-man.png', cv2.resize(test[290:480, 1140:1430].astype(np.uint8), None, fx=2, fy=2))
cv2.imwrite('test-woman.png', cv2.resize(test[370:480, 370:640].astype(np.uint8), None, fx=2, fy=2))
