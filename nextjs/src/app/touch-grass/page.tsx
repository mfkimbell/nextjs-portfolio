/* eslint-disable @next/next/no-img-element */

// Paste a link between the quotes when it exists. An empty store shows "Coming soon"; an empty trailer hides its section.
const APP_STORE = "";
const GOOGLE_PLAY = "";
const TRAILER = ""; // a video file, for example /touchgrass/trailer.mp4

const EMAIL = "touch.grass.please.game@gmail.com";
const link = "underline underline-offset-4 decoration-2 hover:decoration-4";

function Store({ name, href }: { name: string; href: string }) {
  const box = "rounded-xl border-2 border-[#2F4A1E] px-5 py-3 min-w-44 text-center";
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

export default function TouchGrass() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-14 flex flex-col items-center gap-10">
      <header className="flex flex-col items-center gap-6 text-center">
        <img src="/touchgrass/app-icon.png" alt="" width={136} height={136} className="rounded-[30px] border-2 border-[#2F4A1E]" />
        <h1><img src="/touchgrass/logo.png" alt="Touch Grass" width={300} height={188} /></h1>
      </header>

      <div className="flex flex-wrap justify-center gap-3">
        <Store name="App Store" href={APP_STORE} />
        <Store name="Google Play" href={GOOGLE_PLAY} />
      </div>

      {TRAILER && (
        <video src={TRAILER} autoPlay muted loop playsInline controls aria-label="Touch Grass trailer" className="w-full rounded-xl border-2 border-[#2F4A1E] bg-black" />
      )}

      <section className="w-full rounded-xl border-2 border-[#2F4A1E] bg-[#FBFAEC]/95 p-6 flex flex-col gap-3 leading-relaxed">
        <p className="text-2xl font-bold text-balance">Less screen time. More farm.</p>
        <p>Pick the apps that eat your day and set a daily limit. Stay under it, and your farm grows.</p>
        <h2 className="mt-3 text-lg font-bold">Need help?</h2>
        <p>Email <a href={`mailto:${EMAIL}`} className={`${link} break-words`}>{EMAIL}</a>, or tap the bug icon on the game’s home screen.</p>
      </section>

      <footer className="rounded-lg bg-[#FBFAEC]/95 px-4 py-2">
        <a href="/privacy" className={link}>Privacy policy</a>
      </footer>
    </main>
  );
}
