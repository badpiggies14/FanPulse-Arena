export function HeroVideoBackground() {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 z-0 bg-[url('/arena-stadium.png')] bg-cover bg-center"
      />
      <video
        aria-hidden
        className="absolute inset-0 z-0 h-full w-full object-cover object-center motion-reduce:hidden"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/arena-stadium.png"
      >
        <source src="/videos/fanpulse-hero.webm" type="video/webm" />
        <source src="/videos/fanpulse-hero.mp4" type="video/mp4" />
      </video>
    </>
  );
}
