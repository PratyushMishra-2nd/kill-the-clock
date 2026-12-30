// The five functions of blood/storm.blood again, in C, so that tools/bench.ts can race them.
// Slices arrive as a pointer and a length, as Blood passes them. Build with bench/build.sh.
typedef float f32; typedef unsigned char u8; typedef unsigned int u32; typedef unsigned long long u64;
#define EXPORT(name) __attribute__((export_name(name)))
extern u8 __heap_base; static u32 top;
EXPORT("blood_alloc") void *alloc(u32 size, u32 align) {
    if (!top) top = (u32)&__heap_base; u32 at = (top + align - 1) & ~(align - 1); top = at + size;
    u32 have = __builtin_wasm_memory_size(0) * 65536; if (top > have) __builtin_wasm_memory_grow(0, (top - have + 65535) / 65536);
    return (void *)at;
}
EXPORT("ktc_swarm") u32 swarm(f32 *restrict p, u32 len, const f32 *restrict shape, u32 shapes, f32 ox, f32 oy, f32 size, f32 pull, f32 drag, f32 dt) {
    u32 n = len / 4;
    for (u32 i = 0; i < n; i++) {
        f32 *q = p + i * 4; f32 vx = (q[2] + (ox + shape[i * 2] * size - q[0]) * pull * dt) * drag, vy = (q[3] + (oy + shape[i * 2 + 1] * size - q[1]) * pull * dt) * drag;
        q[2] = vx; q[3] = vy; q[0] += vx * dt; q[1] += vy * dt;
    }
    return n;
}
EXPORT("ktc_crowd") u32 crowd(const u8 *restrict paths, u32 plen, const f32 *restrict selves, u32 slen, f32 *restrict xy, u32 xlen, f32 t) {
    u32 n = slen / 5, here = 0;
    for (u32 i = 0; i < n; i++) {
        const f32 *s = selves + i * 5; f32 age = (t - s[4]) * 10.0f;
        if (age < 0) { xy[i * 2] = xy[i * 2 + 1] = -9999.0f; continue; }
        u32 start = (u32)s[0], steps = (u32)s[1], whole = (u32)age; f32 part = age - (f32)whole;
        u32 span = (steps - 1) * 2, a = whole % span, b = (whole + 1) % span, ia = start + (a < steps ? a : span - a) * 2, ib = start + (b < steps ? b : span - b) * 2;
        f32 xa = paths[ia], ya = paths[ia + 1], x = (xa + ((f32)paths[ib] - xa) * part) * 3.125f - 400.0f, y = (ya + ((f32)paths[ib + 1] - ya) * part) * 3.125f - 400.0f;
        xy[i * 2] = 400.0f + (x * s[2] - y * s[3]); xy[i * 2 + 1] = 400.0f + (x * s[3] + y * s[2]); here++;
    }
    return here;
}
EXPORT("ktc_strike") u32 strike(const f32 *restrict xy, u32 xlen, u8 *restrict standing, u32 n, const f32 *restrict bullets, u32 blen) {
    u32 m = blen / 3, fell = 0;
    for (u32 i = 0; i < n; i++) {
        if (!standing[i]) continue;
        for (u32 j = 0; j < m; j++) { f32 dx = xy[i * 2] - bullets[j * 3], dy = xy[i * 2 + 1] - bullets[j * 3 + 1], r = bullets[j * 3 + 2]; if (dx * dx + dy * dy < r * r) { standing[i] = 0; fell++; break; } }
    }
    return fell;
}
static u32 square(f32 x, f32 z) {
    f32 a = (x + 416.0f) / 16.0f, b = (z + 416.0f) / 16.0f; u32 c = a < 1.0f ? 1 : a > 52.0f ? 52 : (u32)a, r = b < 1.0f ? 1 : b > 52.0f ? 52 : (u32)b; return r * 54 + c;
}
EXPORT("ktc_pile") u32 pile(f32 *restrict p, u32 len, f32 *restrict heap, u32 squares, f32 *restrict rank, u32 ranks, f32 px, f32 pz, f32 plough, f32 dt) {
    u32 n = len / 6, still = 0;
    for (u32 i = 0; i < squares; i++) heap[i] = 0;
    for (u32 i = 0; i < n; i++) { u32 c = square(p[i * 6], p[i * 6 + 2]); rank[i] = heap[c]; heap[c] += 1.0f; }
    for (u32 i = 0; i < n; i++) {
        f32 *q = p + i * 6, x = q[0], y = q[1], z = q[2], vx = q[3], vy = q[4] - 1100.0f * dt, vz = q[5];
        int inside = x > -404.0f && x < 404.0f && z > -404.0f && z < 404.0f; f32 high = rank[i] > 40.0f ? 40.0f : rank[i], ground = inside ? 5.0f + high * 1.6f : -9000.0f;
        if (y + vy * dt <= ground) {
            vy = vy < -160.0f ? -vy * 0.36f : 0.0f; y = ground; vx *= 0.86f; vz *= 0.86f;
            u32 c = square(x, z); f32 own = rank[i] - 5.0f;
            if (own > heap[c - 1]) vx -= 26.0f; if (own > heap[c + 1]) vx += 26.0f; if (own > heap[c - 54]) vz -= 26.0f; if (own > heap[c + 54]) vz += 26.0f; if (vy == 0.0f) still++;
        }
        f32 dx = x - px, dz = z - pz; if (dx * dx + dz * dz < plough * plough && y < 70.0f) { vx += dx * 7.0f; vz += dz * 7.0f; if (vy < 90.0f) vy += 110.0f; }
        q[0] = x + vx * dt; q[1] = y + vy * dt; q[2] = z + vz * dt; q[3] = vx; q[4] = vy; q[5] = vz;
    }
    return still;
}
EXPORT("ktc_hole") u32 hole(f32 *restrict p, u32 len, f32 hx, f32 hy, f32 pull, f32 spin, f32 drag, f32 eat, f32 dt) {
    u32 n = len / 4, gone = 0;
    for (u32 i = 0; i < n; i++) {
        f32 *q = p + i * 4; if (q[0] < -9000.0f) { gone++; continue; }
        f32 dx = hx - q[0], dy = hy - q[1], d2 = dx * dx + dy * dy; if (d2 < eat * eat) { q[0] = -9999.0f; gone++; continue; }
        f32 f = pull / (d2 + 2500.0f) * dt, vx = (q[2] + (dx - dy * spin) * f) * drag, vy = (q[3] + (dy + dx * spin) * f) * drag;
        q[2] = vx; q[3] = vy; q[0] += vx * dt; q[1] += vy * dt;
    }
    return gone;
}
