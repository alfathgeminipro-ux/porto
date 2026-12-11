export interface SpringState {
  position: number;
  velocity: number;
}

export interface VerletNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  pinned?: boolean;
}

export interface ScheduleItem {
  jamMulai: number; // menit dari 00:00
  jamSelesai: number;
  judul: string;
}

export const TAB_HASHES = ['beranda', 'tentang', 'karya', 'sertifikat', 'keseharian'] as const;

export function hashToTabIndex(hash: string): number {
  const cleaned = hash.replace(/^#/, '').trim().toLowerCase();
  const idx = TAB_HASHES.indexOf(cleaned as (typeof TAB_HASHES)[number]);
  return idx >= 0 ? idx : 0;
}

export function pickSnapTarget(position: number, velocity: number, maxIndex: number): number {
  const clamped = Math.max(0, Math.min(maxIndex, position));
  if (Math.abs(velocity) > 0.35) {
    const base = velocity > 0 ? Math.ceil(clamped - 0.15) : Math.floor(clamped + 0.15);
    return Math.max(0, Math.min(maxIndex, base));
  }
  return Math.max(0, Math.min(maxIndex, Math.round(clamped)));
}

export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  stiffness = 280,
  damping = 26
): SpringState {
  const displacement = target - state.position;
  const accel = displacement * stiffness - state.velocity * damping;
  const velocity = state.velocity + accel * dt;
  const position = state.position + velocity * dt;
  return { position, velocity };
}

export function solveDistanceConstraint(
  a: VerletNode,
  b: VerletNode,
  restLength: number,
  stiffness = 1
): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = ((dist - restLength) / dist) * stiffness;

  if (a.pinned && b.pinned) return;
  if (a.pinned) {
    b.x -= dx * diff;
    b.y -= dy * diff;
  } else if (b.pinned) {
    a.x += dx * diff;
    a.y += dy * diff;
  } else {
    const half = diff * 0.5;
    a.x += dx * half;
    a.y += dy * half;
    b.x -= dx * half;
    b.y -= dy * half;
  }
}

export function findActiveScheduleIndex(items: ScheduleItem[], nowMinutes: number): {
  index: number;
  status: 'active' | 'next';
} {
  if (items.length === 0) return { index: -1, status: 'next' };

  for (let i = 0; i < items.length; i++) {
    if (nowMinutes >= items[i].jamMulai && nowMinutes <= items[i].jamSelesai) {
      return { index: i, status: 'active' };
    }
  }

  for (let i = 0; i < items.length; i++) {
    if (nowMinutes < items[i].jamMulai) {
      return { index: i, status: 'next' };
    }
  }

  return { index: 0, status: 'next' };
}
