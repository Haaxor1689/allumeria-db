import * as THREE from 'three';
import z from 'zod';

import blockModelsData from '#data/block_models.json';

const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof Vec3Schema>;

const ByteSchema = z.int().min(0).max(255);
const ShortSchema = z.int().min(-32768).max(32767);
const IntSchema = z.int32();
const FlagSchema = IntSchema.min(0);
const TextureIndexSchema = ByteSchema.max(254);
const RowSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const PixelVec3Schema = z.tuple([ByteSchema, ByteSchema, ByteSchema]);
const six = <T extends z.ZodType>(schema: T) =>
	z.tuple([schema, schema, schema, schema, schema, schema]);

const QuadSchema = z.strictObject({
	vertices: z.tuple([Vec3Schema, Vec3Schema, Vec3Schema, Vec3Schema]),
	uvs: z.tuple([ShortSchema, ShortSchema, ShortSchema, ShortSchema]).optional(),
	flag: FlagSchema.optional(),
	textureIndex: TextureIndexSchema.optional(),
	normal: ByteSchema.optional(),
	useAO: z.boolean().optional(),
	ignorePaint: z.boolean().optional(),
	hidden: z.boolean().optional() // Editor field
});
export type BlockModelQuad = z.infer<typeof QuadSchema>;

const CuboidSchema = z.strictObject({
	from: PixelVec3Schema,
	to: PixelVec3Schema,
	textureIndices: six(TextureIndexSchema).optional(),
	uvOffsets: six(z.tuple([IntSchema, IntSchema])).optional(),
	transform: z.tuple([RowSchema, RowSchema, RowSchema, RowSchema]).optional(),
	inverted: z.boolean().optional(),
	flag: FlagSchema.optional(),
	useAO: z.boolean().optional(),
	ignorePaint: z.boolean().optional(),
	noNormals: z.boolean().optional(),
	hidden: z.boolean().optional() // Editor field
});
export type BlockModelCuboid = z.infer<typeof CuboidSchema>;

export const ColliderTypes = [
	'None',
	'Solid',
	'NoPhysics',
	'Liquid',
	'Climbable',
	'ClimbableOffset',
	'Trigger',
	'Jelly',
	'Platform'
] as const;

const ColliderSchema = z.strictObject({
	from: Vec3Schema,
	to: Vec3Schema,
	type: z.enum(ColliderTypes),
	hidden: z.boolean().optional() // Editor field
});
export type BlockModelCollider = z.infer<typeof ColliderSchema>;

const TextureSchema = z.strictObject({
	name: z.string(),
	url: z.string().url()
});
export type BlockModelTexture = z.infer<typeof TextureSchema>;

export const BlockModelSchema = z.strictObject({
	id: z.string(),
	cuboids: z.array(CuboidSchema).optional(),
	quads: z.array(QuadSchema).optional(),
	colliders: z.array(ColliderSchema).optional(),
	textures: z.array(TextureSchema).optional(), // Editor field
	preview: z.string().optional() // Editor field, base64 data URL of the library thumbnail
});
export type BlockModel = z.infer<typeof BlockModelSchema>;
export type BlockModelData = Omit<BlockModel, 'id'> & { id?: string };

export type QuadMesh = {
	vertices: [Vec3, Vec3, Vec3, Vec3];
	texture: string | number;
	uvs?: [number, number, number, number];
	flag: number;
	// Hand-built quads render both faces; cuboid faces are culled by winding.
	doubleSided?: boolean;
	uvOrigin?: 'texture';
};

export type ModelQuad = BlockModelQuad &
	Pick<QuadMesh, 'doubleSided' | 'uvOrigin'>;

export const blockModels = z
	.array(BlockModelSchema)
	.parse(blockModelsData)
	.toSorted((a, b) => a.id.localeCompare(b.id));

export const blockModelsExt = blockModels.filter(
	model => !!model.quads?.length || !!model.cuboids?.length
);

export const getTextureIndices = (model: BlockModelData) => {
	const indices = new Set(getModelQuads(model).map(m => m.textureIndex ?? 0));
	if (indices.size === 0) indices.add(0);
	return [...indices].toSorted((a, b) => a - b);
};

// Read from the shapes directly: every quad of a cuboid shares its flag.
export const getModelFlags = (model?: Pick<BlockModel, 'cuboids' | 'quads'>) =>
	[
		...new Set(
			[...(model?.cuboids ?? []), ...(model?.quads ?? [])].map(
				shape => shape.flag ?? 0
			)
		)
	].toSorted((a, b) => a - b);

