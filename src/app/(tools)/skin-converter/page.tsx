import { type Metadata } from 'next';
import Link from 'next/link';

import Breadcrumbs from '#components/Breadcrumbs.tsx';
import ClientPersistCollapsible from '#components/ClientPersistCollapsible.tsx';
import InstructionsSteps from '#components/InstructionsSteps.tsx';
import AlertMessage from '#components/styled/AlertMessage.tsx';

import SkinConverter from './SkinConverter';

export const metadata: Metadata = {
	title: 'Skin Converter',
	description: 'Convert Minecraft skins to the Allumeria skin format.',
	alternates: { canonical: '/skin-converter' }
};

const Page = () => (
	<>
		<Breadcrumbs
			items={[{ label: 'Home', href: '/' }, { label: 'Skin Converter' }]}
			className="mx-auto -mb-6 w-full max-w-294"
		/>
		<div className="container mx-auto flex w-full max-w-294 flex-col gap-4">
			<h1 className="my-2 text-3xl font-bold pixel-shadow md:text-4xl">
				Skin Converter
			</h1>
			<ClientPersistCollapsible
				name="skin-install-instructions"
				title={
					<div className="flex shrink flex-col gap-2">
						<p className="text-sm font-bold tracking-wider text-aqua uppercase">
							Instructions
						</p>
						<h2 className="text-2xl font-bold pixel-shadow md:text-3xl">
							How to change skins
						</h2>
					</div>
				}
				showLabel="Show instructions"
				hideLabel="Hide instructions"
			>
				<InstructionsSteps>
					{[
						{
							title: 'Open your saves location',
							content: (
								<p>
									Located in{' '}
									<code className="mt-1 inline break-all text-aqua">
										%userprofile%/documents/My Games/Allumeria
									</code>{' '}
									on Windows or alternatively go into{' '}
									<code className="mt-1 inline break-all text-aqua">
										Options {'>'} Misc {'>'} Open Saves
									</code>{' '}
									in-game.
								</p>
							)
						},
						{
							title: 'Locate your character',
							content: (
								<p>
									Cloud saved characters are in{' '}
									<code className="mt-1 inline break-all text-aqua">
										cloud/characters/{'{character_name}'}
									</code>{' '}
									and local characters are in{' '}
									<code className="mt-1 inline break-all text-aqua">
										characters/{'{character_name}'}
									</code>
									.
								</p>
							)
						},
						{
							title: 'Replace the skin',
							content: (
								<p>
									Replace the{' '}
									<code className="mt-1 inline break-all text-aqua">
										skin.png
									</code>{' '}
									file with your new skin.
								</p>
							)
						}
					]}
				</InstructionsSteps>

				<h3 className="text-xl font-bold pixel-shadow md:text-2xl">
					How to use this skin converter
				</h3>

				<InstructionsSteps>
					{[
						{
							title: 'Upload your Minecraft skin',
							content: (
								<p>
									Use the top-left slot to upload your Minecraft skin. All skin
									versions are supported.
								</p>
							)
						},
						{
							title: 'Preview and adjust',
							content: (
								<>
									<p>
										Set the slim arm option if your skin uses slim arms. You can
										also change the resolution of the exported skin.
									</p>
									<AlertMessage className="mt-2">
										Skin resolutions higher than 64x64 will not display
										correctly in multiplayer for other players.
									</AlertMessage>
								</>
							)
						},
						{
							title: 'Download your converted skin',
							content: (
								<p>
									Download the converted skin using the bottom-left slot and
									replace the{' '}
									<code className="mt-1 inline break-all text-aqua">
										skin.png
									</code>{' '}
									file in you character folder.
								</p>
							)
						}
					]}
				</InstructionsSteps>

				<p className="text-sm text-muted">
					Original implementation of the conversion algorithm belongs to the{' '}
					<Link
						href="https://github.com/DarBarri/Allumeria-Skin-Converter"
						target="_blank"
						className="text-aqua underline hocus:text-white"
					>
						DarBarri/Allumeria-Skin-Converter
					</Link>{' '}
					project written in Python.
				</p>
			</ClientPersistCollapsible>

			<SkinConverter />
		</div>
	</>
);

export default Page;
