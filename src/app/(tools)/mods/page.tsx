import { type Metadata } from 'next';
import Link from 'next/link';

import ModImageSlideshow from '#app/mods/ModImageSlideshow.tsx';
import Breadcrumbs from '#components/Breadcrumbs.tsx';
import ClientPersistCollapsible from '#components/ClientPersistCollapsible.tsx';
import InstructionsStep from '#components/InstructionsSteps.tsx';
import InstructionsSteps from '#components/InstructionsSteps.tsx';
import RelativeTime from '#components/RelativeTime.tsx';
import SoundLink from '#components/styled/SoundLink.tsx';
import { getAllMods } from '#server/mods.ts';
import {
	DefaultModsFolder,
	IgnitronLoaderDownload,
	formatFileSize
} from '#utils/mods.ts';
import { getEntrySocialMetadata } from '#utils/seo.ts';

const description =
	'Install the Ignitron mod loader for Allumeria and browse quality of life and content mods with download links, changelogs and documentation.';

export const metadata: Metadata = {
	title: 'Allumeria Mods',
	description,
	...getEntrySocialMetadata('Allumeria Mods', description, '/mods'),
	alternates: { canonical: '/mods' }
};

const Page = async () => {
	const mods = await getAllMods();

	return (
		<>
			<Breadcrumbs
				items={[{ label: 'Home', href: '/' }, { label: 'Mods' }]}
				className="mx-auto -mb-6 w-full max-w-294"
			/>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-4">
				<h1 className="my-2 text-3xl font-bold pixel-shadow md:text-4xl">
					Allumeria Mods
				</h1>
				<ClientPersistCollapsible
					name="mod-install-instructions"
					title={
						<div className="flex shrink flex-col gap-2">
							<p className="text-sm font-bold tracking-wider text-aqua uppercase">
								First time setup
							</p>
							<h2 className="text-2xl font-bold pixel-shadow md:text-3xl">
								How to install mods
							</h2>
						</div>
					}
					showLabel="Show instructions"
					hideLabel="Hide instructions"
				>
					<p className="text-muted">
						To install mods, you first need to set up the Ignitron loader.
						Follow the steps below to get started.
					</p>

					<InstructionsSteps>
						{[
							{
								title: 'Find your game folder',
								content: (
									<>
										<p>
											Open the Allumeria installation directory. On a default
											Steam install, it&apos;s:
										</p>
										<code className="mt-1 block break-all text-aqua">
											{DefaultModsFolder}
										</code>
									</>
								)
							},
							{
								title: 'Prepare the mods folder',
								content: (
									<p>
										Inside the game folder, create a folder named{' '}
										<code className="text-aqua">mods</code> if one doesn&apos;t
										already exist. This is where the loader and your mods go.
									</p>
								)
							},
							{
								title: 'Install the Ignitron loader',
								content: (
									<p>
										Download the loader below, then extract the contents of the
										zip directly into <code className="text-aqua">mods</code>.
										You should see
										<code className="text-aqua">Loader.dll</code> and other
										files in the folder.
									</p>
								)
							},
							{
								title: 'Add mods and launch the game',
								content: (
									<p>
										Download the mods you want from the list below or from other
										sources and place each mod&apos;s zip file in{' '}
										<code className="text-aqua">mods</code> without extracting
										it. Launch Allumeria to load them.
									</p>
								)
							}
						]}
					</InstructionsSteps>

					<div className="flex flex-col items-center gap-2 pt-5 text-center">
						<SoundLink
							href={IgnitronLoaderDownload}
							aria-label="Download the Ignitron mod loader"
							className="flex w-full max-w-xl flex-col items-center justify-center gap-1 ns-btn-positive px-3 py-2 text-center text-lg pixel-shadow active:ns-btn-pressed sm:flex-row sm:gap-3 sm:px-6 sm:py-4 sm:text-left hocus:ns-btn-hover"
						>
							<img
								src="/assets/icons/icon_down.webp"
								alt=""
								className="size-5.5 sm:size-11"
							/>
							<span className="flex shrink flex-col">
								<span className="text-lg font-bold">
									Download Ignitron Loader
								</span>
								<span className="text-sm font-normal">
									Required to install and run mods
								</span>
							</span>
						</SoundLink>
					</div>
				</ClientPersistCollapsible>

				<section className="flex flex-col gap-4">
					<h2 className="my-2 text-center text-3xl font-bold pixel-shadow">
						Mods
					</h2>
					<ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(420px,1fr))]">
						{mods.map(mod => (
							<li
								key={mod.slug}
								className="relative flex flex-col gap-3 ns-card p-3 has-[>div>a:first-child:active]:ns-card-pressed has-[>div>a:first-child:focus-visible:not(:active)]:ns-card-hover has-[>div>a:first-child:hover:not(:active)]:ns-card-hover"
							>
								<ModImageSlideshow
									images={mod.images}
									name={mod.metadata.display_name}
									className="z-10"
								/>
								<div className="flex gap-3">
									<Link
										href={`/mods/${mod.slug}`}
										aria-label={`${mod.metadata.display_name} details`}
										className="flex flex-1 gap-3 outline-none after:absolute after:inset-0"
									>
										<img
											src={mod.avatarUrl}
											alt=""
											className="size-20 object-cover"
										/>
										<div className="flex shrink flex-col">
											<h3 className="text-2xl font-bold pixel-shadow">
												{mod.metadata.display_name}
											</h3>
											<span className="text-xl text-aqua">
												v{mod.metadata.version}
												{mod.releasedAt && (
													<>
														{' '}
														<RelativeTime
															date={mod.releasedAt}
															className="text-base text-muted"
														/>
													</>
												)}
											</span>
											<p className="line-clamp-2 text-muted">
												{mod.metadata.description}
											</p>
										</div>
									</Link>
									<div className="relative z-10 flex flex-col gap-1 self-start">
										{mod.assets[0] && (
											<SoundLink
												href={mod.assets[0].url}
												aria-label={`Download ${mod.assets[0].name} (${formatFileSize(mod.assets[0].size)})`}
												title={`Download ${mod.assets[0].name} (${formatFileSize(mod.assets[0].size)})`}
												className="ns-btn-positive active:ns-btn-pressed hocus:ns-btn-hover"
											>
												<img
													src="/assets/icons/icon_down.webp"
													alt=""
													className="size-5.5"
												/>
											</SoundLink>
										)}
										<SoundLink
											href={mod.url}
											target="_blank"
											rel="noopener noreferrer"
											title="Source code on Codeberg"
											aria-label={`${mod.metadata.display_name} source code on Codeberg`}
											className="ns-btn active:ns-btn-pressed hocus:ns-btn-hover"
										>
											<img
												src="/assets/icons/icon_cloud.webp"
												alt=""
												className="size-5.5"
											/>
										</SoundLink>
									</div>
								</div>
							</li>
						))}
					</ul>
				</section>
			</div>
		</>
	);
};

export default Page;