export const getModelVariants = (
	model: BlockModelData,
	getTexture: (textureIndex: number) => string | number = index => index
) => {
	const quads = getModelQuads(model);
	return getModelFlags(model).map(flag =>
		quads
			.filter(m => (m.flag ?? 0) === flag)
			.map((m): QuadMesh => ({
				vertices: m.vertices,
				uvs: m.uvs,
				texture: getTexture(m.textureIndex ?? 0),
				flag,
				doubleSided: m.doubleSided,
				uvOrigin: m.uvOrigin
			}))
	);
};

const vec3 = (values: number[]): Vec3 => {
	const [x, y, z] = values;
	if (
		values.length !== 3 ||
		x === undefined ||
		y === undefined ||
		z === undefined
	)
		throw new Error('Expected three block model coordinates');
	return [x, y, z];
};

const quadVertices = (vertices: number[][]): BlockModelQuad['vertices'] => {
	const [a, b, c, d] = vertices;
	if (vertices.length !== 4 || !a || !b || !c || !d)
		throw new Error('Expected four block model vertices');
	return [vec3(a), vec3(b), vec3(c), vec3(d)];
};

// Exported matrices use OpenTK row vectors; fromArray interprets their rows
// as columns, giving Three.js the equivalent column-vector transform.
export const getCuboidMatrix = ({ transform }: BlockModelCuboid) =>
	transform ? new THREE.Matrix4().fromArray(transform.flat()) : undefined;

const MatrixPrecision = 1e7;
const IdentityElements = new THREE.Matrix4().elements;

/** Inverse of getCuboidMatrix; an identity matrix needs no transform. */
export const toCuboidTransform = (
	matrix: THREE.Matrix4
): BlockModelCuboid['transform'] => {
	// Matches the precision of exported floats; adding zero clears negative zero.
	const e = matrix.elements.map(
		value => Math.round(value * MatrixPrecision) / MatrixPrecision + 0
	);
	if (e.every((value, i) => value === IdentityElements[i])) return undefined;
	const row = (i: number): z.infer<typeof RowSchema> => [
		e[i]!,
		e[i + 1]!,
		e[i + 2]!,
		e[i + 3]!
	];
	return [row(0), row(4), row(8), row(12)];
};

const createCuboidQuads = (cuboid: BlockModelCuboid): BlockModelQuad[] => {
	const [x, y, z] = vec3(cuboid.from);
	const [X, Y, Z] = vec3(cuboid.to);
	const faces: BlockModelQuad['vertices'][] = [
		[
			[X, Y, z],
			[X, Y, Z],
			[x, Y, Z],
			[x, Y, z]
		],
		[
			[x, y, z],
			[x, y, Z],
			[X, y, Z],
			[X, y, z]
		],
		[
			[X, y, Z],
			[X, Y, Z],
			[X, Y, z],
			[X, y, z]
		],
		[
			[x, y, z],
			[x, Y, z],
			[x, Y, Z],
			[x, y, Z]
		],
		[
			[x, y, Z],
			[x, Y, Z],
			[X, Y, Z],
			[X, y, Z]
		],
		[
			[X, y, z],
			[X, Y, z],
			[x, Y, z],
			[x, y, z]
		]
	];
	const matrix = getCuboidMatrix(cuboid);

	return faces.map((face, index) => {
		const [u, v] = cuboid.uvOffsets?.[index] ?? [0, 0];
		if (u === undefined || v === undefined)
			throw new Error('Expected two block model UV offsets');
		const horizontal = index < 2;
		const alongZ = index === 2 || index === 3;
		const mirrored = index === 0 || index === 2 || index === 5;
		const min = alongZ ? z : x;
		const max = alongZ ? Z : X;
		// The game stores each starting coordinate in a signed 16-bit FaceUV.
		const u0 = ((mirrored ? 16 - (max + u) : min + u) << 16) >> 16;
		const v0 = (((horizontal ? z : y) + v) << 16) >> 16;
		const u1 = u0 + max - min;
		const v1 = v0 + (horizontal ? Z - z : Y - y);
		const ordered = cuboid.inverted ? face.toReversed() : face;
		const vertices = ordered.map(([px, py, pz]): Vec3 => {
			const vertex = new THREE.Vector3(px / 16, py / 16, pz / 16);
			if (matrix) vertex.applyMatrix4(matrix);
			return [vertex.x, vertex.y, vertex.z];
		});
		return {
			vertices: quadVertices(vertices),
			uvs: [u0, v0, u1, v1],
			textureIndex: cuboid.textureIndices?.[index] ?? 0,
			flag: cuboid.flag ?? 0
		};
	});
};

