import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Touch Grass privacy policy",
  description: "What Touch Grass keeps on your phone, and what it sends.",
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Touch Grass privacy policy", description: "What Touch Grass keeps on your phone, and what it sends.", url: "/privacy", images: ["/touchgrass/app-icon.png"] },
};

const EMAIL = "touch.grass.please.game@gmail.com";
const link = "underline underline-offset-4 decoration-2 hover:decoration-4";

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default function Privacy() {
  const mail = <a href={`mailto:${EMAIL}`} className={`${link} break-words`}>{EMAIL}</a>;
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 flex flex-col gap-5">
      <nav className="self-start rounded-lg bg-[#FBFAEC]/95 px-4 py-2"><a href="https://touchgrass.mitchellkimbell.com" className={link}>Touch Grass</a></nav>
      <article className="rounded-xl border-2 border-[#2F4A1E] bg-[#FBFAEC]/95 p-6 sm:p-8 flex flex-col gap-8 leading-relaxed">
        <header>
          <h1 className="text-3xl font-bold">Privacy policy</h1>
          <p className="mt-1 text-sm text-[#55653F]">Last updated December 28, 2026</p>
          <p className="mt-4">Touch Grass is a game that helps you cut down your own screen time. It’s made by Mitchell Kimbell. This page says what the game keeps on your phone and what it sends.</p>
        </header>
        <Part title="Your screen time stays on your phone">
          <p>Touch Grass uses Apple’s Screen Time tools to see when you go past the limit you set. Your minutes, limits, streak and chosen apps are stored on your phone. We don’t receive them, sell them or use them for ads.</p>
          <p>You don’t need an account, and we don’t ask for your name or email to play.</p>
        </Part>
        <Part title="What leaves your phone">
          <p><strong>Weather.</strong> The weather on your farm matches the weather near you. To look it up, the game sends a rough location, rounded to about 10 km, to <a href="https://open-meteo.com/en/terms" className={link}>Open-Meteo</a>, a weather service. If you don’t share your location, the game uses the main city in your time zone instead. We don’t receive or keep your location.</p>
          <p><strong>Farm links.</strong> If you tap “Share my farm”, we store a copy of how your farm is laid out, with your farmer’s name and your animals’ names, so the link works. Anyone with the link can see it. It doesn’t include your screen time.</p>
          <p><strong>Bug reports and ideas.</strong> If you tap Send on the “Bugs and ideas” page, we receive what you typed. A bug report also includes the game’s version and your iOS version. To stop spam, we keep a scrambled code made from your internet address for about two days.</p>
          <p><strong>Other sharing.</strong> When you share anything else, such as a picture, you choose what to send and who gets it.</p>
          <p>Like any online service, the companies that run our servers (Amazon Web Services) and the weather service can see your internet address when your phone connects to them.</p>
        </Part>
        <Part title="Ads and tracking">
          <p>Touch Grass has no ads, and it doesn’t track you across other apps or websites.</p>
        </Part>
        <Part title="Deleting your data">
          <p>Deleting the game removes your farm and screen time records from your phone. A random ID the game made for itself may stay in your phone’s secure storage. It isn’t linked to your name.</p>
          <p>Shared farms, bug reports and ideas stay on our servers until we delete them. To have yours deleted, email {mail} with the farm link or the words you sent.</p>
        </Part>
        <Part title="Children">
          <p>Touch Grass is for people managing their own phone, not for supervising someone else’s. If you think a child has sent us personal information, email us and we’ll delete it.</p>
        </Part>
        <Part title="Changes and questions">
          <p>If the game starts to collect or share anything new, we’ll update this page first. For questions, email {mail}.</p>
        </Part>
      </article>
    </main>
  );
}
