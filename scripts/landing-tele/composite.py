import cv2, json, numpy as np, subprocess, sys
OUT_W, OUT_H = 1920, 1080
FPS, LOOP, XFADE, START = 30, 12.0, 0.35, 0.0   # loop length = word cycle (4 words x 3 s)
base = cv2.imread('base.png')
s = OUT_W / base.shape[1]
full_h = round(base.shape[0] * s)              # 1082
crop_top = (full_h - OUT_H) // 2
base_up = cv2.resize(base, (OUT_W, full_h), interpolation=cv2.INTER_LANCZOS4)[crop_top:crop_top + OUT_H].astype(np.float32)
occ = np.load('occluder.npy')
occ_up = cv2.resize(occ, (OUT_W, full_h), interpolation=cv2.INTER_LINEAR)[crop_top:crop_top + OUT_H][..., None]
QUAD = np.float32([[444, 21], [1330, 20], [1330, 464], [446, 465]]) * s - np.float32([0, crop_top])

ix = json.load(open('frames/index.json'))
ts = np.array([f['t'] for f in ix])
cache = {}
def rec(i):
    if i not in cache:
        cache[i] = cv2.imread('frames/' + ix[i]['name']).astype(np.float32)
        if len(cache) > 8: cache.pop(next(iter(cache)))
    return cache[i]
def rec_at(t):
    """Recording at time t, blending the two nearest captured frames so uneven capture gaps don't stutter."""
    j = int(np.searchsorted(ts, t))
    j = min(max(j, 1), len(ts) - 1)
    a, b = ts[j - 1], ts[j]
    w = 0.0 if b <= a else min(1.0, max(0.0, (t - a) / (b - a)))
    return rec(j - 1) * (1 - w) + rec(j) * w

src_w, src_h = 1600, 800
SS = 2  # supersample the warp for clean text edges
M = cv2.getPerspectiveTransform(np.float32([[0, 0], [src_w, 0], [src_w, src_h], [0, src_h]]), QUAD * SS)
cover = cv2.warpPerspective(np.full((src_h, src_w), 255, np.uint8), M, (OUT_W * SS, OUT_H * SS), flags=cv2.INTER_LINEAR)
cover = cv2.resize(cover, (OUT_W, OUT_H), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255.0

# Screen look: a touch less contrast, faint diagonal glare and slightly dimmer edges, like a real panel in a dim room.
yy, xx = np.mgrid[0:src_h, 0:src_w].astype(np.float32)
glare = np.clip(1.0 - (xx / src_w * 0.7 + yy / src_h * 0.9), 0, 1) ** 2 * 10.0
edge = 1.0 - 0.10 * (((xx / src_w - 0.5) * 2) ** 2 + ((yy / src_h - 0.5) * 2) ** 2) / 2
def grade(img):
    img = (img - 128.0) * 0.94 + 128.0 - 6.0
    img = img * edge[..., None] + glare[..., None]
    return np.clip(img, 0, 255)

def screen_frame(t):
    img = rec_at(START + t)
    if t > LOOP - XFADE:   # blend into the loop start so the tunnel doesn't jump
        w = (t - (LOOP - XFADE)) / XFADE
        img = img * (1 - w) + rec_at(START + t - LOOP) * w
    img = grade(img)
    img = cv2.GaussianBlur(img, (0, 0), 0.35)
    warped = cv2.warpPerspective(img, M, (OUT_W * SS, OUT_H * SS), flags=cv2.INTER_CUBIC)
    return cv2.resize(warped, (OUT_W, OUT_H), interpolation=cv2.INTER_AREA)

def frame(t):
    scr = screen_frame(t)
    out = base_up * (1 - cover) + scr * cover
    out = out * (1 - occ_up) + base_up * occ_up
    return np.clip(out, 0, 255).astype(np.uint8)

def still_from(path):
    """Composición quieta con una captura cualquiera de 1600x800 en la pantalla."""
    img = cv2.imread(path).astype(np.float32)
    img = cv2.GaussianBlur(grade(img), (0, 0), 0.35)
    warped = cv2.resize(cv2.warpPerspective(img, M, (OUT_W * SS, OUT_H * SS), flags=cv2.INTER_CUBIC), (OUT_W, OUT_H), interpolation=cv2.INTER_AREA)
    out = base_up * (1 - cover) + warped * cover
    out = out * (1 - occ_up) + base_up * occ_up
    return np.clip(out, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'still':
        cv2.imwrite('poster.png', frame(0.0))
    elif mode == 'image':          # python composite.py image <captura-1600x800.png> <salida.png>
        cv2.imwrite(sys.argv[3], still_from(sys.argv[2]))
    elif mode == 'video':
        n = int(LOOP * FPS)
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{OUT_W}x{OUT_H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'ffv1', 'master.mkv'], stdin=subprocess.PIPE)
        for k in range(n):
            ff.stdin.write(frame(k / FPS).tobytes())
        ff.stdin.close(); ff.wait()
        print('frames', n)