export const getModelQuads = (
	model?: Pick<BlockModel, 'cuboids' | 'quads'>
): ModelQuad[] =>
	[
		...(model?.cuboids ?? []).flatMap(createCuboidQuads),
		...(model?.quads ?? []).map((quad): ModelQuad => ({
			vertices: quadVertices(
				quad.vertices.map(vertex => vec3(vertex).map(value => value / 16))
			),
			uvs: quad.uvs,
			textureIndex: quad.textureIndex,
			flag: quad.flag,
			doubleSided: true,
			uvOrigin: 'texture'
		}))
	].toSorted((a, b) => (a.flag ?? 0) - (b.flag ?? 0));

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0]
];

const Epsilon = 1e-6;

// Game normal ids: 0 +Y, 1 -Y, 2 +X, 3 -X, 4 +Z, 5 -Z
const AxisNormals = [
	{ axis: 1, sign: 1, normal: 0 },
	{ axis: 1, sign: -1, normal: 1 },
	{ axis: 0, sign: 1, normal: 2 },
	{ axis: 0, sign: -1, normal: 3 },
	{ axis: 2, sign: 1, normal: 4 },
	{ axis: 2, sign: -1, normal: 5 }
] as const;

/**
 * Derives lighting properties the same way AddCuboid does for axis aligned
 * faces. Other quads match AddQuad which disables AO.
 */
export const getQuadLighting = ({
	vertices: v
}: Pick<QuadMesh, 'vertices'>) => {
	const [x, y, z] = cross(sub(v[2], v[0]), sub(v[1], v[0]));
	const length = Math.hypot(x, y, z);
	const n = [x / length, y / length, z / length];
	const match =
		length > Epsilon
			? AxisNormals.find(({ axis, sign }) => n[axis]! * sign > 1 - Epsilon)
			: undefined;
	if (!match) return { normal: 0, useAO: false, flush: false };

	const boundary = match.sign > 0 ? 1 : 0;
	const flush = v.every(p => Math.abs(p[match.axis] - boundary) < Epsilon);
	return { normal: match.normal, useAO: true, flush };
};

const formatFloat = (value: number) =>
	`${value
		.toFixed(7)
		.replace(/\.?0+$/, '')
		.replace(/^-0$/, '0')}f`;

export const exportModel = (model: BlockModelData) => {
	const indent = '\t';

	const cuboids = (model.cuboids ?? []).map(cuboid => {
		const args: (string | number)[] = [...cuboid.from, ...cuboid.to];
		if (cuboid.useAO === false) args.push('useAO: false');
		if (cuboid.flag) args.push(`flag: ${cuboid.flag}`);
		if (cuboid.ignorePaint) args.push('ignorePaint: true');
		if (cuboid.noNormals) args.push('noNormals: true');
		if (cuboid.textureIndices?.some(index => index !== 0))
			args.push(`textureIndices: [${cuboid.textureIndices.join(', ')}]`);
		if (cuboid.uvOffsets?.some(offset => offset.some(value => value !== 0)))
			args.push(
				`uvOffsets: [${cuboid.uvOffsets
					.map(uv => `new(${uv.join(', ')})`)
					.join(', ')}]`
			);
		const extra: string[] = [];
		if (cuboid.transform?.flat().some(value => value !== 0))
			extra.push(
				`matrix: new(${cuboid.transform.flat().map(formatFloat).join(', ')})`
			);
		const method = cuboid.inverted ? 'AddInvertedCuboid' : 'AddCuboid';
		return `\n${indent}.${method}(new(${args.join(', ')})${extra.length ? `, ${extra.join(', ')}` : ''})`;
	});

	const quads = (model.quads ?? []).map(mesh => {
		const [u0, v0, u1, v1] = mesh.uvs ?? [0, 0, 16, 16];
		const vertices = mesh.vertices
			.map(p => `new(${p.map(value => formatFloat(value / 16)).join(', ')})`)
			.join(', ');
		const args = [
			// FaceUV's constructor is top-down; flip V to match Recalc without a helper.
			`new FaceUV(${u0}, ${16 - v1}, ${u1 - u0}, ${v1 - v0})`,
			mesh.normal ?? 0,
			...(mesh.flag ? [`flag: ${mesh.flag}`] : []),
			...(mesh.textureIndex !== undefined
				? [`textureIndex: ${mesh.textureIndex}`]
				: []),
			...(mesh.ignorePaint ? ['ignorePaint: true'] : [])
		].join(', ');
		return `\n${indent}.AddQuad(new([${vertices}], ${args}))`;
	});

	const colliders = (model.colliders ?? []).map(collider => {
		const args = [
			...collider.from,
			...collider.to.map((value, i) => value - collider.from[i]!)
		].map(formatFloat);
		const type =
			collider.type === 'Solid'
				? ''
				: `, type: Collider.ColliderType.${collider.type}`;
		return `\n${indent}.AddCollider(${args.join(', ')}${type})`;
	});

	return `new BlockModelQuads()${[...cuboids, ...quads, ...colliders].join('')};\n`;
};
