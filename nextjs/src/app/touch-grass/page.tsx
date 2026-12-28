/* eslint-disable @next/next/no-img-element */

// Paste a link between the quotes when it exists. An empty store shows "Coming soon"; an empty trailer hides its section.
const APP_STORE = "";
const GOOGLE_PLAY = "";
const TRAILER = ""; // a video file, for example /touchgrass/trailer.mp4

const EMAIL = "touch.grass.please.game@gmail.com";
const link = "underline underline-offset-4 decoration-2 hover:decoration-4";

function Store({ name, href }: { name: string; href: string }) {
  const box = "rounded-xl border-2 border-[#2F4A1E] px-5 py-3 min-w-40 text-center";
  if (!href) {
    return (
      <div className={`${box} bg-[#FBFAEC]`}>
        <span className="block font-semibold">{name}</span>
        <span className="block text-sm text-[#55653F]">Coming soon</span>
      </div>
    );
  }
  return <a href={href} className={`${box} bg-[#2F4A1E] text-white font-semibold flex items-center justify-center hover:bg-[#24381A]`}>{name}</a>;
}

const SHOTS = [
  { word: "Farm.", src: "/touchgrass/shot-farm.jpg", alt: "A white cat outside a paddock of horses" },
  { word: "Fish.", src: "/touchgrass/shot-fish.jpg", alt: "The cat fishing at a pond around a willow tree" },
  { word: "Sail.", src: "/touchgrass/shot-sail.jpg", alt: "A tall ship chasing a pirate ship at sea" },
  { word: "Explore.", src: "/touchgrass/shot-explore.jpg", alt: "The cat at the top of a beanstalk, in the clouds" },
];

export default function TouchGrass() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 flex flex-col items-center gap-8">
      <h1><img src="/touchgrass/logo.png" alt="Touch Grass" width={340} height={213} /></h1>

      <section className="w-full max-w-xl rounded-xl border-2 border-[#2F4A1E] bg-[#FBFAEC] p-6 flex flex-col items-center gap-5 text-center">
        <img src="/touchgrass/app-icon.png" alt="" width={112} height={112} className="rounded-[25px] border-2 border-[#2F4A1E]" />
        <p className="text-3xl font-bold leading-tight">Less screen time.<br />More farm.</p>
        <p className="leading-relaxed text-pretty">Pick the apps that eat your day and set a daily limit. Stay under it, and your farm grows.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Store name="App Store" href={APP_STORE} />
          <Store name="Google Play" href={GOOGLE_PLAY} />
        </div>
      </section>

      {TRAILER && (
        <video src={TRAILER} autoPlay muted loop playsInline controls aria-label="Touch Grass trailer" className="w-full rounded-xl border-2 border-[#2F4A1E] bg-black" />
      )}

      <ul className="grid w-full grid-cols-2 md:grid-cols-4 gap-4">
        {SHOTS.map((s) => (
          <li key={s.word} className="overflow-hidden rounded-xl border-2 border-[#2F4A1E] bg-[#FBFAEC]">
            <img src={s.src} alt={s.alt} width={640} height={984} className="block w-full h-auto" />
            <p className="border-t-2 border-[#2F4A1E] py-2 text-center text-lg font-bold">{s.word}</p>
          </li>
        ))}
      </ul>

      <footer className="rounded-xl bg-[#FBFAEC] px-5 py-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-center">
        <span>Need help? <a href={`mailto:${EMAIL}`} className={`${link} break-all`}>{EMAIL}</a></span>
        <a href="/privacy" className={link}>Privacy policy</a>
      </footer>
    </main>
  );
}
