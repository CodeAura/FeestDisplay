r"""Calculates the flames of the fireplace (web/haard.js): hot gas that rises, swirls and cools, on the graphics card.

    python tools/vuur.py out.raw [seconds] [seed]     needs torch and numpy; ffmpeg makes the video of it

The video of 5.19.1: python tools/vuur.py out.raw 9 7, then
    ffmpeg -f rawvideo -pix_fmt gray -s 640x480 -r 30 -i out.raw -c:v libx264 -profile:v main -pix_fmt yuv420p \
      -preset veryslow -crf 31 -g 60 -movflags +faststart -an flames.mp4
and that as base64 in web/flames.js.

Writes the heat of every frame, 640 x 480, one byte per point: haard.js gives it its colour. The end runs over into the
beginning, so it can go round. Only needed again to change the fire itself; the video is in web/flames.js.
"""
import math
import sys

import numpy as np
import torch
import torch.nn.functional as F

W, H, SHOW, FPS, SUB, FADE = 640, 480, 480, 30, 5, 24
TALL = 1.75        # the picture is stretched upwards by this: real flames are drawn out by the draught
ROWS = int(SHOW / TALL)   # so this much of the calculation is seen; above it the smoke can leave
dev = "mps" if torch.backends.mps.is_available() else "cpu"
DT = 1.0 / FPS / SUB
yy, xx = torch.meshgrid(torch.arange(H, device=dev, dtype=torch.float32), torch.arange(W, device=dev, dtype=torch.float32), indexing="ij")   # y upwards, in cells
X, Y = (xx + .5) / W - .5, (yy + .5) / W     # in widths of the picture
kx, ky = torch.fft.rfftfreq(W, device=dev) * 2 * math.pi, torch.fft.fftfreq(2 * H, device=dev) * 2 * math.pi
K2 = (torch.sin(kx) ** 2)[None, :] + (torch.sin(ky) ** 2)[:, None]
K2[K2 < 1e-6] = 1e9


