# ดัดภาพที่ถ่ายแบบก้มหรือเอียงกล้องให้เสาตั้งตรงและแท่นได้ระดับ เหมือนหมุนกล้องกลับมาตั้งตรงตอนถ่าย
import cv2
import numpy as np


def rot(p, r, y):
    cx, sx, cy, sy, cz, sz = np.cos(p), np.sin(p), np.cos(y), np.sin(y), np.cos(r), np.sin(r)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])


def solve(size, vert, horz, f=None):
    """vert, horz = เส้นที่ควรตั้งตรงและควรได้ระดับ [(x0, y0, x1, y1), ...] คืนเมทริกซ์ดัดภาพ"""
    w, h = size; f = f or .6 * np.hypot(w, h); K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]]); Ki = np.linalg.inv(K); q = np.zeros(3)
    def err(q):
        H = K @ rot(*q) @ Ki; out = []
        for k, L in ((0, vert), (1, horz)):
            for x0, y0, x1, y1 in L:
                H2 = H @ np.array([[x0, x1], [y0, y1], [1, 1]]); p = H2[:2] / H2[2]; d = p[:, 1] - p[:, 0]; out.append(d[k] / np.hypot(*d))
        return np.array(out)
    for _ in range(30):
        e = err(q); J = np.stack([(err(q + np.eye(3)[i] * 1e-4) - e) / 1e-4 for i in range(3)], 1); q = q - np.linalg.lstsq(J, e, rcond=None)[0]
    return K @ rot(*q) @ Ki, np.degrees(q), np.degrees(np.arcsin(err(q)))


def uprights(img, box=None, lean=14, least=70):
    """หาเส้นตั้งยาว ๆ ในภาพเอง (ขอบเสา กรอบไม้) แล้วคืนมุมก้มกับมุมเอียงที่ทำให้เส้นส่วนใหญ่ตั้งตรง"""
    h, w = img.shape[:2]; x0, y0, x1, y1 = box or (0, 0, w, h); g = cv2.cvtColor(img[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY); L = cv2.createLineSegmentDetector().detect(g)[0].reshape(-1, 4) + np.float32([x0, y0, x0, y0]); d = L[:, 2:] - L[:, :2]; n = np.hypot(*d.T)
    ok = (n > least) & (np.abs(d[:, 0]) < np.tan(np.radians(lean)) * np.abs(d[:, 1])); L, n = L[ok], n[ok]; L = np.where((L[:, 1] > L[:, 3])[:, None], L[:, [2, 3, 0, 1]], L); f = .6 * np.hypot(w, h); K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]]); Ki = np.linalg.inv(K); q = np.zeros(2)
    def err(q):
        H = K @ rot(q[0], q[1], 0) @ Ki; p = H @ np.vstack([np.concatenate([L[:, 0], L[:, 2]]), np.concatenate([L[:, 1], L[:, 3]]), np.ones(2 * len(L))]); p = p[:2] / p[2]; d = p[:, len(L):] - p[:, :len(L)]; return d[0] / np.hypot(*d)
    for _ in range(60):
        e = err(q); W = np.sqrt(n / (1 + (e / .012) ** 2)); J = np.stack([(err(q + np.eye(2)[i] * 1e-4) - e) / 1e-4 for i in range(2)], 1); q = q - np.linalg.lstsq(J * W[:, None], e * W, rcond=None)[0]
    return K @ rot(q[0], q[1], 0) @ Ki, np.degrees(q), (len(L), round(float(np.degrees(np.median(np.abs(err(q))))), 2))


def level(img, vert, horz, view, scale=1., box=None):
    """view = กรอบที่ต้องการบนภาพที่ดัดแล้ว (x0, y0, x1, y1) ในหน่วยพิกเซลเดิม · ไม่ระบุเส้น = หาเส้นตั้งเอง"""
    H, q, e = solve(img.shape[1::-1], vert, horz) if vert else uprights(img, box); x0, y0, x1, y1 = view; T = np.array([[scale, 0, -x0 * scale], [0, scale, -y0 * scale], [0, 0, 1.]])
    return cv2.warpPerspective(img, T @ H, (round((x1 - x0) * scale), round((y1 - y0) * scale)), flags=cv2.INTER_LANCZOS4, borderValue=(0, 255, 0)), q, e


LINES = {6531: dict(vert=[(75, 26, 185, 633), (180, 26, 292, 618), (1339, 0, 1279, 602), (1468, 0, 1400, 607)], horz=[(606, 105, 939, 96), (468, 403, 1086, 387), (458, 665, 1102, 654), (368, 641, 1164, 626), (0, 1079, 1536, 1057)]),
         6530: dict(vert=[(18, 0, 133, 838), (1103, 0, 1008, 838)], horz=[(430, 418, 703, 412), (262, 685, 832, 668), (260, 912, 855, 905), (182, 905, 975, 893), (0, 1512, 1152, 1500)])}
VIEW = {6531: (0, 340, 1480, 1560), 6530: (0, 420, 1152, 1960)}                        # กรอบที่ tour_clean.clean_level ใช้อ้างพิกัด
