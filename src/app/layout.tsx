import { Analytics } from '@vercel/analytics/next';
import { type Metadata } from 'next';

import '#theme.css';
import { Atkinson_Hyperlegible } from 'next/font/google';
import Script from 'next/script';

import AutoBlur from '#components/AutoBlur.tsx';
import Footer from '#components/layout/Footer.tsx';
import MobileNav from '#components/layout/MobileNav.tsx';
import Navigation from '#components/layout/Navigation.tsx';
import ShortcutCheatSheet from '#components/layout/ShortcutCheatSheet.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import SoundLink from '#components/styled/SoundLink.tsx';
import { env } from '#env.js';
import { MobileStateSync } from '#utils/useIsMobile.tsx';

const atkinsonHyperlegible = Atkinson_Hyperlegible({
	weight: ['400', '700'],
	display: 'swap'
});

export const metadata: Metadata = {
	title: { default: 'AllumeriaDB', template: '%s | AllumeriaDB' },
	description:
		'Browse items, blocks, fluids, creatures, effects, recipes, loot, structures, and NPCs from the Allumeria game.',
	alternates: { canonical: '/' },
	icons: [{ rel: 'icon', url: '/icon.png' }],
	metadataBase: new URL(env.BASE_URL)
};

const RootLayout = ({ children }: LayoutProps<'/'>) => (
	<html lang="en" className="overflow-hidden">
		<head>
			{process.env.NODE_ENV === 'production' ? (
				<>
					{/* Google Ads */}
					<meta
						name="google-adsense-account"
						content="ca-pub-8795217129609015"
					/>
					<Script
						id="adsense-global"
						async
						strategy="afterInteractive"
						src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8795217129609015"
						crossOrigin="anonymous"
					/>
					{/* Anti AI scrape */}
					<meta name="robots" content="noai, noimageai" />
					<meta name="googlebot" content="noai" />
				</>
			) : (
				<Script
					src="//unpkg.com/react-scan/dist/auto.global.js"
					crossOrigin="anonymous"
					strategy="beforeInteractive"
				/>
			)}
		</head>
		<body
			className={`${atkinsonHyperlegible.className} max-h-screen scrollbar-gutter-stable overflow-auto text-white`}
		>
			<div
				className="fixed inset-0 -z-10"
				style={{
					backgroundImage: 'url(/night_sky.png)',
					backgroundSize: 'cover',
					backgroundRepeat: 'no-repeat',
					backgroundPosition: 'center'
				}}
			/>
			<div className="flex min-h-screen flex-col gap-8 overflow-x-clip p-2 lg:flex-row lg:p-8">
				<ScrollArea
					containerClassName="lg:sticky! lg:h-screen lg:top-0 lg:max-w-100 lg:-m-8"
					contentClassName="flex flex-col gap-8 lg:flex-none w-full lg:min-h-full"
				>
					<header className="contents">
						<SoundLink
							href="/"
							className="focus-visible:ring-2 focus-visible:ring-aqua lg:-mb-8 lg:p-8"
						>
							<img
								src="/db_logo.png"
								alt="AllumeriaDB Logo"
								className="mx-auto w-full max-w-84"
							/>
						</SoundLink>

						<MobileNav>
							<Navigation />
						</MobileNav>

						<Navigation className="hidden px-8 lg:flex">
							<ShortcutCheatSheet />
						</Navigation>
					</header>
					<Footer className="hidden px-8 pb-8 lg:block" />
				</ScrollArea>
				<main className="flex w-full shrink grow flex-col gap-8">
					{children}
				</main>
				<AutoBlur />

				<Footer className="px-4 pb-6 lg:hidden" />
			</div>
			<MobileStateSync />
			<Analytics />
		</body>
	</html>
);

export default RootLayout;