def sample(f, x, y):
    x, y = x.clamp(0, W - 1), y.clamp(0, H - 1)
    g = torch.stack(((x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1), -1)[None]
    return F.grid_sample(f[None], g, mode="bilinear", padding_mode="zeros", align_corners=False)[0]


def advect(f, u, v, sharp=True):
    """Along the stream; sharp: corrected for the blur of doing so (MacCormack), kept between its neighbours."""
    x, y = xx - u * DT, yy - v * DT
    a = sample(f, x, y)
    if not sharp:
        return a
    b = sample(a, xx + u * DT, yy + v * DT)
    out = a + .5 * (f - b)
    hi = F.max_pool2d(a[None], 3, 1, 1)[0]
    lo = -F.max_pool2d(-a[None], 3, 1, 1)[0]
    return torch.minimum(torch.maximum(out, lo), hi)


def project(u, v, grow):
    """Gas doesn't pile up, but grows where it burns (grow): takes the rest of the divergence out. Mirrored under the floor, so nothing goes through it."""
    u, v = torch.cat((u, torch.flip(u, (0,))), 0), torch.cat((v, -torch.flip(v, (0,))), 0)
    div = (torch.roll(u, -1, 1) - torch.roll(u, 1, 1) + torch.roll(v, -1, 0) - torch.roll(v, 1, 0)) * .5 - torch.cat((grow, torch.flip(grow, (0,))), 0)
    p = torch.fft.irfft2(-torch.fft.rfft2(div) / K2, s=(2 * H, W))
    u = u - (torch.roll(p, -1, 1) - torch.roll(p, 1, 1)) * .5
    v = v - (torch.roll(p, -1, 0) - torch.roll(p, 1, 0)) * .5
    return u[:H], v[:H]


class Noise:
    """Smooth noise along the logs that changes in time: where gas comes out of the wood."""
    def __init__(self, rng, n, rate):
        self.a, self.n, self.rate = torch.tensor(rng.random((4096, n + 3)), dtype=torch.float32, device=dev), n, rate

    def at(self, t):
        q = t * self.rate
        i, f = int(q) % 4000, q % 1
        f = f * f * (3 - 2 * f)
        row = self.a[i] * (1 - f) + self.a[i + 1] * f
        s = (X[0] + .5) * self.n
        j = s.long()
        g = s - j
        g = g * g * (3 - 2 * g)
        return row[j] * (1 - g) + row[j + 1] * g


def eddies(rng, size):
    """A pattern of swirls (sideways and up) that repeats on every side: the turbulence of the third direction, which a flat
    calculation doesn't have."""
    f = np.fft.fft2(rng.standard_normal((H, W)))
    a, b = np.fft.fftfreq(H)[:, None], np.fft.fftfreq(W)[None]
    k = np.hypot(a, b) * size
    p = np.fft.ifft2(f * np.exp(-((k - 1) / .55) ** 2)).real
    gy, gx = np.gradient(p)
    n = np.hypot(gx, gy).std() + np.hypot(gx, gy).mean()
    return torch.tensor(np.stack((gy, -gx)) / n, dtype=torch.float32, device=dev)


def burn(seconds, seed, mid_x, wide, power, cool, base, draught):
    rng = np.random.default_rng(seed)
    big, mid, small = Noise(rng, 5, .9), Noise(rng, 14, 2.2), Noise(rng, 44, 6)
    gust = Noise(rng, 3, .8)
    swirls = [(eddies(rng, 150), .32, .75), (eddies(rng, 62), .5, .9), (eddies(rng, 27), .62, .7)]   # pattern, how fast it rises, how strong
    column = torch.exp(-(((X - mid_x) / (wide * 1.25)) ** 4))
    air = draught * W * column * torch.exp(-((Y / .03) ** 2)) / (.03 * W * .886)   # it also comes up between the logs, not only from the sides
    u = torch.zeros(H, W, device=dev)
    v = u.clone()
    T = u.clone()
    n = int(seconds * FPS)
    warm = int(2.0 * FPS)
    for frame in range(-warm, n):
        for s in range(SUB):
            t = 5 + (frame + warm + s / SUB) / FPS
            shape = torch.clamp(1 - ((X[0] - mid_x) / wide).abs() ** 2.6, 0, 1)
            gas = torch.clamp(1.9 * big.at(t) + 1.3 * mid.at(t) + .6 * small.at(t) - 1.3, 0, 1.15) * shape
            floor = base + .012 * (mid.at(3) - .5)
            src = gas[None, :] * torch.exp(-(((Y - floor) / .014) ** 2))
            T = torch.maximum(T, src)
            v = v + DT * power * W * T                                   # hot gas goes up
            v = v + DT * 2.5 * torch.clamp(draught * W * column - v, min=0)   # and the chimney draws
            u = u + DT * W * .9 * (gust.at(t) - .5)[None, :] * (T > .05)
            hot = torch.clamp(T * 3, 0, 1) * torch.clamp(Y / .1, .15, 1)
            for pat, speed, much in swirls:
                push = torch.roll(pat, int(t * speed * W) % H, 1) * hot * DT * W * 7.5 * much
                u, v = u + push[0], v + .7 * push[1]
            w = (torch.roll(v, -1, 1) - torch.roll(v, 1, 1) - torch.roll(u, -1, 0) + torch.roll(u, 1, 0)) * .5
            aw = w.abs()                                                 # the small swirls a grid loses are given back
            gx, gy = (torch.roll(aw, -1, 1) - torch.roll(aw, 1, 1)) * .5, (torch.roll(aw, -1, 0) - torch.roll(aw, 1, 0)) * .5
            m = torch.sqrt(gx * gx + gy * gy) + 1e-3
            u, v = u + DT * 3 * gy / m * w, v - DT * 3 * gx / m * w
            u, v = project(u, v, 2.5 * src + .8 * T + air)
            uv = advect(torch.stack((u, v)), u, v, False)
            u, v = uv[0] * (1 - .8 * DT), uv[1] * (1 - .5 * DT)
            edge = torch.clamp((.5 - X.abs()) / .06, 0, 1) * torch.clamp((H / W - Y) / .2, 0, 1)
            u, v = u * (.9 + .1 * edge), v * (.9 + .1 * edge)
            T = advect(T[None], u, v)[0]
            T = torch.clamp(T - DT * cool * (.5 + .5 * T * T), 0, 1.3)
        if frame >= 0:
            yield F.interpolate(T[None, None, :ROWS], size=(SHOW, W), mode="bicubic", align_corners=False)[0, 0]


def light(T):
    """How much it glows: thin at the cool edge, quickly bright inside."""
    q = torch.clamp((T - .09) / .9, 0, 1)
    return q ** 1.35


def main():
    out, seconds, seed = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 8, int(sys.argv[3]) if len(sys.argv) > 3 else 1
    n = int(seconds * FPS)
    # middle, wide, power, cool, base, draught, how much it hides what is behind it: from the back to the front
    kinds = [(-.12, .19, 2.6, 2.3, .055, .42, .7), (.13, .19, 2.6, 2.1, .055, .45, .7), (.0, .16, 2.9, 1.9, .045, .48, .65),
             (-.21, .16, 2.4, 3.3, .035, .36, .75), (.22, .16, 2.4, 3.5, .035, .36, .75), (.02, .3, 2.1, 4.6, .025, .3, .8)]
    layers = zip(*[burn(seconds + FADE / FPS, seed + 100 * k, *kind[:6]) for k, kind in enumerate(kinds)])
    frames = np.empty((n + FADE, SHOW, W), np.float32)
    for i, sheets in enumerate(layers):
        if i >= n + FADE:
            break
        dark = 1.0
        for T, kind in zip(sheets, kinds):
            dark = dark * (1 - kind[6] * light(T))
        frames[i] = (1 - dark).cpu().numpy()
    for i in range(FADE):
        k = (i + .5) / FADE
        frames[i] = frames[i] * k + frames[n + i] * (1 - k)
    (np.clip(frames[:n, ::-1], 0, 1) * 255).astype(np.uint8).tofile(out)
    print(n, "frames, mean", frames.mean())


if __name__ == "__main__":
    main()
