const INT_MIN = -2147483648;
const INT_MAX = 2147483647;
const SHORT_MIN = -32768;
const SHORT_MAX = 32767;

/** Game V coordinates are measured upward from 16 pixels below the image top. */
export const getUVPreviewRect = ([u0, v0, u1, v1]: [
	number,
	number,
	number,
	number
]) => ({
	x: Math.min(u0, u1),
	y: 16 - Math.max(v0, v1),
	width: Math.abs(u1 - u0),
	height: Math.abs(v1 - v0)
});

export const getUVPreviewFrame = (
	width: number,
	height: number,
	rect: ReturnType<typeof getUVPreviewRect>
) => {
	const left = Math.min(0, rect.x);
	const top = Math.min(0, rect.y);
	const right = Math.max(width, rect.x + rect.width);
	const bottom = Math.max(height, rect.y + rect.height);
	const extent = Math.max(right - left, bottom - top);
	const size = extent + 2 * Math.max(1, extent * 0.08);
	return {
		x: (left + right - size) / 2,
		y: (top + bottom - size) / 2,
		size
	};
};

/** Screen coordinates have downward V; three cuboid faces also mirror U. */
export const offsetFromDrag = (
	[u, v]: [number, number],
	face: number,
	dx: number,
	dy: number,
	size: number,
	viewWidth: number
): [number, number] => {
	const clamp = (value: number) => Math.min(INT_MAX, Math.max(INT_MIN, value));
	const mirrored = face === 0 || face === 2 || face === 5;
	return [
		clamp(u + Math.round((dx / size) * viewWidth) * (mirrored ? -1 : 1)),
		clamp(v - Math.round((dy / size) * viewWidth))
	];
};

export const quadUVCornerFromDrag = (
	uvs: [number, number, number, number],
	corner: 0 | 1,
	dx: number,
	dy: number,
	size: number,
	viewWidth: number
): [number, number, number, number] => {
	const next: [number, number, number, number] = [...uvs];
	const index = corner * 2;
	const clamp = (value: number) =>
		Math.min(SHORT_MAX, Math.max(SHORT_MIN, value));
	next[index] = clamp(uvs[index]! + Math.round((dx / size) * viewWidth));
	next[index + 1] = clamp(
		uvs[index + 1]! - Math.round((dy / size) * viewWidth)
	);
	return next;
};
